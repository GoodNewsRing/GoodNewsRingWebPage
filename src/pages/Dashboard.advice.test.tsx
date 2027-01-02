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
    if (url.includes('/onboarding/checklist')) return jsonResponse({ checklist: { steps: [], all_done: true } });
    if (url.includes('/advice/today')) return jsonResponse({ advice: { code: 'all_clear', advices: [], total: 0, more: 0 } });
    // 注意顺序：摘要预览路径也含 /api/products，必须在产品列表之前匹配。
    if (url.includes('/digest/preview')) {
      return jsonResponse({
        digest: {
          product_id: 1, product_name: '建议产品',
          title: '📊 建议产品 昨日摘要',
          content: '成单量 +2（从 10 到 12）\n昨日触发 1 次事件',
          grown_metrics: 1, dropped_metrics: 0, triggered_events: 1, suppressed_events: 0,
          broken_channels: 0, milestones_crossed: 0,
        },
      });
    }
    if (url.includes('/api/products')) return jsonResponse({ products: [] });
    return jsonResponse({});
  });

/**
 * 带「一键开启日报」的假后端：enable 返回 enabled=2、digest_time=09:00，
 * 其余接口照旧。用于验证行内动作的请求体、成功文案与刷新。
 */
const routeFetchWithDigestEnable = (overview: unknown, onEnable?: (url: string, init?: RequestInit) => void) =>
  vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/digest/enable')) {
      onEnable?.(url, init);
      return jsonResponse({ digest: { product_id: 1, enabled: 2, already_on: 0, digest_time: '09:00' } });
    }
    return routeFetch(overview)(input);
  });

/**
 * 带 stale 段的摘要预览：昨天没有新数据的指标要在预览里单独列出并可点击去修，
 * 否则用户只看到正文里没有它的变化行，会读成「昨天什么都没发生」。
 */
const routeFetchWithStalePreview = (overview: unknown) =>
  vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/digest/preview')) {
      return jsonResponse({
        digest: {
          product_id: 1, product_name: '建议产品',
          title: '📊 建议产品 昨日摘要',
          content: '成单量 +2（从 10 到 12）\n\n昨天没有新数据的指标（2 个）：\n· ...',
          grown_metrics: 1, dropped_metrics: 0, triggered_events: 1, suppressed_events: 0,
          broken_channels: 0, milestones_crossed: 0, stale_metrics: 2,
          stale: [
            {
              metric_id: 7, name: '外部订单数', reason: 'pull_failing', unit: '单',
              age_hours: 30, fix_path: '/products/1/metrics/7/edit',
              note: '「外部订单数」的数据源一直没送来新数据（自动拉取或推送失败），数字停在 1 天前',
            },
            {
              metric_id: 8, name: '今日调用量', reason: 'silent_gap', unit: '次',
              age_hours: 26, fix_path: '/products/1/metrics/8',
              note: '「今日调用量」昨天没有新数据（最后一条在 1 天前之前）',
            },
          ],
        },
      });
    }
    return routeFetch(overview)(input);
  });

