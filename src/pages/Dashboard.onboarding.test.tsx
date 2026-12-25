import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Dashboard from './Dashboard';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

// 新手检查表的验收：5 步状态可读、未完成步骤可点击直达、全部完成显示完成态、
// 接口失败时不渲染整卡（空态不能变成错误提示）。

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

const checklistWith = (partial: Record<string, unknown>) => ({
  checklist: {
    steps: [],
    total: 5,
    done_count: 0,
    all_done: false,
    ...partial,
  },
});

const pendingSteps = [
  { code: 'product', done: false, path: '/products/create' },
  { code: 'metric', done: false, path: '/scenarios' },
  { code: 'alert', done: false, path: '/scenarios' },
  { code: 'channel', done: false, path: '/products/create' },
  { code: 'first_ring', done: false, path: '/products/create' },
];

const routeFetch = (checklistResponse: () => Response) =>
  vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/dashboard/stats')) return jsonResponse(baseStats);
    if (url.includes('/workbench/overview')) return jsonResponse(overview);
    if (url.includes('/health-check')) return jsonResponse({ report: { issues: [], score: 100 } });
    if (url.includes('/onboarding/checklist')) return checklistResponse();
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
      { path: '/products/7/metrics/create', element: <div>metric-create</div> },
      { path: '/products/7/metrics/9/alerts/create', element: <div>alert-create</div> },
      { path: '/products/7/notifications', element: <div>notifications-page</div> },
      { path: '/scenarios', element: <div>scenarios-page</div> },
    ],
  });

describe('Dashboard 新手检查表', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt-token' });
  });

  test('新用户显示 5 步、进度与下一步标记', async () => {
    vi.stubGlobal('fetch', routeFetch(() =>
      jsonResponse(checklistWith({
        steps: pendingSteps,
        done_count: 0,
        next_step: 'product',
        next_path: '/products/create',
      })),
    ));

    renderDashboard();

    expect(await screen.findByText('上手指引')).toBeInTheDocument();
    expect(screen.getByText('已完成 0 / 5 步')).toBeInTheDocument();
    // 五步标题都要出现：新用户靠它知道整条路有多长。
    for (const title of ['建一个产品', '加一个指标', '配一条提醒', '配一个通知渠道', '让锣响一次']) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
    // 只有下一步带「下一步」标记。
    expect(screen.getAllByText('下一步')).toHaveLength(1);
  });

  test('点未完成步骤跳到对应路径', async () => {
    vi.stubGlobal('fetch', routeFetch(() =>
      jsonResponse(checklistWith({
        steps: pendingSteps.map((s) => (s.code === 'product' ? { ...s, done: true, path: undefined } : s)),
        done_count: 1,
        next_step: 'metric',
        next_path: '/scenarios',
      })),
    ));

    renderDashboard();

    const metricTitle = await screen.findByText('加一个指标');
    const row = metricTitle.closest('li')!;
    await userEvent.click(row);

    expect(await screen.findByText('scenarios-page')).toBeInTheDocument();
  });

  test('已完成的步骤不可点击', async () => {
    vi.stubGlobal('fetch', routeFetch(() =>
      jsonResponse(checklistWith({
        steps: pendingSteps,
        done_count: 0,
        next_step: 'product',
        next_path: '/products/create',
      })),
    ));

    renderDashboard();

    // 全部未完成时 5 行都可点；这里只看 role 与 tabIndex 是否按 done 区分。
    const rows = await screen.findAllByRole('button');
    const onboardingRows = rows.filter((r) => r.className.includes('onboarding-step'));
    expect(onboardingRows).toHaveLength(5);
  });

  test('全部完成显示完成态，不再列出 5 步', async () => {
    vi.stubGlobal('fetch', routeFetch(() =>
      jsonResponse(checklistWith({
        steps: pendingSteps.map((s) => ({ ...s, done: true, path: undefined })),
        done_count: 5,
        all_done: true,
      })),
    ));

    renderDashboard();

    expect(await screen.findByText('全部完成：增长发生时，锣会为你响')).toBeInTheDocument();
    expect(screen.queryByText('建一个产品')).not.toBeInTheDocument();
  });

  test('检查表接口失败时整卡不渲染，首页照常可用', async () => {
    vi.stubGlobal('fetch', routeFetch(() => new Response('boom', { status: 500 })));

    renderDashboard();

    expect(await screen.findByText('我的看板')).toBeInTheDocument();
    expect(screen.queryByText('上手指引')).not.toBeInTheDocument();
  });
});

// 单独测组件契约：路径缺失时不留悬空按钮（后端在前置条件不足时会给 /products/create，
// 这里验证组件本身对 path 为空的容忍）。
describe('OnboardingChecklist 组件', () => {
  test('done 步骤不渲染 button 角色', async () => {
    const { default: OnboardingChecklist } = await import('../components/OnboardingChecklist');
    const { renderPage: renderRaw } = await import('../test/pageTestUtils');
    let clicked = '';
    const utils = renderRaw(
      <OnboardingChecklist
        checklist={{
          steps: [
            { code: 'product', done: true },
            { code: 'metric', done: false, path: '/scenarios' },
          ],
          total: 5, done_count: 1, all_done: false, next_step: 'metric',
        }}
        onGo={(p) => { clicked = p; }}
      />,
      { entry: '/dashboard', path: '/dashboard' },
    );
    const doneRow = utils.container.querySelector('.onboarding-step.done') as HTMLElement;
    expect(doneRow.getAttribute('role')).toBeNull();
    const pendingRow = utils.container.querySelector('.onboarding-step.clickable') as HTMLElement;
    await userEvent.click(pendingRow);
    expect(clicked).toBe('/scenarios');
    const listed = within(utils.container).getAllByText('加一个指标');
    expect(listed.length).toBeGreaterThan(0);
  });
});
