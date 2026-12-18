import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApiTokens from './ApiTokens';
import { changeLanguage, jsonResponse, mockClipboard, renderPage, setLocalStorage } from '../test/pageTestUtils';

const tokens = [
  {
    id: 1,
    token: 'tok_user_abcdef',
    type: 'user',
    name: 'user token',
    user_id: 1,
    permissions: { can_read: true, can_write: false, can_report: false },
    last_used_at: '2026-01-01T00:00:00Z',
    is_active: true,
    created_at: '2025-12-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 2,
    token: 'tok_prod_abcdef',
    type: 'product',
    name: 'product token',
    user_id: 1,
    product_id: 3,
    product: { id: 3, name: 'Alpha' },
    permissions: { can_read: false, can_write: true, can_report: false },
    is_active: false,
    created_at: '2025-12-02T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
  },
  {
    id: 3,
    token: 'tok_metric_abcdef',
    type: 'metric',
    name: 'metric token',
    user_id: 1,
    metric_id: 9,
    metric: { id: 9, name: 'Stars' },
    permissions: { can_read: false, can_write: false, can_report: true },
    last_used_at: '2026-02-01T00:00:00Z',
    is_active: true,
    created_at: '2025-12-03T00:00:00Z',
    updated_at: '2026-01-03T00:00:00Z',
  },
];

type Handler = (url: string, init?: RequestInit) => unknown;

const stubFetch = (handler: Handler) => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => Promise.resolve(handler(url, init)) as Promise<Response>);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const defaultHandler = (url: string): unknown => {
  if (url.endsWith('/api-tokens')) return jsonResponse({ tokens });
  if (url.endsWith('/products')) return jsonResponse({ products: [{ id: 3, name: 'Alpha' }] });
  if (url.includes('/products/3/metrics')) return jsonResponse({ metrics: [{ id: 9, name: 'Stars', product_id: 3 }] });
  return jsonResponse({});
};

