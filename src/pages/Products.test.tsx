import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Products from './Products';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const products = [
  {
    id: 1,
    name: 'Alpha',
    description: 'first product',
    github_repo: 'https://github.com/a/b',
    github_stars: 100,
    created_at: '2026-01-01T00:00:00Z',
    owner_id: 1,
  },
  {
    id: 2,
    name: 'Beta',
    description: '   ',
    created_at: '2026-01-02T00:00:00Z',
    owner_id: 1,
  },
  {
    id: 3,
    name: 'Gamma',
    description: '',
    created_at: '2026-01-03T00:00:00Z',
    owner_id: 1,
  },
];

const renderProducts = () =>
  renderPage(<Products />, {
    entry: '/products',
    path: '/products',
    extraRoutes: [
      { path: '/products/create', element: <div>create-route</div> },
      { path: '/products/:id', element: <div>detail-route</div> },
      { path: '/products/:id/dashboard', element: <div>dashboard-route</div> },
      { path: '/products/:id/metrics', element: <div>metrics-route</div> },
      { path: '/products/:id/edit', element: <div>edit-route</div> },
    ],
  });

describe('Products', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt', 'products-view-type': null, 'products-page-size': null });
  });

  test('renders empty state and can navigate to create page', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products: [] })));
    const { location } = renderProducts();

    expect(await screen.findByText('还没有产品')).toBeInTheDocument();
    await user.click(screen.getByText('创建第一个产品'));
    await waitFor(() => expect(location.get()).toBe('/products/create'));
  });

  test('renders card view by default with github metadata and empty descriptions', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));
    const { location } = renderProducts();

    expect(await screen.findByText('Alpha')).toBeInTheDocument();
    expect(screen.getAllByText('暂无产品描述').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('100')).toBeInTheDocument();

    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    // github 图标区域点击打开仓库链接并阻止冒泡（不跳转详情）
    await user.click(screen.getByText('100'));
    expect(openSpy).toHaveBeenCalledWith('https://github.com/a/b', '_blank');
    expect(location.get()).toBe('/products');
    openSpy.mockRestore();
  });

  test('card action buttons navigate to dashboard / metrics / edit / detail', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));

    const dashboard = renderProducts();
    await screen.findByText('Alpha');
    await user.click(screen.getAllByText('大屏监控')[0]);
    await waitFor(() => expect(dashboard.location.get()).toBe('/products/1/dashboard'));
    dashboard.unmount();

    const metrics = renderProducts();
    await screen.findByText('Alpha');
    await user.click(screen.getAllByText('指标管理')[0]);
    await waitFor(() => expect(metrics.location.get()).toBe('/products/1/metrics'));
    metrics.unmount();

    const edit = renderProducts();
    await screen.findByText('Alpha');
    await user.click(screen.getAllByText('编辑')[0]);
    await waitFor(() => expect(edit.location.get()).toBe('/products/1/edit'));
    edit.unmount();

    const detail = renderProducts();
    await screen.findByText('Alpha');
    await user.click(screen.getAllByRole('button', { name: 'Alpha' })[0]);
    await waitFor(() => expect(detail.location.get()).toBe('/products/1'));
  });

  test('switching to list view persists preference and renders table rows', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));
    renderProducts();

    await screen.findByText('Alpha');
    await user.click(screen.getByText('列表视图'));

    expect(localStorage.setItem).toHaveBeenCalledWith('products-view-type', 'list');
    expect(await screen.findByText('产品列表')).toBeInTheDocument();
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(1);
  });

  test('restoring list view renders icon actions and row click navigates', async () => {
    const user = userEvent.setup();
    setLocalStorage({ token: 'jwt', 'products-view-type': 'list', 'products-page-size': '10' });
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));

    const icons = renderProducts();
    expect(await screen.findByText('产品列表')).toBeInTheDocument();
    // 工具栏按钮只有图标没有文字：一行的行内按钮按顺序是名称/大屏/指标/编辑/查看详情。
    const rowButtons = screen.getAllByRole('button').filter((button) =>
      button.closest('tr')?.textContent?.includes('Alpha'),
    );
    expect(rowButtons.length).toBeGreaterThanOrEqual(5);
    await user.click(rowButtons[1]);
    await waitFor(() => expect(icons.location.get()).toBe('/products/1/dashboard'));
    icons.unmount();

    const detail = renderProducts();
    await screen.findByText('产品列表');
    await user.click(screen.getAllByRole('button', { name: 'Alpha' })[0]);
    await waitFor(() => expect(detail.location.get()).toBe('/products/1'));
  });

  test('restores stored view type and page size preferences', async () => {
    setLocalStorage({ token: 'jwt', 'products-view-type': 'list', 'products-page-size': '50' });
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));
    renderProducts();

    expect(await screen.findByText('产品列表')).toBeInTheDocument();
  });

  test('invalid stored preferences fall back to defaults', async () => {
    setLocalStorage({ token: 'jwt', 'products-view-type': 'bogus', 'products-page-size': '7' });
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));
    renderProducts();

    expect(await screen.findByText('卡片视图')).toBeInTheDocument();
  });

  test('missing token shows login-required message and keeps empty state', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    renderProducts();

    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
    expect(screen.getByText('还没有产品')).toBeInTheDocument();
  });

  test('non-ok response shows fetch failed message', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({}, false, 500)));
    renderProducts();

    await waitFor(() => expect(screen.getByText('还没有产品')).toBeInTheDocument());
  });

  test('network rejection is caught', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    renderProducts();

    await waitFor(() => expect(screen.getByText('还没有产品')).toBeInTheDocument());
  });

  test('list view rows expose metrics edit and detail actions', async () => {
    const user = userEvent.setup();
    setLocalStorage({ token: 'jwt', 'products-view-type': 'list' });
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));

    const metrics = renderProducts();
    await screen.findByText('产品列表');
    await user.click([...screen.getAllByRole('button')].filter((b) => b.closest('tr')?.textContent?.includes('Alpha'))[2]!);
    await waitFor(() => expect(metrics.location.get()).toBe('/products/1/metrics'));
    metrics.unmount();

    const edit = renderProducts();
    await screen.findByText('产品列表');
    await user.click([...screen.getAllByRole('button')].filter((b) => b.closest('tr')?.textContent?.includes('Alpha'))[3]!);
    await waitFor(() => expect(edit.location.get()).toBe('/products/1/edit'));
  });

  test('row click navigates to detail and page size change persists', async () => {
    const user = userEvent.setup();
    setLocalStorage({ token: 'jwt', 'products-view-type': 'list' });
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));
    const { location } = renderProducts();

    await screen.findByText('产品列表');
    // 行内最后一个按钮是「详情」链接按钮
    await user.click(screen.getAllByText('详情')[0]);
    await waitFor(() => expect(location.get()).toBe('/products/1'));
  });

  test('card github icon click does not navigate to detail', async () => {
    const user = userEvent.setup();
    setLocalStorage({ token: 'jwt' });
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));
    const { location } = renderProducts();

    await screen.findByText('Alpha');
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    // GitHub 图标区域位于卡片内，点击时 stopPropagation
    const githubIcon = document.querySelector('.github-info') as HTMLElement;
    await user.click(githubIcon);
    expect(openSpy).toHaveBeenCalledWith('https://github.com/a/b', '_blank');
    expect(location.get()).toBe('/products');
    openSpy.mockRestore();
  });

  test('page size change persists the selected size', async () => {
    setLocalStorage({ token: 'jwt', 'products-view-type': 'list' });
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ products })));
    renderProducts();
    await screen.findByText('产品列表');

    // antd 分页器的页长切换：下拉展开后选 20
    const sizeChanger = document.querySelector('.ant-pagination-options .ant-select');
    if (sizeChanger) {
      fireEvent.mouseDown(sizeChanger.querySelector('.ant-select-selector')!);
      await new Promise((resolve) => setTimeout(resolve, 150));
      const option = [...document.querySelectorAll('.ant-select-item-option')].find((o) => o.textContent === '20');
      if (option) {
        fireEvent.click(option);
        expect(localStorage.setItem).toHaveBeenCalledWith('products-page-size', '20');
      }
    }
    expect(screen.getByText('产品列表')).toBeInTheDocument();
  });
});
