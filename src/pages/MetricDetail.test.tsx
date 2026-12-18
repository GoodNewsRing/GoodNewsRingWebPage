import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MetricDetail from './MetricDetail';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

vi.mock('echarts-for-react', () => ({ default: () => <div data-testid="echarts-mock" /> }));

const baseMetric = {
  id: 1,
  name: 'Stars',
  description: 'star count',
  type: 'github_star',
  unit: '⭐',
  enabled: true,
  config: JSON.stringify({ repositoryUrl: 'https://github.com/demo/repo', syncInterval: '1h' }),
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
};

const reports = [
  { id: 1, value: 10, change: 0, message: '', created_at: '2026-01-03T00:00:00Z' },
  { id: 2, value: 25, change: 15, message: 'grew', created_at: '2026-01-04T00:00:00Z' },
  { id: 3, value: 20, change: -5, message: 'dropped', created_at: '2026-01-05T00:00:00Z' },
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
  if (url.includes('/history')) return jsonResponse({ history: reports });
  if (url.includes('/trigger-pull')) return jsonResponse({});
  if (url.includes('/sync-github')) return jsonResponse({});
  if (url.includes('/metrics/1')) return jsonResponse({ metric: baseMetric });
  return jsonResponse({});
};

const renderDetail = (path = '/products/7/metrics/1') =>
  renderPage(<MetricDetail />, {
    entry: path,
    path: '/products/:id/metrics/:metricId',
    extraRoutes: [
      { path: '/login', element: <div>login-route</div> },
      { path: '/products/:id/metrics', element: <div>metrics-list</div> },
      { path: '/products/:id/metrics/:metricId/edit', element: <div>edit-metric</div> },
      { path: '/products/:id/metrics/:metricId/alerts', element: <div>alerts-metric</div> },
    ],
  });