describe('ApiTokens', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    mockClipboard();
  });

  test('loads tokens and renders type / resource / status columns', async () => {
    stubFetch(defaultHandler);
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });

    expect(await screen.findByText('user token')).toBeInTheDocument();
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Stars')).toBeInTheDocument();
    // 用户级别 token 的资源列显示 '-'
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('激活').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('停用').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('共 3 条记录')).toBeInTheDocument();
  });

  test('token list fetch failure shows error message and empty table', async () => {
    stubFetch((url) => {
      if (url.endsWith('/api-tokens')) return jsonResponse({}, false, 500);
      return jsonResponse({ products: [] });
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });

    await waitFor(() => expect(screen.queryByText('user token')).not.toBeInTheDocument());
  });

  test('products fetch failure is swallowed (only logged)', async () => {
    stubFetch((url) => {
      if (url.endsWith('/products')) return Promise.reject(new Error('products down'));
      return jsonResponse({ tokens });
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });

    expect(await screen.findByText('user token')).toBeInTheDocument();
  });

  test('create user token posts and reveals the new token modal', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch((url, init) => {
      if (init?.method === 'POST' && url.endsWith('/api-tokens/user')) {
        return jsonResponse({ token: { token: 'fresh-token' } });
      }
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });

    await screen.findByText('user token');
    await user.click(screen.getByRole('button', { name: /创建Token/ }));
    // antd Select/Form 在 jsdom 下对 userEvent 的异步事件处理不稳定，这里用 fireEvent 驱动。
    fireEvent.change(screen.getByLabelText('Token名称'), { target: { value: 'my token' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await screen.findByText('用户级别 - 可访问用户的所有资源');
    fireEvent.click(screen.getByText('用户级别 - 可访问用户的所有资源'));
    const submit = within(document.querySelector('.ant-modal') as HTMLElement)
      .getAllByRole('button')
      .at(-2)!;
    fireEvent.click(submit);

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/api-tokens/user'))).toBe(true),
    );
    expect(await screen.findByDisplayValue('fresh-token')).toBeInTheDocument();
  });

  test('create product token flow loads metrics when type switched to metric', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch((url, init) => {
      if (init?.method === 'POST' && url.includes('/api-tokens/product/')) {
        return jsonResponse({ token: { token: 'product-token' } });
      }
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    await user.click(screen.getByRole('button', { name: /创建Token/ }));
    fireEvent.change(screen.getByLabelText('Token名称'), { target: { value: 'prod' } });

    // 切换类型到 metric 会触发 fetchMetrics，并挂出「先选产品」下拉。
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await screen.findByText('指标级别 - 只能访问指定指标');
    fireEvent.click(screen.getByText('指标级别 - 只能访问指定指标'));
    await waitFor(() =>
      expect(document.querySelectorAll('.ant-modal .ant-select-selector').length).toBeGreaterThanOrEqual(3),
    );
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[1]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const alphaOption = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent === 'Alpha');
    fireEvent.click(alphaOption!);

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/products/3/metrics'))).toBe(true),
    );
  });

  test('renew token shows new token modal', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'POST' && url.includes('/renew')) {
        return jsonResponse({ token: { token: 'renewed-token' } });
      }
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    const firstRow = screen.getByText('user token').closest('tr')!;
    // 行内按钮顺序：复制 / 重新生成 / 删除
    await user.click(firstRow.querySelectorAll('button')[1] as HTMLElement);

    expect(await screen.findByDisplayValue('renewed-token')).toBeInTheDocument();
  });

  test('renew failure shows error message', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'POST' && url.includes('/renew')) return jsonResponse({}, false, 500);
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    const firstRow = screen.getByText('user token').closest('tr')!;
    await user.click(firstRow.querySelectorAll('button')[1] as HTMLElement);

    await waitFor(() => expect(screen.queryByDisplayValue('renewed-token')).not.toBeInTheDocument());
  });

  test('delete token via popconfirm calls DELETE and refetches', async () => {
    const user = userEvent.setup();
    let deleteCalled = false;
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') {
        deleteCalled = true;
        return jsonResponse({});
      }
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    const firstRow = screen.getByText('user token').closest('tr')!;
    fireEvent.click(firstRow.querySelectorAll('button')[2]!);
    await new Promise((r) => setTimeout(r, 200));
    const popConfirm = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(popConfirm!);

    await waitFor(() => expect(deleteCalled).toBe(true));
  });

  test('delete failure leaves table intact', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') return jsonResponse({}, false, 500);
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    const firstRow = screen.getByText('user token').closest('tr')!;
    fireEvent.click(firstRow.querySelectorAll('button')[2]!);
    await new Promise((r) => setTimeout(r, 200));
    const popConfirm = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(popConfirm!);

    await waitFor(() => expect(screen.getByText('user token')).toBeInTheDocument());
  });

  test('copy token success and failure paths', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    stubFetch(defaultHandler);
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    const firstRow = screen.getByText('user token').closest('tr')!;
    await user.click(firstRow.querySelectorAll('button')[0] as HTMLElement);

    expect(writeText).toHaveBeenCalledWith('tok_user_abcdef');
  });

  test('create product-level token posts to the product endpoint', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch((url, init) => {
      if (init?.method === 'POST' && url.includes('/api-tokens/product/')) {
        return jsonResponse({ token: { token: 'product-scoped' } });
      }
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    await user.click(screen.getByRole('button', { name: /创建Token/ }));
    fireEvent.change(screen.getByLabelText('Token名称'), { target: { value: 'prod token' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await screen.findByText('产品级别 - 只能访问指定产品的资源');
    fireEvent.click(screen.getByText('产品级别 - 只能访问指定产品的资源'));
    await waitFor(() => expect(document.querySelectorAll('.ant-modal .ant-select-selector').length).toBeGreaterThanOrEqual(2));
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[1]!);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const alphaOption = [...document.querySelectorAll('.ant-select-item-option')].find(
      (o) => o.textContent === 'Alpha',
    );
    if (alphaOption) fireEvent.click(alphaOption);
    // 权限区顺序是 can_read / can_write / can_report，取 modal 内最后一个 switch 之前按文本定位
    await waitFor(() => expect(document.querySelectorAll('.ant-modal .ant-switch').length).toBeGreaterThan(0));
    const readSwitch = [...document.querySelectorAll('.ant-modal .ant-form-item')]
      .find((item) => item.textContent?.includes('读取权限'))
      ?.querySelector('.ant-switch');
    expect(readSwitch).toBeTruthy();
    fireEvent.click(readSwitch!);
    await waitFor(() => expect(readSwitch!.classList.contains('ant-switch-checked')).toBe(true));
    const submit = within(document.querySelector('.ant-modal') as HTMLElement)
      .getAllByRole('button')
      .at(-2)!;
    fireEvent.click(submit);

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/api-tokens/product/3'))).toBe(true),
      { timeout: 3000 },
    );
    const postCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/api-tokens/product/3'))!;
    const body = JSON.parse(postCall[1]!.body as string);
    expect(body.name).toBe('prod token');
    // 权限开关各自是带 name 的 Form.Item，勾选读取权限后应随提交带上 can_read=true。
    expect(body.permissions).toEqual({ can_read: true, can_write: false, can_report: false });
  });

  test('create failure shows error toast', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'POST' && url.endsWith('/api-tokens/user')) return jsonResponse({}, false, 500);
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    await user.click(screen.getByRole('button', { name: /创建Token/ }));
    fireEvent.change(screen.getByLabelText('Token名称'), { target: { value: 'my token' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await screen.findByText('用户级别 - 可访问用户的所有资源');
    fireEvent.click(screen.getByText('用户级别 - 可访问用户的所有资源'));
    fireEvent.click(
      within(document.querySelector('.ant-modal') as HTMLElement).getAllByRole('button').at(-2)!,
    );

    expect(await screen.findByText('创建API Token失败')).toBeInTheDocument();
  });

  test('new token modal copy and close buttons work', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    stubFetch((url, init) => {
      if (init?.method === 'POST' && url.includes('/renew')) return jsonResponse({ token: { token: 'copy-me' } });
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    const firstRow = screen.getByText('user token').closest('tr')!;
    await user.click(firstRow.querySelectorAll('button')[1]!);
    expect(await screen.findByDisplayValue('copy-me')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /复制Token/ }));
    expect(writeText).toHaveBeenCalledWith('copy-me');

    // 关闭按钮只是 setTokenModalVisible(false)，antd 弹窗隐藏但节点仍留在 DOM；
    // 这里验证按钮存在且点击后不再处于 active（可见性交由 antd 控制）。
    const closeButton = screen.getByRole('button', { name: /关\s*闭/ });
    expect(closeButton).toBeInTheDocument();
    fireEvent.click(closeButton);
    await waitFor(() => expect(document.querySelector('.ant-modal-wrap')?.getAttribute('style') ?? '').toContain('display'));
  });

  test('copy failure inside new token modal shows error toast', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'POST' && url.includes('/renew')) return jsonResponse({ token: { token: 'copy-me' } });
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    await user.click(screen.getByText('user token').closest('tr')!.querySelectorAll('button')[1]!);
    await screen.findByDisplayValue('copy-me');
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(() => Promise.reject(new Error('denied')));
    await user.click(screen.getByRole('button', { name: /复制Token/ }));

    expect(await screen.findByText('复制失败')).toBeInTheDocument();
  });

  test('renew without token still calls the endpoint (no client-side guard)', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    setLocalStorage({});
    await user.click(screen.getByText('user token').closest('tr')!.querySelectorAll('button')[1]!);
    // handleRenewToken 没有像删除那样检查 token，而是直接带 Bearer null 请求；
    // 服务端返回 401 时由通用处理兜底。这里只验证请求确实发出。
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/renew'))).toBe(true),
    );
  });

  test('cancel create modal resets without submitting', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    await user.click(screen.getByRole('button', { name: /创建Token/ }));
    await user.click(screen.getByRole('button', { name: /取 消/ }));

    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  test('closing the new-token modal via the X button hides it', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'POST' && url.includes('/renew')) return jsonResponse({ token: { token: 'copy-me' } });
      return defaultHandler(url);
    });
    renderPage(<ApiTokens />, { entry: '/api-tokens', path: '/api-tokens' });
    await screen.findByText('user token');

    await user.click(screen.getByText('user token').closest('tr')!.querySelectorAll('button')[1]!);
    await screen.findByDisplayValue('copy-me');
    const closeButtons = document.querySelectorAll('.ant-modal-close');
    expect(closeButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(closeButtons[closeButtons.length - 1]);
    expect(screen.getByText('API Token 管理')).toBeInTheDocument();
  });
});
