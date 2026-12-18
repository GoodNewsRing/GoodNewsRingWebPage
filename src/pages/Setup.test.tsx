import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Setup from './Setup';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const fillForm = async (user: ReturnType<typeof userEvent.setup>) => {
  const jwt = screen.getByLabelText('JWT Secret');
  await user.clear(jwt);
  await user.type(jwt, 'a-valid-16-char-secret');
};

const renderSetup = () => renderPage(<Setup />, { entry: '/setup', path: '/setup' });

describe('Setup', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({});
    vi.useRealTimers();
  });

  test('renders the wizard form with defaults', () => {
    vi.stubGlobal('fetch', vi.fn());
    renderSetup();

    expect(screen.getByText('首次启动配置向导')).toBeInTheDocument();
    expect(screen.getByLabelText('DB Host')).toHaveValue('127.0.0.1');
    expect(screen.getByLabelText('DB Name')).toHaveValue('goodnewsring');
    expect(screen.getByLabelText('CORS Origin')).toHaveValue('http://localhost:58307');
  });

  test('test-db success shows success toast', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(() => jsonResponse({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    renderSetup();

    await fillForm(user);
    await user.click(screen.getByText('测试数据库连接'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/setup/test-db');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string).db_host).toBe('127.0.0.1');
    expect(await screen.findByText('数据库连接测试通过')).toBeInTheDocument();
  });

  test('test-db failure surfaces backend error message', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ error: 'access denied' }, false, 400)));
    renderSetup();

    await fillForm(user);
    await user.click(screen.getByText('测试数据库连接'));

    expect(await screen.findByText('access denied')).toBeInTheDocument();
  });

  test('test-db failure without backend message falls back to translated text', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({}, false, 500)));
    renderSetup();

    await fillForm(user);
    await user.click(screen.getByText('测试数据库连接'));

    expect(await screen.findByText('数据库连接测试失败')).toBeInTheDocument();
  });

  test('validation blocks test-db when required fields are empty', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(() => jsonResponse({}));
    vi.stubGlobal('fetch', fetchMock);
    renderSetup();

    await user.clear(screen.getByLabelText('DB Host'));
    await user.click(screen.getByText('测试数据库连接'));

    expect(await screen.findByText('请输入数据库地址')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('initialize success shows restart banner and polls status until initialized', async () => {
    // 不用 fake timers：轮询间隔是真实 2s，这里让 status 立刻返回 initialized，
    // 避免轮询循环跨用例泄漏到后续测试。
    const user = userEvent.setup();
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/setup/initialize')) return jsonResponse({ ok: true });
      if (url.includes('/setup/status')) return jsonResponse({ initialized: true });
      return jsonResponse({});
    });
    vi.stubGlobal('fetch', fetchMock);
    const { unmount } = renderSetup();

    await fillForm(user);
    await user.click(screen.getByText('保存并初始化'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(await screen.findByText('初始化配置已保存')).toBeInTheDocument();
    expect(screen.getByText(/后端正在自动重启/)).toBeInTheDocument();
    unmount();
  });

  test('initialize failure shows backend error', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ error: 'db unreachable' }, false, 500)));
    renderSetup();

    await fillForm(user);
    await user.click(screen.getByText('保存并初始化'));

    expect(await screen.findByText('db unreachable')).toBeInTheDocument();
  });

  test('initialize network error with an Error surfaces its message', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network down'))));
    renderSetup();

    await fillForm(user);
    await user.click(screen.getByText('保存并初始化'));

    expect(await screen.findByText('network down')).toBeInTheDocument();
  });

  test('jwt secret under 16 chars is rejected by validation', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(() => jsonResponse({}));
    vi.stubGlobal('fetch', fetchMock);
    renderSetup();

    await user.clear(screen.getByLabelText('JWT Secret'));
    await user.type(screen.getByLabelText('JWT Secret'), 'short');
    await user.click(screen.getByText('测试数据库连接'));

    expect(await screen.findByText('建议至少16位')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes('/setup/test-db')),
    ).toBe(false);
  });
});