const renderDashboard = () =>
  renderPage(<Dashboard />, {
    entry: '/dashboard',
    path: '/dashboard',
    extraRoutes: [
      { path: '/products', element: <div>products-page</div> },
      { path: '/products/create', element: <div>products-create</div> },
      { path: '/products/:id/metrics/:metricId', element: <div>metric-detail-page</div> },
      { path: '/products/:id/metrics/:metricId/edit', element: <div>metric-edit-page</div> },
      { path: '/products/:id/metrics/:metricId/alerts/:alertId/edit', element: <div>alert-edit-page</div> },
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
          advices: [adviceItem({ path: '/products/1/metrics/9', code: 'stale_metric', title_code: 'stale_metric', params: { metric_name: '成单量', age_hours: 50 } })],
        }),
      ),
    );
    renderDashboard();

    // 「多久前」由后端 age_hours 与前端模板渲染；不能再用旧的「最近 7 天」口径。
    const row = await screen.findByRole('button', { name: /「成单量」2 天前没有新数据/ });
    row.click();

    expect(await screen.findByText('metric-detail-page')).toBeTruthy();
  });

  test('拉取断流建议渲染「连续 N 次失败」并直达指标编辑页', async () => {
    // 这条建议来自拉取告警表（站内信已发），不是体检的 stale_metric：
    // 首页必须说同一个事实，否则「消息里有、首页没有」。
    vi.stubGlobal(
      'fetch',
      routeFetch(
        overviewWith({
          code: 'has_advice',
          total: 2,
          more: 0,
          advices: [
            adviceItem({
              code: 'pull_failure',
              title_code: 'pull_failure',
              priority: 1,
              params: { metric_name: '外部订单数', product_name: '建议产品', consecutive_failures: 3, age_hours: 2 },
              path: '/products/1/metrics/9/edit',
              metric_id: 9,
              metric_name: '外部订单数',
            }),
            adviceItem({
              code: 'pull_failure_repo',
              title_code: 'pull_failure_repo',
              priority: 1,
              params: { product_name: '建议产品', repo: 'GoodNewsRing/Demo', consecutive_failures: 4 },
              path: '/products/1/edit',
            }),
          ],
        }),
      ),
    );
    renderDashboard();

    // 次数与时间点必须分开：以前模板把两段相邻塞进一句，真机读成
    // 「已经连续 25 次拉取失败2 小时前」。现在时间只做括号后缀。
    const pullFailing = await screen.findByText(/「外部订单数」已经连续 3 次拉取失败/);
    expect(pullFailing.textContent).toMatch(/（最后一条数据在2\s?小时前）/);
    expect(pullFailing.textContent).not.toMatch(/失败（\s?2\s?小时前）/);
    expect(pullFailing.textContent).not.toMatch(/失败2\s?小时前/);
    // 没有 age_hours 时不留下一个空括号。
    const repoFailing = screen.getByText(/「建议产品」的 GoodNewsRing\/Demo 已经连续 4 次同步失败/);
    expect(repoFailing.textContent).not.toContain('（');
    expect(repoFailing.textContent).toMatch(/不会再更新——多半是仓库改名/);

    // 指标级建议点击后直奔指标编辑页（修地址与鉴权）。
    const row = screen.getByRole('button', { name: /「外部订单数」已经连续 3 次拉取失败/ });
    row.click();
    expect(await screen.findByText('metric-edit-page')).toBeTruthy();
  });

  test('目标达成的建议渲染成完成态，不再说「还差」', async () => {
    // 后端达成后只下发 target_reached：前端若还按 target_near 的模板拼，
    // 就会把已做到的事说成「还差 X」——这条锁住完成态文案。
    vi.stubGlobal(
      'fetch',
      routeFetch(
        overviewWith({
          code: 'has_advice',
          total: 1,
          more: 0,
          advices: [
            adviceItem({
              code: 'target_reached',
              title_code: 'target_reached',
              priority: 5,
              params: {
                metric_name: '成单量', product_name: '建议产品', unit: '单',
                target: 100, reached_at: '2026-12-20T09:00:00+08:00', reached_value: 105,
              },
              path: '/products/1/metrics/9',
              metric_id: 9,
              metric_name: '成单量',
            }),
          ],
        }),
      ),
    );
    renderDashboard();

    const row = await screen.findByText(/「成单量」已于 .* 达成目标 100单/);
    expect(row.textContent).not.toContain('还差');
    expect(row.textContent).toMatch(/可以定下一个目标了/);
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

// 日报一键开启（T1）：建议卡里的 digest_off 行点击**不跳转**，而是直接调开启接口，
// 成功后那一行原地变成「已开启 —— 每天 09:00 发给 N 个渠道」。
describe('Dashboard 日报一键开启', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt-token' });
  });

  const digestOffAdvice = (over: Record<string, unknown> = {}) => ({
    code: 'digest_off',
    title_code: 'digest_off',
    params: { product_name: '建议产品', channels: 2, digest_time: '09:00' },
    path: '/products/1/notifications',
    priority: 3,
    product_id: 1,
    product_name: '建议产品',
    action: 'enable_digest',
    ...over,
  });

  test('点击 digest_off 行调用开启接口，行内刷新为「每天 09:00 发给 N 个渠道」', async () => {
    const calls: Array<{ url: string; method?: string }> = [];
    vi.stubGlobal(
      'fetch',
      routeFetchWithDigestEnable(
        overviewWith({ code: 'has_advice', total: 1, more: 0, advices: [digestOffAdvice()] }),
        (url, init) => calls.push({ url, method: init?.method }),
      ),
    );
    renderDashboard();

    const row = await screen.findByRole('button', { name: /「建议产品」还没开启每日摘要/ });
    row.click();

    // 1) 后端契约：真的打了 POST /api/products/1/digest/enable，而不是跳到设置页。
    await vi.waitFor(() => {
      expect(calls.length).toBe(1);
    });
    expect(calls[0].url).toContain('/api/products/1/digest/enable');
    expect(calls[0].method).toBe('POST');

    // 2) 行内完成态：包含默认时刻与渠道总数（enabled 2 + already_on 0）。
    expect(await screen.findByText(/已开启每日摘要——每天 09:00 发给 2 个渠道/)).toBeTruthy();
    // 3) 不去通知设置页：本用例没有注册该路由，跳转会让页面报错/空白。
    expect(screen.queryByText('notifications-page')).toBeNull();
  });

  test('开启成功后给出带时刻与渠道数的提示', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetchWithDigestEnable(overviewWith({ code: 'has_advice', total: 1, more: 0, advices: [digestOffAdvice()] })),
    );
    renderDashboard();

    (await screen.findByRole('button', { name: /「建议产品」还没开启每日摘要/ })).click();

    expect(await screen.findByText('已开启每日摘要：每天 09:00 发给 2 个渠道')).toBeTruthy();
  });

  test('首页提供摘要预览入口，打开后展示后端生成的摘要正文', async () => {
    vi.stubGlobal('fetch', routeFetch(overviewWith({ code: 'all_clear', total: 0, more: 0, advices: [] })));
    renderDashboard();

    const entry = await screen.findByRole('button', { name: /看看昨天的摘要长什么样/ });
    entry.click();

    expect(await screen.findByText('「建议产品」昨日摘要预览')).toBeTruthy();
    // 正文是后端拼好的多行文本，整段在一个 <pre> 里：用 selector 限定到 pre，
    // 否则同一段文字会让所有祖先节点都命中。
    expect(await screen.findByText(/成单量 \+2（从 10 到 12）/, { selector: 'pre' })).toBeTruthy();
  });

  test('摘要预览列出昨天没有新数据的指标，并说清是断流还是没变化', async () => {
    vi.stubGlobal('fetch', routeFetchWithStalePreview(overviewWith({ code: 'all_clear', total: 0, more: 0, advices: [] })));
    renderDashboard();

    (await screen.findByRole('button', { name: /看看昨天的摘要长什么样/ })).click();

    // 标题句：2 个指标昨天没有新数据
    expect(await screen.findByText(/2 个指标昨天没有新数据/)).toBeTruthy();
    // 断流与「只是没数据」给出不同措辞，不能都写成一句「没更新」
    expect(await screen.findByText('数据源一直失败')).toBeTruthy();
    expect(await screen.findByText('昨天没有新数据')).toBeTruthy();
    // 点一行直达修复路径（拉取失败 → 编辑页），不是死路
    (await screen.findByText('外部订单数')).click();
    expect(await screen.findByText('metric-edit-page')).toBeTruthy();
  });
});

