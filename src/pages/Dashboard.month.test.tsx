import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen } from '@testing-library/react';
import Dashboard from './Dashboard';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

// 首页「本月 vs 上月」卡（T3）的验收：
//   1. 有 month_trend 且有结论时渲染「本月 X vs 上月同期 Y（+Z%）」；
//   2. 无基准的指标显示本月数字但不显示百分比（绝不写 0%）；
//   3. 全无基准（code=no_data）时整卡不渲染；
//   4. 页面无 console.error。

const baseStats = {
  stats: { my_products: 1, active_metrics: 2, team_members: 0, monthly_growth: 0, recent_activity: [] },
};

const product = {
  id: 1, name: '月趋势产品', description: '', github_repo: '',
  metric_count: 2, alert_count: 0, notification_count: 0, last_report_at: null,
};

const baseOverview = (monthTrend: unknown) => ({
  overview: {
    products: [product],
    metric_trends: [],
    today_events: { total: 0, increase: 0, decrease: 0, unread: 0 },
    notification_health: { total: 0, verified: 0, ok: 0, degraded: 0, broken: 0, unknown: 0 },
    today_story: { code: 'quiet', params: { products: 1, updates: 0 }, lines: [], highlights: [] },
    week_compare: null,
    momentum: null,
    advice_today: null,
    month_trend: monthTrend,
  },
});

const routeFetch = (overview: unknown) =>
  vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/dashboard/stats')) return jsonResponse(baseStats);
    if (url.includes('/workbench/overview')) return jsonResponse(overview);
    if (url.includes('/health-check')) return jsonResponse({ report: { issues: [], score: 100 } });
    if (url.includes('/onboarding/checklist')) return jsonResponse({ checklist: { steps: [], all_done: true } });
    if (url.includes('/api/products')) return jsonResponse({ products: [] });
    return jsonResponse({});
  });

const renderDashboard = () =>
  renderPage(<Dashboard />, {
    entry: '/dashboard',
    path: '/dashboard',
    extraRoutes: [{ path: '/products', element: <div>products-page</div> }],
  });

const metric = (over: Record<string, unknown> = {}) => ({
  code: 'up',
  metric_id: 1,
  metric_name: '成单量',
  unit: '单',
  product_id: 1,
  product_name: '月趋势产品',
  current: 1200,
  last_month: 1000,
  change: 200,
  percent: 20,
  direction: 'up',
  ...over,
});

describe('Dashboard 本月 vs 上月', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt-token' });
  });

  test('有基准时渲染「本月 X vs 上月同期 Y」与整卡结论', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(
        baseOverview({
          code: 'has_data',
          compared_count: 1,
          metrics: [metric()],
          generated_at: '2026-12-28T10:00:00+08:00',
        }),
      ),
    );
    renderDashboard();

    expect(await screen.findByText('本月 vs 上月')).toBeTruthy();
    expect(screen.getByText('这个月有 1 个指标比上月同期更高')).toBeTruthy();
    expect(screen.getByText('上月同期 1,000单')).toBeTruthy();
    expect(screen.getByText('+20.0%')).toBeTruthy();
  });

  test('无基准的指标显示本月数字，但不显示百分比', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(
        baseOverview({
          code: 'has_data',
          compared_count: 1,
          metrics: [
            metric(),
            metric({ code: 'no_baseline', metric_id: 2, metric_name: '月活用户', current: 500, last_month: 0, change: 0, percent: null, direction: 'no_baseline' }),
          ],
        }),
      ),
    );
    renderDashboard();

    expect(await screen.findByText('月活用户')).toBeTruthy();
    expect(screen.getByText('上月同期还没有数据')).toBeTruthy();
    // 无基准行不能出现任何百分比（尤其不能是 0%）。只在月趋势卡的列表里断言，
    // 避免把首页统计卡里的 monthly_growth「0.0%」误算进来。
    const rows = document.querySelectorAll('.week-compare-row');
    expect(rows.length).toBe(2);
    const monthRowText = Array.from(rows)
      .map((r) => r.textContent || '')
      .find((txt) => txt.includes('月活用户')) || '';
    expect(monthRowText).not.toMatch(/\d+\.?\d*%/);
  });

  test('全部无基准（code=no_data）时整卡不渲染', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(
        baseOverview({
          code: 'no_data',
          compared_count: 0,
          metrics: [metric({ code: 'no_baseline', direction: 'no_baseline', percent: null })],
        }),
      ),
    );
    renderDashboard();

    expect(await screen.findByText('今日战报')).toBeTruthy();
    expect(screen.queryByText('本月 vs 上月')).toBeNull();
  });

  test('后端没有 month_trend 字段时首页照常渲染', async () => {
    vi.stubGlobal('fetch', routeFetch(baseOverview(null)));
    renderDashboard();

    expect(await screen.findByText('今日战报')).toBeTruthy();
    expect(screen.queryByText('本月 vs 上月')).toBeNull();
  });
});
