import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen } from '@testing-library/react';
import Dashboard from './Dashboard';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

// 首页「今天先做这几件事」的验收：
//   1. has_advice：按优先级排序的建议逐条渲染，每条可点击直达；
//   2. 点击一条建议跳到它的 path（不是无反应）；
//   3. all_clear：正面文案（「都配好了」），不是空表；
//   4. no_products：引导去接入产品；
//   5. 后端不返回 advice_today 时整卡不渲染，首页其余部分不受影响。

const baseStats = {
  stats: { my_products: 1, active_metrics: 1, team_members: 0, monthly_growth: 0, recent_activity: [] },
};

const baseStory = { code: 'quiet', params: { products: 1, updates: 0 }, lines: [], highlights: [] };

const overviewWith = (advice: unknown) => ({
  overview: {
    products: [
      {
        id: 1, name: '建议产品', description: '', github_repo: '',
        metric_count: 1, alert_count: 0, notification_count: 0, last_report_at: null,
      },
    ],
    metric_trends: [],
    today_events: { total: 0, increase: 0, decrease: 0, unread: 0 },
    notification_health: { total: 0, verified: 0, ok: 0, degraded: 0, broken: 0, unknown: 0 },
    today_story: baseStory,
    week_compare: null,
    momentum: { code: 'no_data', metrics: [], skipped: [] },
    advice_today: advice,
  },
});

const adviceItem = (over: Record<string, unknown> = {}) => ({
  code: 'broken_channel',
  title_code: 'broken_channel',
  params: {},
  path: '/products/1/notifications',
  priority: 1,
  product_id: 1,
  product_name: '建议产品',
  ...over,
});

const routeFetch = (overview: unknown) =>
  vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/dashboard/stats')) return jsonResponse(baseStats);
    if (url.includes('/workbench/overview')) return jsonResponse(overview);
    if (url.includes('/health-check')) return jsonResponse({ report: { issues: [], score: 100 } });
    if (url.includes('/api/products')) return jsonResponse({ products: [] });
    if (url.includes('/onboarding/checklist')) return jsonResponse({ checklist: { steps: [], all_done: true } });
    if (url.includes('/advice/today')) return jsonResponse({ advice: { code: 'all_clear', advices: [], total: 0, more: 0 } });
    return jsonResponse({});
  });

const renderDashboard = () =>
  renderPage(<Dashboard />, {
    entry: '/dashboard',
    path: '/dashboard',
    extraRoutes: [
      { path: '/products', element: <div>products-page</div> },
      { path: '/products/create', element: <div>products-create</div> },
      { path: '/products/:id/metrics/:metricId', element: <div>metric-detail-page</div> },
      { path: '/products/:id/notifications', element: <div>notifications-page</div> },
    ],
  });

describe('Dashboard 今日建议', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt-token' });
  });

  test('按优先级逐条渲染建议，且每条都带可点击路径', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(
        overviewWith({
          code: 'has_advice',
          total: 2,
          more: 0,
          advices: [
            adviceItem(),
            adviceItem({
              code: 'no_alerts',
              title_code: 'no_alerts',
              priority: 2,
              params: { metric_name: '成单量' },
              path: '/products/1/metrics/9',
              metric_id: 9,
              metric_name: '成单量',
            }),
          ],
        }),
      ),
    );
    renderDashboard();

    expect(await screen.findByText('今天先做这几件事')).toBeTruthy();
    // 同类问题的两条建议必须能靠产品名区分，否则「修渠道」会出现两条一模一样的。
    expect(await screen.findByText(/「建议产品」的通知渠道最近发送失败/)).toBeTruthy();
    expect(screen.getByText(/「成单量」没有任何启用的提醒/)).toBeTruthy();
  });

  test('点击一条建议跳到它的修复入口', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(
        overviewWith({
          code: 'has_advice',
          total: 1,
          more: 0,
          advices: [adviceItem({ path: '/products/1/metrics/9', code: 'stale_metric', title_code: 'stale_metric', params: { metric_name: '成单量' } })],
        }),
      ),
    );
    renderDashboard();

    const row = await screen.findByRole('button', { name: /「成单量」最近 7 天没有新数据/ });
    row.click();

    expect(await screen.findByText('metric-detail-page')).toBeTruthy();
  });

  test('all_clear 是正面结论，不是空表', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(
        overviewWith({
          code: 'all_clear',
          total: 0,
          more: 0,
          advices: [{ code: 'all_clear', title_code: 'all_clear', params: { products: 1 }, path: '', priority: 99 }],
        }),
      ),
    );
    renderDashboard();

    expect(await screen.findByText(/检查了 1 个产品/)).toBeTruthy();
    expect(screen.getByText(/今天该配的都配好了/)).toBeTruthy();
  });

  test('no_products 给出去接入产品的引导', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(overviewWith({ code: 'no_products', total: 0, more: 0, advices: [] })),
    );
    renderDashboard();

    expect(await screen.findByText(/还没有产品/)).toBeTruthy();
    expect(await screen.findByText('去接入产品')).toBeTruthy();
  });

  test('后端不返回 advice_today 时整卡不渲染', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith(null)));
    renderDashboard();

    expect(await screen.findByText('今日战报')).toBeTruthy();
    expect(screen.queryByText('今天先做这几件事')).toBeNull();
  });
});
