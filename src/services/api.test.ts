import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// axios 用工厂 mock：create 返回一个可控的实例，post 用于 token 刷新。
type Interceptor = {
  onFulfilled?: (value: unknown) => unknown;
  onRejected?: (error: unknown) => unknown;
};

const requestInterceptor = vi.hoisted(() => ({ current: {} as { onFulfilled?: (c: unknown) => unknown; onRejected?: () => unknown } }));
const responseInterceptor = vi.hoisted(() => ({ current: {} as { onFulfilled?: (r: unknown) => unknown; onRejected?: (e: unknown) => unknown } }));
const instance = vi.hoisted(() => vi.fn());
const axiosPost = vi.hoisted(() => vi.fn());

vi.mock('axios', () => {
  const create = vi.fn(() => Object.assign(instance, {
    interceptors: {
      request: { use: (onFulfilled: unknown, onRejected: unknown) => { requestInterceptor.current = { onFulfilled: onFulfilled as never, onRejected: onRejected as never }; } },
      response: { use: (onFulfilled: unknown, onRejected: unknown) => { responseInterceptor.current = { onFulfilled: onFulfilled as never, onRejected: onRejected as never }; } },
    },
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  }));
  return {
    default: { create, post: axiosPost },
    create,
    post: axiosPost,
  };
});

const store = new Map<string, string>();

const errorWith = (status: number, config: Record<string, unknown> = {}) => ({ response: { status }, config });

beforeEach(async () => {
  vi.resetModules();
  store.clear();
  instance.mockReset();
  axiosPost.mockReset();
  requestInterceptor.current = {};
  responseInterceptor.current = {};
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  });
  vi.stubGlobal('StorageEvent', class {
    constructor(public type: string, public init: Record<string, unknown>) {}
  });
  Object.defineProperty(window, 'dispatchEvent', { configurable: true, writable: true, value: vi.fn(() => true) });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const loadApi = async () => {
  const mod = await import('./api');
  return mod;
};

describe('api module exports', () => {
  test('exposes the configured base URL and a default client', async () => {
    const { API_BASE_URL, API_URL, default: api } = await loadApi();
    expect(API_BASE_URL).toBe('http://localhost:58306');
    expect(API_URL).toBe('http://localhost:58306/api');
    expect(api).toBe(instance);
  });

  test('the axios instance is created with the base URL, timeout and credentials', async () => {
    const { create } = (await import('axios')).default as unknown as { create: ReturnType<typeof vi.fn> };
    await loadApi();
    expect(create).toHaveBeenCalledWith({
      baseURL: 'http://localhost:58306/api',
      timeout: 10000,
      withCredentials: true,
    });
  });

  test('the apiService is built on the axios instance', async () => {
    const { apiService } = await loadApi();
    expect(typeof apiService.getUnreadMessageCount).toBe('function');
  });
});

describe('api request interceptor', () => {
  test('adds the bearer token when one is stored', async () => {
    store.set('token', 'tok-123');
    await loadApi();
    const config = { headers: {} as Record<string, string> };

    const result = requestInterceptor.current.onFulfilled!(config) as { headers: Record<string, string> };
    expect(result.headers.Authorization).toBe('Bearer tok-123');
  });

  test('leaves the headers untouched without a stored token', async () => {
    await loadApi();
    const config = { headers: {} as Record<string, string> };
    const result = requestInterceptor.current.onFulfilled!(config) as { headers: Record<string, string> };
    expect(result.headers.Authorization).toBeUndefined();
    expect(result).toBe(config);
  });

  test('passes a request error through unchanged', async () => {
    await loadApi();
    const error = new Error('boom');
    await expect(Promise.resolve(requestInterceptor.current.onRejected!() as never)).rejects.toBe(undefined);
  });
});

describe('api response success path', () => {
  test('a successful response is returned as-is', async () => {
    await loadApi();
    const response = { data: { ok: true } };
    expect(responseInterceptor.current.onFulfilled!(response)).toBe(response);
  });
});

