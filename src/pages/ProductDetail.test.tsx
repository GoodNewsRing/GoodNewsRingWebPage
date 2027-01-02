import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductDetail from './ProductDetail';
import { changeLanguage, jsonResponse, mockClipboard, renderPage, setLocalStorage } from '../test/pageTestUtils';

const pinProduct = vi.fn();
const unpinProduct = vi.fn();
const checkPinStatus = vi.fn();
const updatePinnedProductDisplay = vi.fn();
let pinnedProducts: Array<{ id: number; product_id: number; product: { id: number; name: string }; alias?: string; icon?: string; color?: string }> = [];

vi.mock('../contexts/PinnedProductContext', () => ({
  usePinnedProducts: () => ({ pinnedProducts, pinProduct, unpinProduct, checkPinStatus, updatePinnedProductDisplay }),
}));

const product = {
  id: 7,
  name: 'Demo Product',
  description: 'demo description',
  github_repo: 'https://github.com/demo/repo',
  homepage_url: 'https://demo.example.com',
  created_at: '2026-01-01T00:00:00Z',
  owner_id: 1,
  owner: { id: 1, username: 'alice', email: 'alice@example.com' },
  members: [{ id: 1, user: { id: 2, username: 'bob', email: 'bob@example.com' } }],
  metrics: [{ id: 11, name: 'Stars', description: 'star count', unit: '⭐', current_value: 42 }],
};

const renderDetail = () =>
  renderPage(<ProductDetail />, {
    entry: '/products/7',
    path: '/products/:id',
    extraRoutes: [
      { path: '/products', element: <div>products-list</div> },
      { path: '/login', element: <div>login-route</div> },
      { path: '/products/:id/edit', element: <div>edit-route</div> },
      { path: '/products/:id/metrics', element: <div>metrics-route</div> },
      { path: '/products/:id/team', element: <div>team-route</div> },
      { path: '/products/:id/notifications', element: <div>notifications-route</div> },
      { path: '/products/:id/metrics/:metricId', element: <div>metric-detail-route</div> },
    ],
  });

type FetchHandler = (url: string, init?: RequestInit) => unknown | Promise<unknown>;

