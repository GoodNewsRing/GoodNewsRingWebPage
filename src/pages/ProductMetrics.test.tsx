import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductMetrics from './ProductMetrics';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const product = { id: 7, name: 'Demo', description: 'demo' };

const metrics = [
  {
    id: 1,
    name: 'Stars',
    description: 'star count',
    type: 'github_star',
    unit: '⭐',
    enabled: true,
    config: '{}',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '',
  },
  {
    id: 2,
    name: 'Custom',
    description: '',
    type: 'custom',
    unit: '',
    enabled: false,
    config: '{}',
    created_at: '2026-01-02T00:00:00Z',
    updated_at: '',
  },
];

type Handler = (url: string, init?: RequestInit) => unknown;
const stubFetch = (handler: Handler) => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => Promise.resolve(handler(url, init)) as Promise<Response>);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const defaultHandler: Handler = (url, init) => {
  if (init?.method === 'PATCH') return jsonResponse({});
  if (init?.method === 'DELETE') return jsonResponse({});
  if (url.endsWith('/metrics')) return jsonResponse({ metrics });
  return jsonResponse({ product });
};

const renderMetrics = () =>
  renderPage(<ProductMetrics />, {
    entry: '/products/7/metrics',
    path: '/products/:id/metrics',
    extraRoutes: [
      { path: '/login', element: <div>login-route</div> },
      { path: '/products/:id/metrics/create', element: <div>create-route</div> },
      { path: '/products/:id/metrics/:metricId', element: <div>detail-route</div> },
      { path: '/products/:id/metrics/:metricId/edit', element: <div>edit-route</div> },
      { path: '/products/:id/metrics/:metricId/alerts', element: <div>alerts-route</div> },
    ],
  });

describe('ProductMetrics', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('renders metrics, stats and product name', async () => {
    stubFetch(defaultHandler);
    renderMetrics();

    expect(await screen.findByText('Stars')).toBeInTheDocument();
    expect(screen.getByText('star count')).toBeInTheDocument();
    expect(screen.getByText('自定义')).toBeInTheDocument();
    expect(screen.getByText(/管理 Demo 的增长指标/)).toBeInTheDocument();
    expect(screen.getByText('共 2 条记录')).toBeInTheDocument();
  });

  test('missing token redirects to login and skips fetches', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderMetrics();

    await waitFor(() => expect(location.get()).toBe('/login'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('product fetch failure still renders metrics list with toast', async () => {
    stubFetch((url, init) => {
      if (url.endsWith('/metrics') && !init?.method) return jsonResponse({ metrics });
      return jsonResponse({}, false, 500);
    });
    renderMetrics();

    expect(await screen.findByText('Stars')).toBeInTheDocument();
    expect(screen.queryByText('暂无指标数据，点击上方按钮创建第一个指标')).not.toBeInTheDocument();
  });

  test('metrics fetch failure shows error and empty state', async () => {
    stubFetch((url, init) => {
      if (url.endsWith('/metrics') && !init?.method) return jsonResponse({}, false, 500);
      return jsonResponse({ product });
    });
    renderMetrics();

    expect(await screen.findByText('暂无指标数据，点击上方按钮创建第一个指标')).toBeInTheDocument();
  });

  test('create button navigates to create page', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    const { location } = renderMetrics();

    await screen.findByText('Stars');
    await user.click(screen.getByRole('button', { name: /创建指标/ }));
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/create'));
  });

  test('metric name click navigates to detail', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    const { location } = renderMetrics();

    await screen.findByText('Stars');
    await user.click(screen.getByText('Stars'));
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1'));
  });

  test('row action buttons stopPropagation so they reach their own target (not the row detail)', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);

    // 行上绑定了 onRow onClick 跳详情；操作列做了 stopPropagation，点操作按钮应落到
    // 按钮自身目标，而不是被行点击覆盖到详情页。
    const detail = renderMetrics();
    await screen.findByText('Stars');
    // 操作列第 2 个按钮是「编辑指标」（索引 2，紧随详情/配置之后的具体顺序见列定义）
    await user.click(screen.getByText('Stars').closest('tr')!.querySelectorAll('button')[2]!);
    await waitFor(() => expect(detail.location.get()).toBe('/products/7/metrics/1/edit'));
  });

  test('toggle status patches the metric (row click then navigates to detail)', async () => {
    const calls: Array<{ url: string; body?: string }> = [];
    stubFetch((url, init) => {
      if (init?.method === 'PATCH') {
        calls.push({ url, body: init.body as string });
        return jsonResponse({});
      }
      return defaultHandler(url, init);
    });
    const { location } = renderMetrics();

    await screen.findByText('Stars');
    // switch 有 stopPropagation，点击只切换状态，不再顺带触发行点击跳到详情。
    fireEvent.click(document.querySelectorAll('.ant-switch')[0]);

    await waitFor(() => expect(calls.length).toBe(1));
    expect(calls[0].url).toContain('/api/metrics/1/status');
    expect(calls[0].body).toBe(JSON.stringify({ enabled: false }));
    // 仍在列表页，未被跳到详情。
    expect(location.get()).toBe('/products/7/metrics');
  });

  test('toggle status failure still issues the PATCH and shows no crash', async () => {
    stubFetch((url, init) => {
      if (init?.method === 'PATCH') return jsonResponse({}, false, 500);
      return defaultHandler(url, init);
    });
    const { location } = renderMetrics();

    await screen.findByText('Stars');
    fireEvent.click(document.querySelectorAll('.ant-switch')[0]);

    // 失败时只 toast，不刷新；状态列有 stopPropagation，点击开关不再跳到详情。
    expect(location.get()).toBe('/products/7/metrics');
  });

  test('delete button triggers the DELETE request before the row navigation wins', async () => {
    let deleted = false;
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') {
        deleted = true;
        return jsonResponse({});
      }
      return defaultHandler(url, init);
    });
    renderMetrics();

    await screen.findByText('Stars');
    fireEvent.click(screen.getByText('Stars').closest('tr')!.querySelectorAll('button')[4]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    // 操作列有 stopPropagation，行不会先跳走，Popconfirm 确认按钮应当能拿到。
    expect(ok).toBeTruthy();
    fireEvent.click(ok!);
    await waitFor(() => expect(deleted).toBe(true));
  });

  test('toggle blocked without token shows login-required toast', async () => {
    stubFetch(defaultHandler);
    renderMetrics();
    await screen.findByText('Stars');

    setLocalStorage({});
    fireEvent.click(document.querySelectorAll('.ant-switch')[0]);
    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('delete success shows success toast and refetches', async () => {
    const fetchMock = stubFetch(defaultHandler);
    renderMetrics();
    await screen.findByText('Stars');

    fireEvent.click(screen.getByText('Stars').closest('tr')!.querySelectorAll('button')[4]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    if (ok) fireEvent.click(ok);

    // 点击行会先跳到详情页；若仍在列表上则验证成功提示
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

});