// 提醒进阶清单（T4）：体检的 zero_cooldown 不再被建议层丢弃，而是变成建议卡上
// 一条可点击的「给提醒加静默期」；进阶四步全做完时给 all_configured 正面结论。
describe('Dashboard 提醒进阶清单', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt-token' });
  });

  const cooldownAdvice = {
    code: 'zero_cooldown',
    title_code: 'zero_cooldown',
    params: {
      metric_name: 'Stars',
      alert_name: '每涨就响',
      level: 'warn',
      path: '/products/1/metrics/7/alerts/9/edit',
    },
    path: '/products/1/metrics/7/alerts/9/edit',
    priority: 4,
    product_id: 1,
    product_name: '建议产品',
    metric_id: 7,
    metric_name: 'Stars',
  };

  test('零静默期提醒渲染成「给提醒加静默期」，带提醒名且可点击直达编辑页', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(overviewWith({ code: 'has_advice', total: 1, more: 0, advices: [cooldownAdvice] })),
    );
    renderDashboard();

    // 1) 文案必须说清「哪条提醒」缺静默期：只说指标名，用户改不动。
    const row = await screen.findByRole('button', { name: /「Stars」的提醒「每涨就响」没有静默期/ });
    expect(row).toBeTruthy();

    // 2) 点击直达该提醒的编辑页（不是指标详情，也不是提醒列表）。
    row.click();
    expect(await screen.findByText('alert-edit-page')).toBeTruthy();
  });

  test('进阶的其余三步也各有一条可点击建议', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(
        overviewWith({
          code: 'has_advice',
          total: 3,
          more: 0,
          advices: [
            {
              code: 'milestone_tier', title_code: 'milestone_tier',
              params: { metric_name: 'Stars' }, path: '/products/1/metrics/7/alerts/create', priority: 4,
            },
            {
              code: 'target_value', title_code: 'target_value',
              params: { metric_name: 'Stars' }, path: '/products/1/metrics/7/edit', priority: 4,
            },
            {
              code: 'compare_widget', title_code: 'compare_widget',
              params: { metric_names: ['Stars', 'Forks'] }, path: '/dashboard', priority: 4,
            },
          ],
        }),
      ),
    );
    renderDashboard();

    expect(await screen.findByText(/「Stars」的提醒只看「涨了」，不分大小/)).toBeTruthy();
    expect(screen.getByText(/「Stars」还没设目标值/)).toBeTruthy();
    expect(screen.getByText(/加一张多指标对比卡/)).toBeTruthy();
    // 三条都必须可点：没有入口的进阶项等于一句建议。
    for (const name of [/里程碑档位/, /还没设目标值/, /多指标对比卡/]) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
  });

  test('进阶四步全做完时给 all_configured 的正面结论，而不是「没事」', async () => {
    vi.stubGlobal(
      'fetch',
      routeFetch(
        overviewWith({
          code: 'all_clear',
          total: 0,
          more: 0,
          advices: [
            { code: 'all_configured', title_code: 'all_configured', params: { products: 1 }, path: '', priority: 99 },
          ],
        }),
      ),
    );
    renderDashboard();

    expect(await screen.findByText(/进阶的四件事也做完了/)).toBeTruthy();
    expect(screen.getByText(/今天没有要动手的/)).toBeTruthy();
  });
});
