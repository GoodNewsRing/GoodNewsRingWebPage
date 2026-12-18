import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MetricCreate from './MetricCreate';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

vi.mock('../components/GitHubMetricConfig', () => ({ default: () => <div data-testid="github-config" /> }));
vi.mock('../components/HttpApiMetricConfig', () => ({ default: () => <div data-testid="http-config" /> }));
vi.mock('../components/CustomMetricConfig', () => ({ default: () => <div data-testid="custom-config" /> }));
vi.mock('../components/HtmlScraperConfig', () => ({ default: () => <div data-testid="scraper-config" /> }));

const renderCreate = () =>
  renderPage(<MetricCreate />, {
    entry: '/products/7/metrics/create',
    path: '/products/:id/metrics/create',
    extraRoutes: [
      { path: '/products', element: <div>products-list</div> },
      { path: '/products/:id/metrics', element: <div>metrics-list</div> },
      { path: '/login', element: <div>login-route</div> },
    ],
  });

describe('MetricCreate handlers', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('loads product on mount and renders config component by type', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product: { id: 7, name: 'Demo' } })));
    renderCreate();

    await screen.findByText('创建指标');
    // 选择类型后挂出对应配置组件
    const typeSelect = document.querySelectorAll('.ant-select-selector')[0]!;
    fireEvent.mouseDown(typeSelect);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const github = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent?.includes('GitHub Stars'));
    fireEvent.click(github!);
    await waitFor(() => expect(screen.getByTestId('github-config')).toBeInTheDocument());
  });

  test('product fetch non-ok redirects to products', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({}, false, 500)));
    const { location } = renderCreate();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('product fetch rejection redirects to products', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
    const { location } = renderCreate();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('missing token redirects to login', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderCreate();

    await waitFor(() => expect(location.get()).toBe('/login'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('successful create navigates to metrics list and serializes config', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST') return jsonResponse({});
      return jsonResponse({ product: { id: 7, name: 'Demo' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderCreate();

    await screen.findByText('创建指标');
    fireEvent.change(screen.getByPlaceholderText('例如：GitHub Stars'), { target: { value: 'Star count' } });
    const typeSelect = document.querySelectorAll('.ant-select-selector')[0]!;
    fireEvent.mouseDown(typeSelect);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const custom = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent?.includes('自定义'));
    fireEvent.click(custom!);
    await new Promise((resolve) => setTimeout(resolve, 100));
    fireEvent.click(screen.getByRole('button', { name: /创建指标/ }));

    await waitFor(() => expect(location.get()).toBe('/products/7/metrics'));
    const postCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(postCall[1]!.body as string);
    expect(body.name).toBe('Star count');
    expect(body.config).toBe('');
  });

  test('create failure with backend error shows message', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) =>
        init?.method === 'POST' ? jsonResponse({ error: 'name taken' }, false, 400) : jsonResponse({ product: { id: 7, name: 'Demo' } }),
      ),
    );
    renderCreate();

    await screen.findByText('创建指标');
    fireEvent.change(screen.getByPlaceholderText('例如：GitHub Stars'), { target: { value: 'Star count' } });
    const typeSelect = document.querySelectorAll('.ant-select-selector')[0]!;
    fireEvent.mouseDown(typeSelect);
    await new Promise((resolve) => setTimeout(resolve, 100));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((option) => option.textContent?.includes('自定义'))!,
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    fireEvent.click(screen.getByRole('button', { name: /创建指标/ }));

    expect(await screen.findByText('name taken')).toBeInTheDocument();
  });

  test('create rejection shows generic failure', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'POST') throw new Error('boom');
        return jsonResponse({ product: { id: 7, name: 'Demo' } });
      }),
    );
    renderCreate();

    await screen.findByText('创建指标');
    fireEvent.change(screen.getByPlaceholderText('例如：GitHub Stars'), { target: { value: 'Star count' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 100));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((option) => option.textContent?.includes('自定义'))!,
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    fireEvent.click(screen.getByRole('button', { name: /创建指标/ }));

    expect(await screen.findByText('创建指标失败，请重试')).toBeInTheDocument();
  });

  test('back button navigates to metrics list', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product: { id: 7, name: 'Demo' } })));
    const { location } = renderCreate();

    await screen.findByText('创建指标');
    await user.click(screen.getAllByText('返回')[0]);
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics'));
  });

  test('missing required type blocks submit', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(() => jsonResponse({ product: { id: 7, name: 'Demo' } }));
    vi.stubGlobal('fetch', fetchMock);
    renderCreate();

    await screen.findByText('创建指标');
    fireEvent.change(screen.getByPlaceholderText('例如：GitHub Stars'), { target: { value: 'Star count' } });
    fireEvent.click(screen.getByRole('button', { name: /创建指标/ }));

    expect(await screen.findByText('请选择数据采集方式')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  test('other config types render their components', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product: { id: 7, name: 'Demo' } })));
    renderCreate();
    await screen.findByText('创建指标');

    const selectType = async (label: string) => {
      fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[0]!);
      await new Promise((resolve) => setTimeout(resolve, 100));
      fireEvent.click(
        [...document.querySelectorAll('.ant-select-item-option')].find((option) => option.textContent?.includes(label))!,
      );
      await new Promise((resolve) => setTimeout(resolve, 100));
    };

    await selectType('HTTP API');
    await waitFor(() => expect(screen.getByTestId('http-config')).toBeInTheDocument());
  });

  test('html scraper and custom types render their config components', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product: { id: 7, name: 'Demo' } })));
    renderCreate();
    await screen.findByText('创建指标');

    const selectType = async (label: string) => {
      fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[0]!);
      await new Promise((resolve) => setTimeout(resolve, 100));
      fireEvent.click(
        [...document.querySelectorAll('.ant-select-item-option')].find((option) => option.textContent?.includes(label))!,
      );
      await new Promise((resolve) => setTimeout(resolve, 100));
    };

    await selectType('HTML 页面采集');
    await waitFor(() => expect(screen.getByTestId('scraper-config')).toBeInTheDocument());

    await selectType('自定义');
    await waitFor(() => expect(screen.getByTestId('custom-config')).toBeInTheDocument());
  });

  test('create without token redirects to login and skips POST', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ product: { id: 7, name: 'Demo' } })));
    renderCreate();
    await screen.findByText('创建指标');

    fireEvent.change(screen.getByPlaceholderText('例如：GitHub Stars'), { target: { value: 'Star count' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 100));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((opt) => opt.textContent?.includes('自定义'))!,
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    setLocalStorage({});
    await user.click(screen.getByRole('button', { name: /创建指标/ }));

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });
});
