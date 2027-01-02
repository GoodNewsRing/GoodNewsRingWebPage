import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Dashboard from './Dashboard';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

// 首页今日战报的验收：一句话要读得通、空态要给出下一步、老后端不返回时不白屏。

const baseStats = {
  stats: { my_products: 1, active_metrics: 1, team_members: 0, monthly_growth: 0, recent_activity: [] },
};

const overviewWith = (todayStory: unknown, extra: Record<string, unknown> = {}) => ({
  overview: {
    products: [
      {
        id: 1, name: '战报产品', description: '', github_repo: '',
        metric_count: 1, alert_count: 0, notification_count: 0, last_report_at: null,
      },
    ],
    metric_trends: [],
    today_events: { total: 0, increase: 0, decrease: 0, unread: 0 },
    notification_health: { total: 0, verified: 0, ok: 0, degraded: 0, broken: 0, unknown: 0 },
    today_story: todayStory,
    ...extra,
  },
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

describe('Dashboard 今日战报', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt-token' });
  });

  test('highlights 渲染成一句话，并点名创纪录', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'highlights',
      params: { products: 1, active_products: 1, updates: 1, highlights: 1 },
      lines: [
        {
          code: 'event',
          product_id: 1,
          product_name: '战报产品',
          at: '2026-12-25T10:00:00+08:00',
          params: { metric: '成单量', event: 'metric_increase', old: 1500, new: 1600, change: 100, notified: true },
        },
      ],
      highlights: [
        {
          code: 'new_record', product_id: 1, product_name: '战报产品',
          metric_id: 1, metric_name: '成单量', unit: '单', from: 1500, to: 1600, milestone: 1600,
        },
      ],
    })));

    renderDashboard();

    expect(await screen.findByText('今日战报')).toBeInTheDocument();
    const sentence = await screen.findByText(/今天有 1 个值得庆祝的时刻/);
    expect(sentence.textContent).toContain('成单量');
    expect(sentence.textContent).toContain('1,600');
    expect(screen.getByText(/成单量.*升到/)).toBeInTheDocument();
    expect(screen.getByText('已通知')).toBeInTheDocument();
  });

  test('达成目标的高光带达成日，与动量卡/建议层说同一件事', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'highlights',
      params: { products: 1, active_products: 1, updates: 1, highlights: 1 },
      lines: [],
      highlights: [
        {
          code: 'target_reached', product_id: 1, product_name: '战报产品',
          metric_id: 1, metric_name: '成单量', unit: '单', from: 1900, to: 2100, milestone: 2000,
          at: '2026-12-25T10:00:00+08:00',
        },
      ],
    })));

    renderDashboard();

    const row = await screen.findByText(/「成单量」达到 2,100单/);
    // 达成日来自后端 at（首条越过目标的上报时刻），不是前端当天日期。
    expect(row.textContent).toContain('2026');
    expect(row.textContent).toContain('首次完成目标 2,000');
  });

  test('没有产品时给出引导，且不报错', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'no_products', params: {}, lines: [], highlights: [],
    })));

    renderDashboard();

    expect(await screen.findByText('今日战报')).toBeInTheDocument();
    expect(screen.getByText('还没有产品。先接入一个，明天的战报就有内容了。')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByText('去接入产品'));
  });

  test('安静的一天仍然是一句话，并给出看趋势入口', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({
      code: 'quiet', params: { products: 2, active_products: 0, updates: 0, highlights: 0 }, lines: [], highlights: [],
    })));

    renderDashboard();

    expect(await screen.findByText(/2 个产品都在安静运行/)).toBeInTheDocument();
    expect(screen.getByText('看看趋势')).toBeInTheDocument();
  });

  test('老后端不返回 today_story 时不渲染战报卡，也不白屏', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith(null)));

    renderDashboard();

    // 页面主体仍在
    expect(await screen.findByText('我的产品')).toBeInTheDocument();
    expect(screen.queryByText('今日战报')).not.toBeInTheDocument();
  });
});
