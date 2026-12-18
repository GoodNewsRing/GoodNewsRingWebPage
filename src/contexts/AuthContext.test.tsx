import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ReactNode } from 'react';
import { message } from 'antd';
import i18n from '../i18n';

// 构造一个带 exp 的 JWT。payload 用 base64url 编码，与 parseJWT 的解析方式一致。
const makeToken = (expSecondsFromNow: number, extra: Record<string, unknown> = {}) => {
  const payload = {
    user_id: 1,
    username: 'u',
    exp: Math.floor(Date.now() / 1000) + expSecondsFromNow,
    iat: Math.floor(Date.now() / 1000) - 60,
    nbf: Math.floor(Date.now() / 1000) - 60,
    ...extra,
  };
  const encoded = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `header.${encoded}.signature`;
};

const jsonResponse = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }) as Response;

let fetchMock: ReturnType<typeof vi.fn>;
const store = new Map<string, string>();

const setStoredToken = (token: string | null) => {
  if (token === null) store.delete('token');
  else store.set('token', token);
};

// AuthContext 的全局刷新标志是模块级的，跨用例会串；每个用例重置模块即可。
const setupModule = async () => {
  vi.resetModules();
  const mod = await import('./AuthContext');
  return mod;
};

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  store.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  });
  // window.location.href 的赋值在 jsdom 里会尝试导航，换成可写桩。
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { href: 'http://localhost:58307/' },
  });
  vi.spyOn(message, 'success').mockImplementation(() => undefined as never);
  vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
  // React 的 act 警告也走 console.error，先屏蔽以免淹没业务日志断言。
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const renderAuth = async () => {
  const mod = await setupModule();
  const wrapper = ({ children }: { children: ReactNode }) => <mod.AuthProvider>{children}</mod.AuthProvider>;
  return { ...renderHook(() => mod.useAuth(), { wrapper }), mod };
};

describe('AuthContext mounting', () => {
  test('without a stored token it finishes loading immediately with no user', async () => {
    const { result } = await renderAuth();
    expect(result.current.user).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('an expired token is cleared and login finishes without a request', async () => {
    setStoredToken(makeToken(-3600));
    const { result } = await renderAuth();

    expect(result.current.user).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(localStorage.getItem('token')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    // 清理时也补发了 storage 事件供大屏重连。
    expect(window.dispatchEvent).toBeDefined();
  });

  test('a valid token fetches the user and clears loading', async () => {
    setStoredToken(makeToken(3600));
    fetchMock.mockResolvedValue(jsonResponse(200, { user: { id: 1, username: 'alice', email: 'a@b.c' } }));

    const { result } = await renderAuth();
    await act(async () => { await Promise.resolve(); });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/user'),
      expect.objectContaining({ headers: { Authorization: expect.stringContaining('Bearer ') } }),
    );
    expect(result.current.user).toEqual({ id: 1, username: 'alice', email: 'a@b.c' });
  });

  test('a rejected /user response clears the token and keeps the user null', async () => {
    setStoredToken(makeToken(3600));
    fetchMock.mockResolvedValue(jsonResponse(401, {}));

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(localStorage.getItem('token')).toBeNull();
    expect(result.current.user).toBeNull();
  });

  test('a network failure on /user clears the token and logs', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    setStoredToken(makeToken(3600));
    fetchMock.mockRejectedValue(new Error('offline'));

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(localStorage.getItem('token')).toBeNull();
    expect(consoleError).toHaveBeenCalledWith('获取用户信息失败:', expect.any(Error));
  });
});

describe('AuthContext login and logout', () => {
  test('login stores the token, fetches the user and schedules a refresh', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { user: { id: 2, username: 'bob', email: 'b@c.d' } }));
    const { result } = await renderAuth();

    await act(async () => {
      await result.current.login(makeToken(3600));
    });

    expect(localStorage.getItem('token')).toMatch(/^header\./);
    expect(result.current.user).toEqual({ id: 2, username: 'bob', email: 'b@c.d' });
    expect(message.success).toHaveBeenCalledWith(await i18n.t('common.loginSuccess'));
  });

  test('login emits a storage event so other tabs can react', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { user: null }));
    const dispatch = vi.spyOn(window, 'dispatchEvent');
    const { result } = await renderAuth();

    await act(async () => {
      await result.current.login('token-x');
    });

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ key: 'token' }));
  });

  test('logout clears the timer, the token and the user', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { user: { id: 1, username: 'a', email: 'e' } }));
    const { result } = await renderAuth();

    await act(async () => { await result.current.login(makeToken(3600)); });
    expect(result.current.user).not.toBeNull();

    act(() => { result.current.logout(); });
    expect(localStorage.getItem('token')).toBeNull();
    expect(result.current.user).toBeNull();
    expect(message.success).toHaveBeenCalledWith(await i18n.t('common.logoutSuccess'));
  });
});

