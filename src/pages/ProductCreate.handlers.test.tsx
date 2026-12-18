import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductCreate from './ProductCreate';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const renderCreate = () =>
  renderPage(<ProductCreate />, {
    entry: '/products/create',
    path: '/products/create',
    extraRoutes: [
      { path: '/products', element: <div>products-list</div> },
      { path: '/products/:id', element: <div>product-detail</div> },
      { path: '/login', element: <div>login-route</div> },
    ],
  });

const fillRequired = (user: ReturnType<typeof userEvent.setup>) => {
  fireEvent.change(screen.getByPlaceholderText('输入产品名称'), { target: { value: 'New Product' } });
  fireEvent.change(screen.getByPlaceholderText('详细描述您的产品...'), { target: { value: 'a description long enough' } });
  fireEvent.change(screen.getByPlaceholderText('https://example.com'), { target: { value: 'https://example.com' } });
  fireEvent.change(screen.getByPlaceholderText('https://github.com/username/repo'), {
    target: { value: 'https://github.com/demo/repo' },
  });
};

describe('ProductCreate handlers', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('successful create posts payload and navigates to new product', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(() => jsonResponse({ product: { id: 12 } }));
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderCreate();

    fillRequired(user);
    await user.click(screen.getByRole('button', { name: /创建产品/ }));

    await waitFor(() => expect(location.get()).toBe('/products/12'));
    // URL 预览校验会先发一个 HEAD 请求，取真正的 POST 调用
    const postCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST') as [string, RequestInit];
    const [, init] = postCall;
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({
      name: 'New Product',
      description: 'a description long enough',
      homepage_url: 'https://example.com',
      github_repo: 'https://github.com/demo/repo',
    });
  });

  test('create failure with backend error shows that message', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ error: 'name exists' }, false, 400)));
    renderCreate();

    fillRequired(user);
    await user.click(screen.getByRole('button', { name: /创建产品/ }));

    expect(await screen.findByText('name exists')).toBeInTheDocument();
  });

  test('create failure without backend error uses translated fallback', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({}, false, 500)));
    renderCreate();

    fillRequired(user);
    await user.click(screen.getByRole('button', { name: /创建产品/ }));

    expect(await screen.findAllByText('创建产品失败，请重试')).not.toHaveLength(0);
  });

  test('create rejection shows translated fallback', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    renderCreate();

    fillRequired(user);
    await user.click(screen.getByRole('button', { name: /创建产品/ }));

    expect(await screen.findAllByText('创建产品失败，请重试')).not.toHaveLength(0);
  });

  test('missing token redirects to login without posting', async () => {
    const user = userEvent.setup();
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderCreate();

    fillRequired(user);
    await user.click(screen.getByRole('button', { name: /创建产品/ }));

    await waitFor(() => expect(location.get()).toBe('/login'));
    // 只有 URL 预览校验的 HEAD 请求，没有创建产品的 POST
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  test('required name validation blocks the request', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(() => jsonResponse({}));
    vi.stubGlobal('fetch', fetchMock);
    renderCreate();

    fireEvent.change(screen.getByPlaceholderText('详细描述您的产品...'), { target: { value: 'description ok' } });
    await user.click(screen.getByRole('button', { name: /创建产品/ }));

    expect(await screen.findByText('请输入产品名称')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('back and cancel buttons navigate to products list', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({})));
    const { location } = renderCreate();

    await user.click(screen.getAllByText('返回')[0]);
    await waitFor(() => expect(location.get()).toBe('/products'));
  });
});