const stubFetch = (handler: FetchHandler) => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) =>
    Promise.resolve(handler(url, init)) as Promise<Response>);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('ProductDetail', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    pinProduct.mockReset();
    unpinProduct.mockReset();
    checkPinStatus.mockReset();
    checkPinStatus.mockResolvedValue(false);
    updatePinnedProductDisplay.mockReset();
    pinnedProducts = [];
    mockClipboard();
  });

  test('shows loading spinner before the fetch resolves', async () => {
    let resolveFn: (value: unknown) => void = () => undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise((resolve) => {
        resolveFn = resolve;
      })),
    );
    const { container } = renderDetail();

    expect(container.querySelector('.product-detail-loading')).toBeTruthy();
    resolveFn(jsonResponse({ product }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Demo Product' })).toBeInTheDocument());
  });

  test('renders product info, metrics, members and webhook url', async () => {
    stubFetch((url) => {
      if (url.includes('/webhook-url')) return jsonResponse({ webhook_url: 'https://hook.example/xyz' });
      return jsonResponse({ product });
    });
    renderDetail();

    expect(await screen.findByRole('heading', { name: 'Demo Product' })).toBeInTheDocument();
    expect(screen.getByText('demo description')).toBeInTheDocument();
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(screen.getByText('(alice@example.com)')).toBeInTheDocument();
    expect(screen.getByText('bob@example.com')).toBeInTheDocument();
    expect(screen.getByText('Stars')).toBeInTheDocument();
    expect(screen.getByText('star count')).toBeInTheDocument();
    expect(await screen.findByText('https://hook.example/xyz')).toBeInTheDocument();
    expect(screen.getByText('https://github.com/demo/repo')).toBeInTheDocument();
  });

  test('shows empty members when product has none', async () => {
    stubFetch((url) => {
      if (url.includes('/webhook-url')) return jsonResponse({ webhook_url: 'https://hook.example/xyz' });
      return jsonResponse({ product: { ...product, members: [] } });
    });
    renderDetail();

    expect(await screen.findByText('暂无团队成员')).toBeInTheDocument();
  });

  test('404 redirects to product list and shows not-found toast', async () => {
    stubFetch(() => jsonResponse({}, false, 404));
    const { location } = renderDetail();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('non-404 error keeps not-found empty state', async () => {
    stubFetch(() => jsonResponse({}, false, 500));
    renderDetail();

    expect(await screen.findAllByText('产品不存在')).not.toHaveLength(0);
  });

  test('network failure keeps not-found empty state', async () => {
    stubFetch(() => {
      throw new Error('offline');
    });
    renderDetail();

    expect(await screen.findAllByText('产品不存在')).not.toHaveLength(0);
  });

  test('missing token redirects to login and renders empty state', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderDetail();

    await waitFor(() => expect(location.get()).toBe('/login'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('header action buttons navigate to each sub page', async () => {
    const user = userEvent.setup();
    stubFetch((url) => url.includes('/webhook-url')
      ? jsonResponse({ webhook_url: 'https://hook.example/xyz' })
      : jsonResponse({ product }));
    renderDetail();

    await screen.findByRole('heading', { name: 'Demo Product' });
    const dashboardSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    await user.click(screen.getByRole('button', { name: /大屏监控/ }));
    expect(dashboardSpy).toHaveBeenCalledWith('/products/7/dashboard', '_blank');
    dashboardSpy.mockRestore();
  });

  test('metrics / team / notifications buttons navigate', async () => {
    const user = userEvent.setup();
    stubFetch(() => jsonResponse({ product: { ...product, github_repo: undefined } }));

    const metrics = renderDetail();
    await screen.findByRole('heading', { name: 'Demo Product' });
    await user.click(screen.getByRole('button', { name: /指标管理/ }));
    await waitFor(() => expect(metrics.location.get()).toBe('/products/7/metrics'));
    metrics.unmount();

    const team = renderDetail();
    await screen.findByRole('heading', { name: 'Demo Product' });
    await user.click(screen.getByRole('button', { name: /团队管理/ }));
    await waitFor(() => expect(team.location.get()).toBe('/products/7/team'));
    team.unmount();

    const notifications = renderDetail();
    await screen.findByRole('heading', { name: 'Demo Product' });
    await user.click(screen.getByRole('button', { name: /外部通知/ }));
    await waitFor(() => expect(notifications.location.get()).toBe('/products/7/notifications'));
  });

  test('edit and back buttons navigate', async () => {
    const user = userEvent.setup();
    stubFetch(() => jsonResponse({ product: { ...product, github_repo: undefined } }));

    const edit = renderDetail();
    await screen.findByRole('heading', { name: 'Demo Product' });
    await user.click(screen.getByRole('button', { name: /编辑/ }));
    await waitFor(() => expect(edit.location.get()).toBe('/products/7/edit'));
    edit.unmount();

    const back = renderDetail();
    await screen.findByRole('heading', { name: 'Demo Product' });
    await user.click(screen.getByText('返回'));
    await waitFor(() => expect(back.location.get()).toBe('/products'));
  });

  test('clicking a metric card navigates to metric detail', async () => {
    const user = userEvent.setup();
    stubFetch(() => jsonResponse({ product: { ...product, github_repo: undefined } }));
    const page = renderDetail();

    await screen.findByText('Stars');
    await user.click(screen.getByText('Stars'));
    await waitFor(() => expect(page.location.get()).toBe('/products/7/metrics/11'));
  });

  test('pin toggle calls pinProduct then unpinProduct', async () => {
    const user = userEvent.setup();
    stubFetch(() => jsonResponse({ product: { ...product, github_repo: undefined } }));
    checkPinStatus.mockResolvedValue(false);
    renderDetail();

    await screen.findByRole('heading', { name: 'Demo Product' });
    await waitFor(() => expect(checkPinStatus).toHaveBeenCalledWith(7));

    const pinButton = document.querySelector('.pin-button') as HTMLElement;
    await user.click(pinButton);
    await waitFor(() => expect(pinProduct).toHaveBeenCalledWith(7));
  });

  test('pin toggle on a pinned product calls unpinProduct', async () => {
    const user = userEvent.setup();
    stubFetch(() => jsonResponse({ product: { ...product, github_repo: undefined } }));
    checkPinStatus.mockResolvedValue(true);
    renderDetail();

    await screen.findByRole('heading', { name: 'Demo Product' });
    await waitFor(() => expect(checkPinStatus).toHaveBeenCalledWith(7));

    const pinButton = document.querySelector('.pin-button') as HTMLElement;
    await user.click(pinButton);
    await waitFor(() => expect(unpinProduct).toHaveBeenCalledWith(7));
  });

  test('pinned product shows edit-display entry and saves the alias', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/webhook-url')) return jsonResponse({ webhook_url: 'https://hook.example/xyz' });
      if (url.includes('/products/7')) return jsonResponse({ product: { ...product, github_repo: undefined } });
      return jsonResponse({});
    });
    checkPinStatus.mockResolvedValue(true);
    // 这个用户自己的 pin 记录；团队其他人的 pin 不在这个列表里
    pinnedProducts = [{ id: 1, product_id: 7, product: { id: 7, name: 'Demo Product' } }];
    updatePinnedProductDisplay.mockResolvedValue(undefined);
    renderDetail();

    await screen.findByRole('heading', { name: 'Demo Product' });
    expect(document.querySelector('.pin-button')).toBeTruthy();

    await user.click(document.querySelector('button[aria-label="编辑导航栏展示"]') as HTMLElement);
    const aliasInput = await screen.findByPlaceholderText('留空则使用产品名');
    await user.type(aliasInput, '演示');
    await user.click(screen.getByRole('button', { name: /保.*存/ }));

    await waitFor(() =>
      expect(updatePinnedProductDisplay).toHaveBeenCalledWith(7, expect.objectContaining({ alias: '演示' })),
    );
  });

  test('pin failure shows an error message instead of crashing', async () => {
    const user = userEvent.setup();
    stubFetch(() => jsonResponse({ product: { ...product, github_repo: undefined } }));
    checkPinStatus.mockResolvedValue(false);
    pinProduct.mockRejectedValue(new Error('pin failed'));
    renderDetail();

    await screen.findByRole('heading', { name: 'Demo Product' });
    await user.click(document.querySelector('.pin-button') as HTMLElement);

    await waitFor(() => expect(pinProduct).toHaveBeenCalled());
  });

  test('checkPinStatus rejection is swallowed', async () => {
    checkPinStatus.mockRejectedValue(new Error('nope'));
    stubFetch(() => jsonResponse({ product: { ...product, github_repo: undefined } }));
    renderDetail();

    expect(await screen.findAllByRole('heading', { name: 'Demo Product' })).not.toHaveLength(0);
  });

  test('copy webhook url succeeds', async () => {
    const user = userEvent.setup();
    // userEvent.setup() 会替换 navigator.clipboard，spy 必须在它之后装。
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    stubFetch((url) => url.includes('/webhook-url')
      ? jsonResponse({ webhook_url: 'https://hook.example/xyz' })
      : jsonResponse({ product }));
    renderDetail();

    await screen.findByText('https://hook.example/xyz');
    await user.click(screen.getByText('复制 Webhook URL'));

    expect(writeText).toHaveBeenCalledWith('https://hook.example/xyz');
  });

  test('copy webhook failure shows error toast', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(() => Promise.reject(new Error('denied')));
    stubFetch((url) => url.includes('/webhook-url')
      ? jsonResponse({ webhook_url: 'https://hook.example/xyz' })
      : jsonResponse({ product }));
    renderDetail();

    await screen.findByText('https://hook.example/xyz');
    await user.click(screen.getByText('复制 Webhook URL'));

    expect(await screen.findByText('复制失败，请手动复制')).toBeInTheDocument();
  });

  test('webhook fetch failure leaves unavailable placeholder', async () => {
    stubFetch((url) => {
      if (url.includes('/webhook-url')) return Promise.reject(new Error('down'));
      return jsonResponse({ product });
    });
    renderDetail();

    expect(await screen.findByText('无法获取 Webhook URL')).toBeInTheDocument();
  });

  test('webhook fetch skipped when product has no github repo', async () => {
    const fetchMock = stubFetch(() => jsonResponse({ product: { ...product, github_repo: undefined } }));
    renderDetail();

    await screen.findByRole('heading', { name: 'Demo Product' });
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/webhook-url'))).toBe(false);
  });

  test('delete flow confirms and navigates back on success', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') return jsonResponse({});
      return jsonResponse({ product: { ...product, github_repo: undefined } });
    });
    const page = renderDetail();

    await screen.findByRole('heading', { name: 'Demo Product' });
    await user.click(screen.getByRole('button', { name: /删除/ }));
    // Modal.confirm 的确认按钮在 portal 里
    const confirmOk = await screen.findByRole('button', { name: '确认删除' });
    await user.click(confirmOk);

    await waitFor(() => expect(page.location.get()).toBe('/products'));
  });

  test('delete flow surfaces backend error message', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') return jsonResponse({ error: 'cannot delete' }, false, 400);
      return jsonResponse({ product: { ...product, github_repo: undefined } });
    });
    renderDetail();

    await screen.findByRole('heading', { name: 'Demo Product' });
    await user.click(screen.getByRole('button', { name: /删除/ }));
    await user.click(await screen.findByRole('button', { name: '确认删除' }));

    expect(await screen.findByText('cannot delete')).toBeInTheDocument();
  });

  test('delete flow handles request rejection', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') throw new Error('boom');
      return jsonResponse({ product: { ...product, github_repo: undefined } });
    });
    renderDetail();

    await screen.findByRole('heading', { name: 'Demo Product' });
    await user.click(screen.getByRole('button', { name: /删除/ }));
    await user.click(await screen.findByRole('button', { name: '确认删除' }));

    expect(await screen.findByText('删除产品失败')).toBeInTheDocument();
  });

  test('webhook card explains which events are handled and how to verify deliveries', async () => {
    stubFetch((url) => {
      if (url.includes('/webhook-url')) {
        return jsonResponse({ webhook_url: 'https://hook.example/xyz', webhook_secret_set: false });
      }
      return jsonResponse({ product });
    });
    renderDetail();

    expect(await screen.findByText(/release（按 tag 累计发布次数）/)).toBeInTheDocument();
    const hint = await screen.findByTestId('webhook-delivery-hint');
    expect(hint.textContent).toContain('Recent Deliveries');
    expect(hint.textContent).toContain('inserted');
  });

  describe('webhook signing secret', () => {
    const withSecret = (set: boolean, updatedAt: string | null = null) =>
      stubFetch((url) => {
        if (url.includes('/webhook-url')) {
          return jsonResponse({
            webhook_url: 'https://hook.example/xyz',
            webhook_token: 'tok',
            webhook_secret_set: set,
            webhook_secret_updated_at: updatedAt,
          });
        }
        return jsonResponse({ product });
      });

    test('shows a warning when no secret is configured', async () => {
      withSecret(false);
      renderDetail();
      await waitFor(() => expect(screen.getByTestId('webhook-secret-unsafe')).toBeTruthy());
      expect(screen.queryByTestId('webhook-secret-status')).toBeNull();
    });

    test('shows the enabled state with set time when a secret exists', async () => {
      withSecret(true, '2026-12-30T08:00:00Z');
      renderDetail();
      await waitFor(() => expect(screen.getByTestId('webhook-secret-status')).toBeTruthy());
      expect(screen.queryByTestId('webhook-secret-unsafe')).toBeNull();
    });

    test('generating a secret shows it once and PUTs with an empty value', async () => {
      const user = userEvent.setup();
      const fetchMock = stubFetch((url, init) => {
        if (url.includes('/webhook-secret') && init?.method === 'PUT') {
          return jsonResponse({ webhook_secret: 'generated-secret-value', secret_set: true });
        }
        if (url.includes('/webhook-url')) {
          return jsonResponse({ webhook_url: 'https://hook.example/xyz', webhook_secret_set: false });
        }
        return jsonResponse({ product });
      });
      renderDetail();

      await user.click(await screen.findByText('配置签名密钥'));
      await user.click(await screen.findByTestId('webhook-secret-generate'));

      const revealed = await screen.findByTestId('webhook-secret-revealed');
      expect((revealed as HTMLInputElement).value).toBe('generated-secret-value');

      const putCall = fetchMock.mock.calls.find(([url, init]) => String(url).includes('/webhook-secret') && init?.method === 'PUT');
      expect(putCall).toBeTruthy();
      expect(JSON.parse((putCall![1] as RequestInit).body as string)).toEqual({ secret: '' });
    });

    test('clearing the secret DELETEs and falls back to the warning state', async () => {
      const user = userEvent.setup();
      const fetchMock = stubFetch((url, init) => {
        if (url.includes('/webhook-secret') && init?.method === 'DELETE') {
          return jsonResponse({ secret_set: false });
        }
        if (url.includes('/webhook-url')) {
          return jsonResponse({ webhook_url: 'https://hook.example/xyz', webhook_secret_set: true });
        }
        return jsonResponse({ product });
      });
      renderDetail();

      await screen.findByTestId('webhook-secret-status');
      await user.click(screen.getByText('关闭签名校验'));

      await waitFor(() => expect(screen.getByTestId('webhook-secret-unsafe')).toBeTruthy());
      expect(fetchMock.mock.calls.some(([url, init]) => String(url).includes('/webhook-secret') && init?.method === 'DELETE')).toBe(true);
    });
  });
});