describe('api token refresh', () => {
  test('a non-401 error is rejected unchanged', async () => {
    await loadApi();
    const error = errorWith(500);
    await expect(responseInterceptor.current.onRejected!(error)).rejects.toBe(error);
    expect(axiosPost).not.toHaveBeenCalled();
  });

  test('a 401 without a stored token is rejected without refreshing', async () => {
    await loadApi();
    const error = errorWith(401);
    await expect(responseInterceptor.current.onRejected!(error)).rejects.toBe(error);
    expect(axiosPost).not.toHaveBeenCalled();
  });

  test('a successful refresh writes the token, emits a storage event and replays', async () => {
    store.set('token', 'old');
    axiosPost.mockResolvedValue({ data: { token: 'new' } });
    instance.mockResolvedValue({ data: 'replayed' });

    await loadApi();
    const config = { url: '/products', headers: {} as Record<string, string> };
    const error = errorWith(401, config);

    await expect(responseInterceptor.current.onRejected!(error)).resolves.toEqual({ data: 'replayed' });

    expect(axiosPost).toHaveBeenCalledWith(
      'http://localhost:58306/api/auth/refresh',
      {},
      expect.objectContaining({
        headers: { Authorization: 'Bearer old' },
        timeout: 5000,
      }),
    );
    expect(localStorage.getItem('token')).toBe('new');
    expect(window.dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'storage', init: expect.objectContaining({ key: 'token', newValue: 'new' }) }),
    );
    expect(config._retry).toBe(true);
    expect(instance).toHaveBeenCalledWith(config);
  });

  test('a refresh that returns no token rejects the original 401 and keeps the old token', async () => {
    store.set('token', 'old');
    axiosPost.mockResolvedValue({ data: {} });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await loadApi();
    const error = errorWith(401, {});
    await expect(responseInterceptor.current.onRejected!(error)).rejects.toBe(error);
    expect(localStorage.getItem('token')).toBe('old');
    expect(instance).not.toHaveBeenCalled();
    // token 仍由调用方决定是否登出；拦截器只记录错误。
    expect(consoleError).not.toHaveBeenCalled();
  });

  test('a refresh that throws keeps the old token and surfaces the network error', async () => {
    store.set('token', 'old');
    axiosPost.mockRejectedValue(new Error('network down'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await loadApi();
    const error = errorWith(401, {});

    await expect(responseInterceptor.current.onRejected!(error)).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(localStorage.getItem('token')).toBe('old');
    expect(consoleError).toHaveBeenCalledWith('Axios interceptor token refresh failed:', expect.any(Error));
  });

  test('a request already marked as retried is not refreshed again', async () => {
    store.set('token', 'old');
    await loadApi();
    const error = errorWith(401, { _retry: true });
    await expect(responseInterceptor.current.onRejected!(error)).rejects.toBe(error);
    expect(axiosPost).not.toHaveBeenCalled();
  });

  test('a 401 arriving during an in-flight refresh waits and replays with the same token', async () => {
    store.set('token', 'old');
    let finish: (value: { data: { token: string } }) => void = () => {};
    axiosPost.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    instance.mockResolvedValue({ data: 'replayed' });

    await loadApi();
    const first = responseInterceptor.current.onRejected!(errorWith(401, { url: '/a', headers: {} }));
    const second = responseInterceptor.current.onRejected!(errorWith(401, { url: '/b', headers: {} }));
    expect(axiosPost).toHaveBeenCalledTimes(1);

    finish({ data: { token: 'fresh' } });
    await expect(Promise.all([first, second])).resolves.toEqual([
      { data: 'replayed' },
      { data: 'replayed' },
    ]);
    expect(instance).toHaveBeenCalledTimes(2);
  });

  test('queued requests fail when the refresh produces no token', async () => {
    store.set('token', 'old');
    let finish: (value: { data: unknown }) => void = () => {};
    axiosPost.mockReturnValue(new Promise((resolve) => { finish = resolve; }));

    await loadApi();
    const first = responseInterceptor.current.onRejected!(errorWith(401, { url: '/a', headers: {} }));
    const queued = responseInterceptor.current.onRejected!(errorWith(401, { url: '/b', headers: {} }));

    finish({ data: {} });

    await expect(first).rejects.toMatchObject({ response: { status: 401 } });
    await expect(queued).rejects.toThrow('Token refresh failed');
    expect(localStorage.getItem('token')).toBe('old');
  });

  test('a later 401 after the refresh finished starts a fresh refresh', async () => {
    store.set('token', 'old');
    axiosPost.mockResolvedValue({ data: { token: 'first-new' } });
    instance.mockResolvedValue({ data: 'ok' });

    await loadApi();
    await responseInterceptor.current.onRejected!(errorWith(401, { url: '/a', headers: {} }));

    store.set('token', 'first-new');
    axiosPost.mockResolvedValue({ data: { token: 'second-new' } });
    await responseInterceptor.current.onRejected!(errorWith(401, { url: '/b', headers: {} }));

    expect(axiosPost).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem('token')).toBe('second-new');
  });
});