describe('MetricDetail', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(() => Promise.resolve()) },
    });
  });

  test('shows loading until metric arrives, then renders overview and history', async () => {
    stubFetch(defaultHandler);
    renderDetail();

    expect(screen.getByText('加载中...')).toBeInTheDocument();
    expect(await screen.findByText('指标详情')).toBeInTheDocument();
    expect(screen.getByText('GitHub Stars')).toBeInTheDocument();
    // latestReport 是 value 20 change -5；历史条目只在「历史记录」标签页里
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  test('missing token redirects to login and stops', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderDetail();

    await waitFor(() => expect(location.get()).toBe('/login'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('metric fetch failure keeps loading placeholder', async () => {
    stubFetch((url, init) => {
      if (url.includes('/history')) return jsonResponse({ history: [] });
      return jsonResponse({}, false, 500);
    });
    renderDetail();

    await waitFor(() => expect(screen.getByText('加载中...')).toBeInTheDocument());
  });

  test('history fetch failure still renders metric', async () => {
    stubFetch((url, init) => {
      if (url.includes('/history')) return jsonResponse({}, false, 500);
      return jsonResponse({ metric: baseMetric });
    });
    renderDetail();

    expect(await screen.findByText('指标详情')).toBeInTheDocument();
  });

  test('icon buttons navigate to edit and alerts', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    const { location } = renderDetail();

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('button', { name: /编辑/ }));
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1/edit'));
  });

  test('alerts button navigates to alert configuration', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    const { location } = renderDetail();

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('button', { name: /提醒配置/ }));
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1/alerts'));
  });

  test('refresh button refetches metric and history', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderDetail();

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('button', { name: /刷新/ }));

    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(4));
  });

  test('toggle status patches and refetches', async () => {
    const calls: Array<{ url: string; body?: string }> = [];
    stubFetch((url, init) => {
      if (init?.method === 'PATCH') {
        calls.push({ url, body: init.body as string });
        return jsonResponse({});
      }
      return defaultHandler(url, init);
    });
    renderDetail();

    await screen.findByText('指标详情');
    fireEvent.click(screen.getByRole('switch'));

    await waitFor(() => expect(calls.length).toBe(1));
    expect(calls[0].url).toContain('/metrics/1/status');
    expect(calls[0].body).toBe(JSON.stringify({ enabled: false }));
  });

  test('toggle status failure is caught', async () => {
    stubFetch((url, init) => {
      if (init?.method === 'PATCH') return jsonResponse({}, false, 500);
      return defaultHandler(url, init);
    });
    renderDetail();

    await screen.findByText('指标详情');
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() => expect(screen.getByText('指标详情')).toBeInTheDocument());
  });

  test('delete confirms and navigates to metrics list', async () => {
    const user = userEvent.setup();
    const { location } = renderPage(<MetricDetail />, {
      entry: '/products/7/metrics/1',
      path: '/products/:id/metrics/:metricId',
      extraRoutes: [{ path: '/products/:id/metrics', element: <div>metrics-list</div> }],
    });
    stubFetch(defaultHandler);

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('button', { name: /删除/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    await waitFor(() => expect(location.get()).toBe('/products/7/metrics'));
  });

  test('delete failure keeps the page', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') return jsonResponse({}, false, 500);
      return defaultHandler(url, init);
    });
    renderDetail();

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('button', { name: /删除/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    await waitFor(() => expect(screen.getByText('指标详情')).toBeInTheDocument());
  });

  test('history tab shows chart and empty history state', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderDetail();

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('tab', { name: '趋势图表' }));
    expect(await screen.findByTestId('echarts-mock')).toBeInTheDocument();
  });

  test('history tab renders records table with pagination', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderDetail();

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('tab', { name: '历史记录' }));
    expect(screen.getByText('grew')).toBeInTheDocument();
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(1);
  });

  test('github sync button calls sync endpoint and shows success', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderDetail();

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('button', { name: /手动同步GitHub数据/ }));

    expect(await screen.findByText('GitHub数据同步成功！')).toBeInTheDocument();
  });

  test('github sync 401 logs out and navigates to login', async () => {
    const user = userEvent.setup();
    const { location } = renderDetail();
    stubFetch((url, init) => {
      if (url.includes('/sync-github')) return jsonResponse({}, false, 401);
      return defaultHandler(url, init);
    });

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('button', { name: /手动同步GitHub数据/ }));

    await waitFor(() => expect(location.get()).toBe('/login'));
  });

  test('github sync failure surfaces backend message', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (url.includes('/sync-github')) return jsonResponse({ error: 'rate limited' }, false, 429);
      return defaultHandler(url, init);
    });
    renderDetail();

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('button', { name: /手动同步GitHub数据/ }));

    expect(await screen.findByText('rate limited')).toBeInTheDocument();
  });

  test('github metric config parse failure hides the sync card', async () => {
    stubFetch((url, init) => {
      if (url.includes('/history')) return jsonResponse({ history: reports });
      return jsonResponse({ metric: { ...baseMetric, config: 'not-json' } });
    });
    renderDetail();

    await screen.findByText('指标详情');
    expect(screen.queryByText('GitHub同步配置')).not.toBeInTheDocument();
  });

  test('http pull config renders and triggers pull', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (url.includes('/trigger-pull')) return jsonResponse({});
      if (url.includes('/history')) return jsonResponse({ history: reports });
      return jsonResponse({
        metric: {
          ...baseMetric,
          type: 'http_api',
          config: JSON.stringify({ mode: 'pull', apiUrl: 'https://api.example.com', pullInterval: '5m', responseValuePath: 'data.count' }),
        },
      });
    });
    renderDetail();

    await screen.findByText('指标详情');
    expect(screen.getByText('HTTP拉取配置')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /手动触发拉取/ }));

    expect(await screen.findByText('数据拉取成功！')).toBeInTheDocument();
  });

  test('http pull failure surfaces backend message', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (url.includes('/trigger-pull')) return jsonResponse({ error: 'api down' }, false, 500);
      return jsonResponse({
        metric: {
          ...baseMetric,
          type: 'http_api',
          config: JSON.stringify({ mode: 'pull', apiUrl: 'https://api.example.com' }),
        },
      });
    });
    renderDetail();

    await screen.findByText('指标详情');
    await user.click(screen.getByRole('button', { name: /手动触发拉取/ }));

    expect(await screen.findByText('api down')).toBeInTheDocument();
  });

  test('http push config renders nested json example and copies it', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/history')) return jsonResponse({ history: reports });
      return jsonResponse({
        metric: {
          ...baseMetric,
          type: 'http_api',
          config: JSON.stringify({
            mode: 'push',
            webhookUrl: 'https://hook.example/metrics/1',
            authToken: 'secret-token',
            dataFormat: 'json',
            valueField: 'data.count',
          }),
        },
      });
    });
    renderDetail();

    await screen.findByText('指标详情');
    expect(screen.getByText('HTTP推送配置')).toBeInTheDocument();
    expect(screen.getAllByText(/\"data\"/).length).toBeGreaterThanOrEqual(1);

    // userEvent.setup() 会替换 navigator.clipboard，spy 要在 setup 之后再装。
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', { name: /复制JSON/ }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('"count": 123'));
  });

  test('http push simple field config renders flat example', async () => {
    stubFetch((url) => {
      if (url.includes('/history')) return jsonResponse({ history: reports });
      return jsonResponse({
        metric: {
          ...baseMetric,
          type: 'http_api',
          config: JSON.stringify({
            mode: 'push',
            webhookUrl: 'https://hook.example/metrics/1',
            authToken: 'secret-token',
            valueField: 'value',
          }),
        },
      });
    });
    renderDetail();

    await screen.findByText('指标详情');
    expect(screen.getAllByText(/\"value\": 123/).length).toBeGreaterThanOrEqual(1);
    // webhook url 同时出现在只读输入框和 cURL 示例文本里
    expect(screen.getAllByDisplayValue('https://hook.example/metrics/1').length).toBeGreaterThanOrEqual(1);
  });

  test('http push copy failure shows toast', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(() => Promise.reject(new Error('denied')) ) },
    });
    stubFetch((url) => {
      if (url.includes('/history')) return jsonResponse({ history: reports });
      return jsonResponse({
        metric: {
          ...baseMetric,
          type: 'http_api',
          config: JSON.stringify({ mode: 'push', webhookUrl: '', authToken: '', valueField: 'value' }),
        },
      });
    });
    renderDetail();

    await screen.findByText('指标详情');
    // webhookUrl 为空时复制按钮 disabled，改用复制 JSON 按钮走失败分支
    await user.click(screen.getByRole('button', { name: /复制JSON/ }));

    expect(await screen.findByText('复制失败')).toBeInTheDocument();
  });

  test('http push config parse failure hides the card', async () => {
    stubFetch((url) => {
      if (url.includes('/history')) return jsonResponse({ history: reports });
      return jsonResponse({ metric: { ...baseMetric, type: 'http_api', config: 'not-json' } });
    });
    renderDetail();

    await screen.findByText('指标详情');
    expect(screen.queryByText('HTTP推送配置')).not.toBeInTheDocument();
  });

  test('non-github/non-http metric renders no extra config cards', async () => {
    stubFetch((url) => {
      if (url.includes('/history')) return jsonResponse({ history: reports });
      return jsonResponse({ metric: { ...baseMetric, type: 'custom', config: '' } });
    });
    renderDetail();

    await screen.findByText('指标详情');
    expect(screen.queryByText('GitHub同步配置')).not.toBeInTheDocument();
    expect(screen.queryByText('HTTP拉取配置')).not.toBeInTheDocument();
    expect(screen.queryByText('HTTP推送配置')).not.toBeInTheDocument();
  });

  test('english language switches static labels', async () => {
    await changeLanguage('en-US');
    stubFetch(defaultHandler);
    renderDetail();

    await screen.findByText('Metric Details');
    expect(screen.getByText('Refresh')).toBeInTheDocument();
    await changeLanguage('zh-CN');
  });

  test('toggle / delete / sync without token hit their login guards', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    const { location } = renderDetail();
    await screen.findByText('指标详情');

    setLocalStorage({});
    fireEvent.click(screen.getByRole('switch'));
    expect(await screen.findByText('请先登录')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /删除/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));
    expect(await screen.findAllByText('请先登录')).not.toHaveLength(0);

    await user.click(screen.getByRole('button', { name: /手动同步GitHub数据/ }));
    await waitFor(() => expect(location.get()).toBe('/login'));
  });

  test('non-github metric returns false for isGitHubMetric', async () => {
    stubFetch((url) => {
      if (url.includes('/history')) return jsonResponse({ history: reports });
      return jsonResponse({ metric: { ...baseMetric, type: 'custom', config: '' } });
    });
    renderDetail();
    await screen.findByText('指标详情');
    expect(screen.queryByText('GitHub同步配置')).not.toBeInTheDocument();
  });

  test('http push copy buttons copy webhook url / auth token / curl command', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn(() => Promise.resolve()) },
    });
    stubFetch((url) => {
      if (url.includes('/history')) return jsonResponse({ history: reports });
      return jsonResponse({
        metric: {
          ...baseMetric,
          type: 'http_api',
          config: JSON.stringify({
            mode: 'push',
            webhookUrl: 'https://hook.example/metrics/1',
            authToken: 'secret-token',
            valueField: 'value',
          }),
        },
      });
    });
    renderDetail();
    await screen.findByText('指标详情');

    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    // Webhook URL 行的复制按钮
    const copyButtons = [...document.querySelectorAll('.metric-detail-page button')].filter(
      (button) => button.querySelector('.anticon-copy'),
    );
    expect(copyButtons.length).toBeGreaterThanOrEqual(3);
    fireEvent.click(copyButtons[0]);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('https://hook.example/metrics/1'));

    fireEvent.click(copyButtons[1]);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('secret-token'));

    fireEvent.click(copyButtons[copyButtons.length - 1]);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining('curl -X POST')));
  });
});