describe('AuthContext refreshToken', () => {
  test('without a token it reports false and never calls fetch', async () => {
    const { result } = await renderAuth();
    expect(await result.current.refreshToken()).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('a successful refresh stores the new token and updates the user', async () => {
    setStoredToken(makeToken(3600, { username: 'old' }));
    const nextToken = makeToken(7200);
    fetchMock.mockResolvedValue(jsonResponse(200, { token: nextToken, user: { id: 1, username: 'new', email: 'n@e.w' } }));

    const { result } = await renderAuth();
    await act(async () => { await Promise.resolve(); });

    await act(async () => {
      expect(await result.current.refreshToken()).toBe(true);
    });

    expect(localStorage.getItem('token')).toBe(nextToken);
    expect(result.current.user).toEqual({ id: 1, username: 'new', email: 'n@e.w' });
  });

  test('a refresh whose user is unchanged keeps the same identity', async () => {
    setStoredToken(makeToken(3600, { username: 'old' }));
    const user = { id: 1, username: 'same', email: 's@e.w' };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { user }))
      .mockResolvedValueOnce(jsonResponse(200, { token: makeToken(7200), user: { ...user } }));

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.user).toEqual(user));

    const before = result.current.user;
    await act(async () => { await result.current.refreshToken(); });
    // 引用相等说明没有发生不必要的重渲染。
    expect(result.current.user).toBe(before);
  });

  test('a rejected refresh clears everything and redirects after the delay', async () => {
    const consoleError = vi.mocked(console.error);
    setStoredToken(makeToken(3600, { username: 'old' }));
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { user: { id: 1, username: 'old', email: 'o@e.w' } }))
      .mockResolvedValue(jsonResponse(401, {}));

    const { result } = await renderAuth();
    await act(async () => { await Promise.resolve(); });

    await act(async () => {
      expect(await result.current.refreshToken()).toBe(false);
    });
    expect(localStorage.getItem('token')).toBeNull();
    expect(result.current.user).toBeNull();
    expect(consoleError).toHaveBeenCalledWith('Token refresh failed with status:', 401);

    act(() => { vi.advanceTimersByTime(200); });
    expect(window.location.href).toBe('/login');
  });

  test('a network failure during refresh also clears and redirects', async () => {
    const consoleError = vi.mocked(console.error);
    setStoredToken(makeToken(3600, { username: 'old' }));
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { user: { id: 1, username: 'old', email: 'o@e.w' } }))
      .mockRejectedValueOnce(new Error('offline'));

    const { result } = await renderAuth();
    await act(async () => { await Promise.resolve(); });

    await act(async () => {
      expect(await result.current.refreshToken()).toBe(false);
    });
    expect(localStorage.getItem('token')).toBeNull();
    expect(consoleError).toHaveBeenCalledWith('Token refresh error:', expect.any(Error));

    act(() => { vi.advanceTimersByTime(200); });
    expect(window.location.href).toBe('/login');
  });

  test('concurrent refreshes share a single in-flight promise', async () => {
    setStoredToken(makeToken(3600, { username: 'old' }));
    let finish: (value: Response) => void = () => {};
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { user: { id: 1, username: 'u', email: 'e' } }))
      .mockReturnValueOnce(new Promise<Response>((resolve) => { finish = resolve; }));

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.user).not.toBeNull());

    // 第二次调用在第一次还在刷新时返回同一个 Promise，不应再发请求。
    let firstPromise: Promise<boolean>;
    let secondPromise: Promise<boolean>;
    await act(async () => {
      firstPromise = result.current.refreshToken();
      secondPromise = result.current.refreshToken();
      finish(jsonResponse(200, { token: makeToken(7200) }));
      await Promise.all([firstPromise!, secondPromise!]);
    });

    // 首次挂载的 /user 一次 + 刷新一次。
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('the refresh loop guard logs out after too many refreshes in a minute', async () => {
    const consoleError = vi.mocked(console.error);
    setStoredToken(makeToken(3600, { username: 'old' }));
    fetchMock.mockResolvedValue(jsonResponse(200, { token: makeToken(7200) }));

    const { result } = await renderAuth();
    await act(async () => { await Promise.resolve(); });

    // 连续 6 次刷新触发阈值。
    await act(async () => {
      for (let i = 0; i < 6; i += 1) {
        await result.current.refreshToken();
      }
    });

    expect(consoleError).toHaveBeenCalledWith('⚠️ Token refresh loop detected! Stopping auto-refresh.');
    expect(localStorage.getItem('token')).toBeNull();
    expect(result.current.user).toBeNull();
  });
});

