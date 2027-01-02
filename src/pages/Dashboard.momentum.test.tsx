import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen } from '@testing-library/react';
import Dashboard from './Dashboard';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

// 首页「动量预测」的验收：
//   1. 加速的指标显示「加速」与「照此 N 天后达目标」；
//   2. 失速的指标显示「失速」，不把下降速度藏起来；
//   3. eta_days 为 null（速度为 0）时不出现「预计 N 天」，只给「还差多少」；
//   4. 样本不足的指标只进提示，不出现在主列表；
//   5. 后端不返回 momentum 时整卡不渲染，首页其余部分不受影响。

const baseStats = {
  stats: { my_products: 1, active_metrics: 1, team_members: 0, monthly_growth: 0, recent_activity: [] },
};

const baseStory = { code: 'quiet', params: { products: 1, updates: 0 }, lines: [], highlights: [] };

const overviewWith = (momentum: unknown) => ({
  overview: {
    products: [
      {
        id: 1, name: '动量产品', description: '', github_repo: '',
        metric_count: 1, alert_count: 0, notification_count: 0, last_report_at: null,
      },
    ],
    metric_trends: [],
    today_events: { total: 0, increase: 0, decrease: 0, unread: 0 },
    notification_health: { total: 0, verified: 0, ok: 0, degraded: 0, broken: 0, unknown: 0 },
    today_story: baseStory,
    week_compare: null,
    momentum,
  },
});

const metric = (over: Record<string, unknown> = {}) => ({
  code: 'accelerating',
  metric_id: 1,
  metric_name: '成单量',
  unit: '单',
  product_id: 1,
  product_name: '动量产品',
  current: 230,
  sample_days: 14,
  speed: 30,
  prev_speed: 10,
  speed_change: 2,
  target_value: 500,
  remaining: 270,
  eta_days: 9,
  on_track: null,
  next_milestone: 300,
  milestone_eta_days: 3,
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

describe('Dashboard 动量预测', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt-token' });
  });

  test('加速：显示加速标签、日均速度与达目标天数', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({ code: 'has_data', metrics: [metric()] })));
    renderDashboard();

    expect(await screen.findByText('动量预测')).toBeTruthy();
    expect(await screen.findByText('加速')).toBeTruthy();
    expect(screen.getByText('有 1 个指标正在加速')).toBeTruthy();
    // 日均 +30单
    expect(screen.getByText('日均 +30单')).toBeTruthy();
    // 照此 9 天后达目标
    expect(screen.getByText(/照此 9 天后达目标/)).toBeTruthy();
  });

  test('失速：显示失速标签，速度为负时照样显示', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'has_data',
      metrics: [metric({ code: 'decelerating', speed: -5, prev_speed: 20, eta_days: null, target_value: 0 })],
    })));
    renderDashboard();

    expect(await screen.findByText('失速')).toBeTruthy();
    expect(screen.getByText('有 1 个指标正在失速')).toBeTruthy();
    expect(screen.getByText('日均 -5单')).toBeTruthy();
    // 速度为负：不得出现「照此 N 天后达目标」这种自撰预测
    expect(screen.queryByText(/照此 .* 天后达目标/)).toBeNull();
  });

  test('速度为 0：不预测天数，只给「还差多少（最近没在涨）」', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'has_data',
      metrics: [metric({ code: 'flat', speed: 0, eta_days: null, target_value: 5000, remaining: 4600 })],
    })));
    renderDashboard();

    expect(await screen.findByText('最近没在涨')).toBeTruthy();
    expect(screen.queryByText(/照此 .* 天后达目标/)).toBeNull();
    expect(screen.getByText(/还差 4,600单（最近没在涨）/)).toBeTruthy();
  });

  test('目标已达成：显示「已达成目标」与达成日，不再显示「还差」或「几天后达目标」', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'has_data',
      metrics: [metric({
        code: 'steady', eta_days: null, remaining: null, on_track: null,
        target_value: 200, current: 260,
        target_reached: true,
        target_reached_at: '2026-12-20T09:00:00+08:00',
        target_reached_value: 210,
      })],
    })));
    renderDashboard();

    expect(await screen.findByText('成单量')).toBeTruthy();
    expect(screen.getByText(/已达成目标 200单/)).toBeTruthy();
    expect(screen.getByText(/2026/)).toBeTruthy();
    // 达成后：两种「还没到」的说法都不许出现。
    expect(screen.queryByText(/照此 .* 天后达目标/)).toBeNull();
    expect(screen.queryByText(/还差 /)).toBeNull();
  });

  test('样本不足的指标只进提示，不进主列表', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'has_data',
      metrics: [metric()],
      skipped: [{ code: 'no_data', metric_id: 2, metric_name: '下载量', product_id: 1, product_name: '动量产品', current: 50, sample_days: 3 }],
    })));
    renderDashboard();

    expect(await screen.findByText('成单量')).toBeTruthy();
    expect(screen.queryByText('下载量')).toBeNull();
    expect(screen.getByText('另有 1 个指标数据太少，暂时无法判断动量')).toBeTruthy();
  });

  test('后端不返回 momentum：整卡不渲染，首页其余部分正常', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith(null)));
    renderDashboard();

    expect(await screen.findByText('今日战报')).toBeTruthy();
    expect(screen.queryByText('动量预测')).toBeNull();
  });
});
