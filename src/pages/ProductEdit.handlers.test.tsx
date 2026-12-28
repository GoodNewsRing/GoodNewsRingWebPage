import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductEdit from './ProductEdit';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const product = {
  id: 5,
  name: 'Existing',
  description: 'an existing description longer than ten chars',
  homepage_url: 'https://example.com',
  github_repo: 'https://github.com/demo/repo',
  owner_id: 1,
  public_dashboard: true,
};

const renderEdit = () =>
  renderPage(<ProductEdit />, {
    entry: '/products/5/edit',
    path: '/products/:id/edit',
    extraRoutes: [
      { path: '/products', element: <div>products-list</div> },
      { path: '/products/:id', element: <div>detail-route</div> },
      { path: '/login', element: <div>login-route</div> },
    ],
  });

describe('ProductEdit handlers', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('shows spinner while fetching, then prefills the form', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product })));
    const { container } = renderEdit();

    expect(container.querySelector('.product-edit-loading')).toBeTruthy();
    expect(await screen.findByText('编辑产品信息')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Existing')).toBeInTheDocument();
    expect(screen.getByDisplayValue(product.description)).toBeInTheDocument();
    expect(screen.getByDisplayValue('https://example.com')).toBeInTheDocument();
    expect(screen.getByDisplayValue('https://github.com/demo/repo')).toBeInTheDocument();
  });

  test('404 redirects to /products', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({}, false, 404)));
    const { location } = renderEdit();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('403 redirects to /products', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({}, false, 403)));
    const { location } = renderEdit();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('other non-ok shows fetch-detail-failed toast', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({}, false, 500)));
    renderEdit();

    expect(await screen.findByText('产品不存在或您没有权限编辑此产品')).toBeInTheDocument();
  });

  test('network error falls back to the no-permission card', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    renderEdit();

    expect(await screen.findByText('产品不存在或您没有权限编辑此产品')).toBeInTheDocument();
  });

  test('missing token redirects to login', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderEdit();

    await waitFor(() => expect(location.get()).toBe('/login'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('back and cancel buttons navigate to detail', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product })));
    const { location } = renderEdit();

    await screen.findByText('编辑产品信息');
    await user.click(screen.getAllByText('返回')[0]);
    await waitFor(() => expect(location.get()).toBe('/products/5'));
  });

  test('successful save PUTs the payload and navigates to detail', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') return jsonResponse({});
      return jsonResponse({ product });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderEdit();

    await screen.findByText('编辑产品信息');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    await waitFor(() => expect(location.get()).toBe('/products/5'));
    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(putCall).toBeTruthy();
    const body = JSON.parse(putCall![1]!.body as string);
    expect(body.name).toBe('Existing');
  });

  test('failed save with backend error message stays on page', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) =>
        init?.method === 'PUT' ? jsonResponse({ error: 'name taken' }, false, 400) : jsonResponse({ product }),
      ),
    );
    const { location } = renderEdit();

    await screen.findByText('编辑产品信息');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findByText('name taken')).toBeInTheDocument();
    expect(location.get()).toBe('/products/5/edit');
  });

  test('failed save without backend error falls back to translated text', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) =>
        init?.method === 'PUT' ? jsonResponse({}, false, 500) : jsonResponse({ product }),
      ),
    );
    renderEdit();

    await screen.findByText('编辑产品信息');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findAllByText('更新产品失败，请重试')).not.toHaveLength(0);
  });

  test('save request rejection shows generic failure', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'PUT') throw new Error('boom');
        return jsonResponse({ product });
      }),
    );
    renderEdit();

    await screen.findByText('编辑产品信息');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findAllByText('更新产品失败，请重试')).not.toHaveLength(0);
  });

  test('clearing name triggers required validation and blocks submit', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(() => jsonResponse({ product }));
    vi.stubGlobal('fetch', fetchMock);
    renderEdit();

    await screen.findByText('编辑产品信息');
    await user.clear(screen.getByDisplayValue('Existing'));
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findByText('请输入产品名称')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'PUT')).toBe(false);
  });

  test('invalid github repo triggers pattern validation', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product })));
    renderEdit();

    await screen.findByText('编辑产品信息');
    const repoInput = screen.getByDisplayValue('https://github.com/demo/repo');
    await user.clear(repoInput);
    await user.type(repoInput, 'not-a-repo');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findByText('请输入有效的GitHub仓库地址')).toBeInTheDocument();
  });

  test('invalid homepage url triggers url validation', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product })));
    renderEdit();

    await screen.findByText('编辑产品信息');
    const homepage = screen.getByDisplayValue('https://example.com');
    await user.clear(homepage);
    await user.type(homepage, 'not-a-url');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findByText('请输入有效的网址')).toBeInTheDocument();
  });

  test('save without token toasts login-required', async () => {
    setLocalStorage({ token: 'jwt' });
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product })));
    renderEdit();
    await screen.findByText('编辑产品信息');

    // 表单加载完后 token 被清空，此时点保存应提示登录
    setLocalStorage({});
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });
  test('public dashboard switch defaults to on and PUTs the new value', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') return jsonResponse({});
      return jsonResponse({ product });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderEdit();

    await screen.findByText('编辑产品信息');
    const toggle = screen.getByRole('switch', { name: /公开大屏/ });
    expect(toggle).toHaveAttribute('aria-checked', 'true');

    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    await waitFor(() => expect(location.get()).toBe('/products/5'));
    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    const body = JSON.parse(putCall![1]!.body as string);
    expect(body.public_dashboard).toBe(false);
  });

  test('product with dashboard already closed renders the switch off', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product: { ...product, public_dashboard: false } })));
    renderEdit();

    await screen.findByText('编辑产品信息');
    expect(screen.getByRole('switch', { name: /公开大屏/ })).toHaveAttribute('aria-checked', 'false');
  });
});