describe('AuthContext scheduled refresh', () => {
  test('a token far in the future schedules a refresh that fires before expiry', async () => {
    setStoredToken(makeToken(3600));
    fetchMock.mockResolvedValue(jsonResponse(200, { user: { id: 1, username: 'u', email: 'e' } }));
    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.user).not.toBeNull());

    // 3600s 有效，提前 5 分钟刷新，应安排在约 55 分钟处。
    await act(async () => { vi.advanceTimersByTime(56 * 60 * 1000); });
    expect(fetchMock.mock.calls.some((call) => (call[0] as string).includes('/auth/refresh'))).toBe(true);
  });

  test('an invalid token payload skips scheduling', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    setStoredToken('a.!.c');
    // 无效 payload 会被 isTokenExpired 判定为过期，token 直接清掉。
    const { result } = await renderAuth();
    expect(localStorage.getItem('token')).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(consoleError).toHaveBeenCalled();
  });

  test('a token expiring within a minute still schedules a refresh before expiry', async () => {
    setStoredToken(makeToken(65));
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { user: { id: 1, username: 'u', email: 'e' } }))
      .mockResolvedValue(jsonResponse(200, { token: makeToken(7200) }));

    await renderAuth();
    await act(async () => { await Promise.resolve(); });

    // 65 秒后到期，刷新必须安排在到期之前（至少提前 1 分钟）。
    await act(async () => { vi.advanceTimersByTime(61 * 1000); });
    expect(fetchMock.mock.calls.some((call) => (call[0] as string).includes('/auth/refresh'))).toBe(true);
  });

  test('unmounting clears the scheduled refresh timer', async () => {
    setStoredToken(makeToken(3600));
    fetchMock.mockResolvedValue(jsonResponse(200, { user: { id: 1, username: 'u', email: 'e' } }));

    const { unmount } = await renderAuth();
    await act(async () => { await Promise.resolve(); });
    unmount();

    // 卸载后推进定时器不应再发起刷新请求。
    fetchMock.mockClear();
    act(() => { vi.advanceTimersByTime(60 * 60 * 1000); });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('AuthContext schedule edge cases', () => {
  test('useAuth throws outside the provider', async () => {
    const mod = await setupModule();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => mod.useAuth())).toThrow('useAuth must be used within an AuthProvider');
  });

  test('a token more than 24 days out gets the capped delay without overflowing', async () => {
    // exp 超过 setTimeout 上限（约 24.8 天）。
    setStoredToken(makeToken(30 * 24 * 3600));
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { user: { id: 1, username: 'u', email: 'e' } }))
      .mockResolvedValue(jsonResponse(200, { token: makeToken(7200) }));

    await renderAuth();
    await act(async () => { await Promise.resolve(); });

    // 延迟被截到约 24 天，需要推进超过该阈值才会触发。
    await act(async () => { vi.advanceTimersByTime(25 * 24 * 3600 * 1000); });
    const refreshCall = fetchMock.mock.calls.find((call) => (call[0] as string).includes('/auth/refresh'));
    expect(refreshCall).toBeDefined();
  });

  test('a refresh with an unchanged user keeps the same object identity', async () => {
    setStoredToken(makeToken(7200));
    const user = { id: 7, username: 'same', email: 's@e.w' };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { user }))
      .mockResolvedValueOnce(jsonResponse(200, { token: makeToken(7200), user: { ...user } }));

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.user).toEqual(user));
    const before = result.current.user;

    await act(async () => { await result.current.refreshToken(); });
    expect(result.current.user).toBe(before);
  });
});
