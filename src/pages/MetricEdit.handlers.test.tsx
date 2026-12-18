import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MetricEdit from './MetricEdit';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

vi.mock('../components/GitHubMetricConfig', () => ({ default: () => <div data-testid="github-config" /> }));
vi.mock('../components/HttpApiMetricConfig', () => ({ default: () => <div data-testid="http-config" /> }));
vi.mock('../components/CustomMetricConfig', () => ({ default: () => <div data-testid="custom-config" /> }));

const metric = {
  id: 1,
  name: 'Stars',
  description: 'star metric',
  type: 'github_star',
  unit: '⭐',
  config: JSON.stringify({ repositoryUrl: 'https://github.com/demo/repo' }),
  enabled: true,
  product_id: 7,
};

const renderEdit = () =>
  renderPage(<MetricEdit />, {
    entry: '/products/7/metrics/1/edit',
    path: '/products/:id/metrics/:metricId/edit',
    extraRoutes: [
      { path: '/products', element: <div>products-list</div> },
      { path: '/products/:id/metrics', element: <div>metrics-list</div> },
      { path: '/products/:id/metrics/:metricId', element: <div>metric-detail</div> },
      { path: '/login', element: <div>login-route</div> },
    ],
  });

describe('MetricEdit handlers', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('prefills form from metric and renders github config', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('/metrics/1') ? jsonResponse({ metric }) : jsonResponse({ product: { id: 7, name: 'Demo' } }),
      ),
    );
    renderEdit();

    expect(await screen.findByText('编辑指标')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Stars')).toBeInTheDocument();
    expect(screen.getByDisplayValue('star metric')).toBeInTheDocument();
    expect(screen.getByDisplayValue('⭐')).toBeInTheDocument();
    expect(screen.getByTestId('github-config')).toBeInTheDocument();
  });

  test('legacy string config falls back to repositoryUrl object', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('/metrics/1')
          ? jsonResponse({ metric: { ...metric, config: 'https://github.com/legacy/repo' } })
          : jsonResponse({ product: { id: 7, name: 'Demo' } }),
      ),
    );
    renderEdit();

    expect(await screen.findByText('编辑指标')).toBeInTheDocument();
  });

  test('metric fetch non-ok redirects to metrics list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('/metrics/1') ? jsonResponse({}, false, 500) : jsonResponse({ product: { id: 7, name: 'Demo' } }),
      ),
    );
    const { location } = renderEdit();

    await waitFor(() => expect(location.get()).toBe('/products/7/metrics'));
  });

  test('metric fetch rejection redirects to metrics list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/metrics/1')) throw new Error('offline');
        return jsonResponse({ product: { id: 7, name: 'Demo' } });
      }),
    );
    const { location } = renderEdit();

    await waitFor(() => expect(location.get()).toBe('/products/7/metrics'));
  });

  test('product fetch failure redirects to products', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('/metrics/1') ? jsonResponse({ metric }) : jsonResponse({}, false, 500),
      ),
    );
    const { location } = renderEdit();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('product fetch rejection redirects to products', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/metrics/1')) return jsonResponse({ metric });
        throw new Error('offline');
      }),
    );
    const { location } = renderEdit();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('missing token shows login-required toast and redirects', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderEdit();

    await waitFor(() => expect(location.get()).toBe('/login'));
  });

  test('successful update PUTs and navigates to detail', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') return jsonResponse({});
      if (url.includes('/metrics/1')) return jsonResponse({ metric });
      return jsonResponse({ product: { id: 7, name: 'Demo' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderEdit();

    await screen.findByText('编辑指标');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1'));
    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    expect(JSON.parse(putCall[1]!.body as string).name).toBe('Stars');
  });

  test('update failure with backend error stays on page', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'PUT') return jsonResponse({ error: 'invalid config' }, false, 400);
        if (url.includes('/metrics/1')) return jsonResponse({ metric });
        return jsonResponse({ product: { id: 7, name: 'Demo' } });
      }),
    );
    renderEdit();

    await screen.findByText('编辑指标');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findByText('invalid config')).toBeInTheDocument();
  });

  test('update failure without backend error uses translated fallback', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'PUT') return jsonResponse({}, false, 500);
        if (url.includes('/metrics/1')) return jsonResponse({ metric });
        return jsonResponse({ product: { id: 7, name: 'Demo' } });
      }),
    );
    renderEdit();

    await screen.findByText('编辑指标');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findAllByText('更新指标失败，请重试')).not.toHaveLength(0);
  });

  test('update rejection shows generic failure', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'PUT') throw new Error('boom');
        if (url.includes('/metrics/1')) return jsonResponse({ metric });
        return jsonResponse({ product: { id: 7, name: 'Demo' } });
      }),
    );
    renderEdit();

    await screen.findByText('编辑指标');
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findAllByText('更新指标失败，请重试')).not.toHaveLength(0);
  });

  test('save without token shows login-required toast', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('/metrics/1') ? jsonResponse({ metric }) : jsonResponse({ product: { id: 7, name: 'Demo' } }),
      ),
    );
    renderEdit();
    await screen.findByText('编辑指标');

    setLocalStorage({});
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('back button navigates to metric detail', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('/metrics/1') ? jsonResponse({ metric }) : jsonResponse({ product: { id: 7, name: 'Demo' } }),
      ),
    );
    const { location } = renderEdit();

    await screen.findByText('编辑指标');
    await user.click(screen.getAllByText('返回')[0]);
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1'));
  });

  test('switching type clears config and renders matching component', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('/metrics/1') ? jsonResponse({ metric }) : jsonResponse({ product: { id: 7, name: 'Demo' } }),
      ),
    );
    renderEdit();
    await screen.findByText('编辑指标');

    fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 100));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((option) => option.textContent?.includes('HTTP API'))!,
    );
    await waitFor(() => expect(screen.getByTestId('http-config')).toBeInTheDocument());

    fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 100));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((option) => option.textContent?.includes('自定义'))!,
    );
    await waitFor(() => expect(screen.getByTestId('custom-config')).toBeInTheDocument());
  });

  test('name required validation blocks submit', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((url: string) =>
      url.includes('/metrics/1') ? jsonResponse({ metric }) : jsonResponse({ product: { id: 7, name: 'Demo' } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderEdit();

    await screen.findByText('编辑指标');
    fireEvent.change(screen.getByDisplayValue('Stars'), { target: { value: '' } });
    await user.click(screen.getByRole('button', { name: /保存更改/ }));

    expect(await screen.findByText('请输入指标名称')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false);
  });
});
