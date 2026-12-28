import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Dashboard from './Dashboard';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

// 首页空态的第一条路必须是「90 秒上手」：一个名字 + 一个数字就当场响一次。
// 场景向导（需要仓库/包名等更多信息）降为次入口，仍然可达。

const baseStats = {
  stats: { my_products: 0, active_metrics: 0, team_members: 0, monthly_growth: 0, recent_activity: [] },
};

const overview = {
  overview: {
    products: [],
    metric_trends: [],
    today_events: { total: 0, increase: 0, decrease: 0, unread: 0 },
    notification_health: { total: 0, verified: 0, ok: 0, degraded: 0, broken: 0, unknown: 0 },
  },
};

const routeFetch = () =>
  vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/dashboard/stats')) return jsonResponse(baseStats);
    if (url.includes('/workbench/overview')) return jsonResponse(overview);
    if (url.includes('/health-check')) return jsonResponse({ report: { issues: [], score: 100 } });
    if (url.includes('/onboarding/checklist')) {
      return jsonResponse({ checklist: { steps: [], total: 5, done_count: 0, all_done: false } });
    }
    if (url.includes('/api/products')) return jsonResponse({ products: [] });
    return jsonResponse({});
  });

describe('Dashboard 90 秒上手入口', () => {
  beforeEach(() => {
    changeLanguage();
    vi.unstubAllGlobals();
    setLocalStorage({ token: 't', language: 'zh-CN' });
  });

  test('empty metric trends offer the 90-second path, wired to /quickstart', async () => {
    vi.stubGlobal('fetch', routeFetch());
    renderPage(<Dashboard />, {
      entry: '/dashboard',
      path: '/dashboard',
      extraRoutes: [
        { path: '/quickstart', element: <div>quickstart-page</div> },
        { path: '/scenarios', element: <div>scenarios-page</div> },
      ],
    });

    const cta = await screen.findByRole('button', { name: /90 秒接进来/ });
    expect(screen.getByRole('button', { name: /一键接入第一个指标/ })).toBeInTheDocument();
    await userEvent.click(cta);
    expect(await screen.findByText('quickstart-page')).toBeInTheDocument();
  });
});
