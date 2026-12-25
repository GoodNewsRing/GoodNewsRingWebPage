import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen } from '@testing-library/react';
import Dashboard from './Dashboard';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

// 首页「与上周同日对比」的验收：
//   1. 有基准时显示 上周值 → 当前值 与真实百分比；
//   2. 没有上周基准时显示「无对照」，绝不出现 0%；
//   3. 基准为 0 时只显示绝对差值；
//   4. 后端不返回 week_compare 时整卡不渲染，且不影响战报卡。

const baseStats = {
  stats: { my_products: 1, active_metrics: 1, team_members: 0, monthly_growth: 0, recent_activity: [] },
};

const baseStory = {
  code: 'quiet',
  params: { products: 1, updates: 0 },
  lines: [],
  highlights: [],
};

const overviewWith = (weekCompare: unknown) => ({
  overview: {
    products: [
      {
        id: 1, name: '对比产品', description: '', github_repo: '',
        metric_count: 1, alert_count: 0, notification_count: 0, last_report_at: null,
      },
    ],
    metric_trends: [],
    today_events: { total: 0, increase: 0, decrease: 0, unread: 0 },
    notification_health: { total: 0, verified: 0, ok: 0, degraded: 0, broken: 0, unknown: 0 },
    today_story: baseStory,
    week_compare: weekCompare,
  },
});

const metric = (over: Record<string, unknown> = {}) => ({
  code: 'compared',
  metric_id: 1,
  metric_name: '成单量',
  unit: '单',
  product_id: 1,
  product_name: '对比产品',
  current: 150,
  last_week: 100,
  change: 50,
  percent: 50,
  ...over,
});

const routeFetch = (overview: unknown) =>
  vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/dashboard/stats')) return jsonResponse(baseStats);
    if (url.includes('/workbench/overview')) return jsonResponse(overview);
    if (url.includes('/health-check')) return jsonResponse({ report: { issues: [], score: 100 } });
    if (url.includes('/api/products')) return jsonResponse({ products: [] });
    return jsonResponse({});
  });

const renderDashboard = () =>
  renderPage(<Dashboard />, {
    entry: '/dashboard',
    path: '/dashboard',
    extraRoutes: [
      { path: '/products', element: <div>products-page</div> },
      { path: '/products/create', element: <div>products-create</div> },
    ],
  });

describe('Dashboard 与上周同日对比', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt-token' });
  });

  test('有基准：显示上周值、当前值与百分比', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'has_data', compared_count: 1, metrics: [metric()],
    })));

    renderDashboard();

    expect(await screen.findByText('与上周同日对比')).toBeInTheDocument();
    expect(await screen.findByText(/1 个指标比上周同日有变化/)).toBeInTheDocument();
    expect(await screen.findByText('成单量')).toBeInTheDocument();
    // 上周 100 → 今天 150，+50%
    expect(await screen.findByText('+50%')).toBeInTheDocument();
    expect(await screen.findByText('100单')).toBeInTheDocument();
    expect(await screen.findByText('150单')).toBeInTheDocument();
  });

  test('没有上周基准：显示「无对照」，页面上不出现 0%', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'no_data',
      compared_count: 0,
      metrics: [metric({ code: 'no_baseline', current: 42, last_week: undefined, change: undefined, percent: undefined, metric_name: '注册量', unit: '人' })],
    })));

    renderDashboard();

    expect(await screen.findByText('与上周同日对比')).toBeInTheDocument();
    expect(await screen.findByText(/上周同日还没有可比的数据/)).toBeInTheDocument();
    expect(await screen.findByText('无对照')).toBeInTheDocument();
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText('+0%')).toBeNull();
  });

  test('基准为 0：只显示绝对差值，不显示百分比', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'has_data',
      compared_count: 1,
      metrics: [metric({ last_week: 0, current: 30, change: 30, percent: undefined })],
    })));

    renderDashboard();

    expect(await screen.findByText(/1 个指标比上周同日有变化/)).toBeInTheDocument();
    expect(await screen.findByText('+30单')).toBeInTheDocument();
    expect(screen.queryByText('+0%')).toBeNull();
  });

  test('后端不返回 week_compare：整卡不渲染，战报卡照常', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith(undefined)));

    renderDashboard();

    expect(await screen.findByText('今日战报')).toBeInTheDocument();
    expect(screen.queryByText('与上周同日对比')).toBeNull();
  });

  test('百分比小到看不见：显示「基本持平」而不是 0%', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'has_data',
      compared_count: 1,
      metrics: [metric({ last_week: 99.44, current: 99.45, change: 0.01, percent: 0.01, metric_name: '成功率', unit: '%' })],
    })));

    renderDashboard();

    expect(await screen.findByText(/1 个指标比上周同日有变化/)).toBeInTheDocument();
    expect(await screen.findByText('基本持平')).toBeInTheDocument();
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText('+0%')).toBeNull();
    expect(screen.queryByText('-0%')).toBeNull();
  });
});
