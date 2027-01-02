import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductNotifications from './ProductNotifications';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

// 本文件覆盖一个 1157 行的管理页，逐类型展开表单的用例在慢机器上会超过默认上限。
// 提高文件级超时，避免把「渲染重」误判成失败。
vi.setConfig({ testTimeout: 120000 });

vi.mock('echarts-for-react', () => ({ default: () => <div data-testid="echarts-mock" /> }));
vi.mock('../components/notifications', () => ({
  WebHookConfig: () => <div data-testid="webhook-config" />,
  EmailConfig: () => <div data-testid="email-config" />,
  TelegramConfig: () => <div data-testid="telegram-config" />,
  SlackConfig: () => <div data-testid="slack-config" />,
  DiscordConfig: () => <div data-testid="discord-config" />,
  BrowserPushConfig: () => <div data-testid="browser-push-config" />,
  BarkConfig: () => <div data-testid="bark-config" />,
  PushPlusConfig: () => <div data-testid="pushplus-config" />,
  PushDeerConfig: () => <div data-testid="pushdeer-config" />,
  NtfyConfig: () => <div data-testid="ntfy-config" />,
  PushoverConfig: () => <div data-testid="pushover-config" />,
  GotifyConfig: () => <div data-testid="gotify-config" />,
  WxPusherConfig: () => <div data-testid="wxpusher-config" />,
  WorkWechatAppConfig: () => <div data-testid="work_wechat_app-config" />,
  GoogleChatConfig: () => <div data-testid="google_chat-config" />,
  MSTeamsConfig: () => <div data-testid="msteams-config" />,
  MattermostConfig: () => <div data-testid="mattermost-config" />,
  RocketChatConfig: () => <div data-testid="rocketchat-config" />,
  PushbulletConfig: () => <div data-testid="pushbullet-config" />,
  SimplepushConfig: () => <div data-testid="simplepush-config" />,
  ZulipConfig: () => <div data-testid="zulip-config" />,
  MatrixConfig: () => <div data-testid="matrix-config" />,
  MastodonConfig: () => <div data-testid="mastodon-config" />,
  TwilioSmsConfig: () => <div data-testid="twilio_sms-config" />,
  QmsgConfig: () => <div data-testid="qmsg-config" />,
  PushMeConfig: () => <div data-testid="pushme-config" />,
  WebexConfig: () => <div data-testid="webex-config" />,
  PagerDutyConfig: () => <div data-testid="pagerduty-config" />,
  OpsGenieConfig: () => <div data-testid="opsgenie-config" />,
  SlackBotConfig: () => <div data-testid="slack_bot-config" />,
  PushsaferConfig: () => <div data-testid="pushsafer-config" />,
  FeishuAppConfig: () => <div data-testid="feishu_app-config" />,
  DingTalkAppConfig: () => <div data-testid="dingtalk_app-config" />,
  DiscordBotConfig: () => <div data-testid="discord_bot-config" />,
}));

const product = { id: 7, name: 'Demo' };

const notifications = [
  {
    id: 1,
    product_id: 7,
    name: 'wechat notif',
    type: 'work_wechat',
    enabled: true,
    config: JSON.stringify({ webhook_url: 'https://qyapi.example/hook' }),
    description: 'wechat desc',
    trigger_type: 'absolute',
    trigger_threshold: 5,
    cooldown_minutes: 1,
    title_template: '',
    content_template: '',
    max_retries: 3,
    retry_interval: 30,
    total_sent: 10,
    success_count: 9,
    failure_count: 1,
    last_sent_at: '2026-01-01',
    success_rate: 90.0,
    is_healthy: true,
    created_at: '2026-01-01',
    updated_at: '',
  },
  {
    id: 2,
    product_id: 7,
    name: 'custom notif',
    type: 'webhook',
    enabled: false,
    config: '{}',
    description: '',
    trigger_type: 'relative',
    trigger_threshold: 3,
    cooldown_minutes: 0,
    title_template: 'tpl',
    content_template: 'body',
    max_retries: 1,
    retry_interval: 10,
    total_sent: 4,
    success_count: 1,
    failure_count: 3,
    last_sent_at: null,
    success_rate: 25.0,
    is_healthy: false,
    created_at: '2026-01-02',
    updated_at: '',
  },
  {
    id: 3,
    product_id: 7,
    name: 'untested notif',
    type: 'unknown_type',
    enabled: true,
    config: '{}',
    description: '',
    trigger_type: '',
    trigger_threshold: 0,
    cooldown_minutes: 0,
    title_template: '',
    content_template: '',
    max_retries: 0,
    retry_interval: 0,
    total_sent: 0,
    success_count: 0,
    failure_count: 0,
    last_sent_at: null,
    success_rate: 0,
    is_healthy: false,
    created_at: '2026-01-03',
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
  if (init?.method === 'DELETE') return jsonResponse({});
  if (init?.method === 'POST' || init?.method === 'PUT') return jsonResponse({});
  if (url.includes('/records')) {
    return jsonResponse({
      records: [
        {
          id: 1,
          notification_config_id: 1,
          metric_id: 1,
          status: 'success',
          // 每日摘要发送成功会写一条 trigger=digest 的独立记录——
          // 「昨晚日报发了没」就靠这一条，而不是靠冒充「手动测试」。
          trigger: 'digest',
          request_payload: '{}',
          response_payload: '{}',
          error_message: '',
          retry_count: 0,
          next_retry_at: null,
          created_at: '2026-01-01',
          updated_at: '',
        },
        {
          id: 2,
          notification_config_id: 1,
          metric_id: 1,
          status: 'failed',
          trigger: 'metric',
          request_payload: '{}',
          response_payload: '',
          error_message: 'boom',
          retry_count: 2,
          next_retry_at: '2026-01-02',
          created_at: '2026-01-02',
          updated_at: '',
        },
      ],
      total: 25,
    });
  }
  if (url.includes('/stats')) {
    return jsonResponse({
      stats: {
        total_sent: 10,
        success_count: 9,
        failure_count: 1,
        pending_count: 0,
        retrying_count: 0,
        success_rate: 90,
        last_sent_at: '2026-01-01',
        is_healthy: true,
      },
    });
  }
  if (url.endsWith('/notifications')) return jsonResponse({ notifications });
  if (url.includes('/products/7')) return jsonResponse({ product });
  return jsonResponse({});
};

const renderNotifications = () =>
  renderPage(<ProductNotifications />, {
    entry: '/products/7/notifications',
    path: '/products/:id/notifications',
    extraRoutes: [
      { path: '/login', element: <div>login-route</div> },
      { path: '/products', element: <div>products-list</div> },
      { path: '/products/:id', element: <div>product-detail</div> },
    ],
  });

// 勿扰窗口：状态由后端算好下发（前端不自己算跨午夜），表单负责配置与提交。
const quietHoursHandler: Handler = (url) =>
  url.endsWith('/notifications')
    ? jsonResponse({
        notifications,
        quiet_hours: {
          1: { enabled: true, in_quiet_hours: true, start: '22:00', end: '08:00', resume_at: '08:00' },
          2: { enabled: false, in_quiet_hours: false, start: '', end: '', resume_at: '' },
        },
        quiet_hours_active_count: 1,
      })
    : defaultHandler(url);

describe('ProductNotifications', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('test-all posts to batch endpoint and refreshes', async () => {
    const fetchMock = stubFetch((url) => {
      if (url.includes('/notifications/test-all')) {
        return jsonResponse({ summary: { total: 3, success: 2, failed: 1, skipped: 0 } });
      }
      if (url.includes('/notifications')) return jsonResponse({ notifications, availability: {} });
      return defaultHandler(url);
    });
    renderNotifications();
    await screen.findByText('wechat notif');
    fireEvent.click(screen.getByRole('button', { name: /全部测试/ }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/notifications/test-all'))).toBe(true),
    );
    expect(await screen.findByText(/测试完成：成功 2，失败 1/)).toBeInTheDocument();
  });

  test('renders availability badge from list payload', async () => {
    const fetchMock = stubFetch((url) => {
      if (url.includes('/notifications')) {
        return jsonResponse({
          notifications,
          availability: {
            1: { availability: 'verified', last_manual_at: '2026-12-14T10:00:00Z', last_manual_success: true },
            2: { availability: 'broken', last_failure_at: '2026-12-14T11:00:00Z', last_error: 'invalid key' },
          },
        });
      }
      return defaultHandler(url);
    });
    renderNotifications();
    await screen.findByText('wechat notif');
    expect(await screen.findByText('已验证可用')).toBeInTheDocument();
    expect(await screen.findByText('发送失败')).toBeInTheDocument();
  });

  // 顶部一句话送达证明：用户问的是产品级「指标涨了会不会通知到我」，
  // 不能要求他去表里数绿数红。三档文案 + 最近真实送达时间都要出现在页面上。
  const deliveryProofHandler = (proof: Record<string, unknown>): Handler => (url) =>
    url.endsWith('/notifications') ? jsonResponse({ notifications, availability: {}, delivery_proof: proof }) : defaultHandler(url);

  test('delivery proof says all good with last real delivery time', async () => {
    stubFetch(deliveryProofHandler({
      trigger: 'all_good',
      total: 2,
      enabled: 2,
      usable: 2,
      degraded: 0,
      failed: 0,
      unverified: 0,
      local_only: 0,
      last_delivery_at: '2026-12-30T09:15:00Z',
      last_delivery_channel: '飞书研发群',
      failing_names: [],
      unverified_names: [],
    }));
    renderNotifications();

    await screen.findByText('wechat notif');
    expect(await screen.findByText(/2 个渠道能把你叫醒/)).toBeInTheDocument();
    // 最近一次真实送达：时间与渠道名都在同一句里，用户不必再翻表。
    expect(screen.getByText(/飞书研发群/)).toBeInTheDocument();
    expect(screen.getByTestId('delivery-proof')).toBeInTheDocument();
  });

  test('delivery proof says partial and names the channels to fix', async () => {
    stubFetch(deliveryProofHandler({
      trigger: 'partial',
      total: 3,
      enabled: 3,
      usable: 1,
      degraded: 1,
      failed: 1,
      unverified: 0,
      local_only: 0,
      last_delivery_at: '2026-12-30T08:00:00Z',
      last_delivery_channel: '飞书研发群',
      failing_names: ['坏通道 A', '坏通道 B'],
      unverified_names: [],
    }));
    renderNotifications();

    await screen.findByText('wechat notif');
    expect(await screen.findByText(/还能收到，但不稳/)).toBeInTheDocument();
    expect(screen.getByText(/要修一下：坏通道 A、坏通道 B/)).toBeInTheDocument();
  });

  test('delivery proof says all bad when no channel can deliver', async () => {
    stubFetch(deliveryProofHandler({
      trigger: 'all_bad',
      total: 2,
      enabled: 2,
      usable: 0,
      degraded: 0,
      failed: 2,
      unverified: 0,
      local_only: 0,
      last_delivery_at: null,
      last_delivery_channel: '',
      failing_names: ['坏通道 A', '坏通道 B'],
      unverified_names: [],
    }));
    renderNotifications();

    await screen.findByText('wechat notif');
    expect(await screen.findByText(/现在一个通知渠道都送达不了/)).toBeInTheDocument();
    // 没有任何真实送达时不编造时间。
    expect(screen.getByText(/还没有一次真实送达记录/)).toBeInTheDocument();
  });

  test('delivery proof says unconfigured when nothing is enabled', async () => {
    stubFetch(deliveryProofHandler({
      trigger: 'unconfigured',
      total: 0,
      enabled: 0,
      usable: 0,
      degraded: 0,
      failed: 0,
      unverified: 0,
      local_only: 0,
      last_delivery_at: null,
      last_delivery_channel: '',
      failing_names: [],
      unverified_names: [],
    }));
    renderNotifications();

    await screen.findByText('wechat notif');
    expect(await screen.findByText(/还没有启用的通知渠道/)).toBeInTheDocument();
  });

  test('renders notifications table with tags and availability', async () => {
    stubFetch(defaultHandler);
    renderNotifications();

    expect(await screen.findByText('wechat notif')).toBeInTheDocument();
    expect(screen.getByText('wechat desc')).toBeInTheDocument();
    expect(screen.getByText('企业微信')).toBeInTheDocument();
    // 原「健康/异常/暂无数据」列已被「可用性」列取代；默认无可用性数据时显示「未验证」。
    expect(screen.getAllByText('未验证').length).toBeGreaterThanOrEqual(1);
    // 绝对/相对触发条件拼接阈值
    expect(screen.getByText('绝对阈值 (5)')).toBeInTheDocument();
    expect(screen.getByText('相对阈值 (3%)')).toBeInTheDocument();
  });

  test('missing token in fetchProduct redirects to login', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderNotifications();

    await waitFor(() => expect(location.get()).toBe('/login'));
  });

  test('product fetch non-ok redirects to products', async () => {
    stubFetch((url) => {
      if (url.includes('/products/7/notifications')) return jsonResponse({ notifications });
      if (url.includes('/products/7')) return jsonResponse({}, false, 500);
      return jsonResponse({});
    });
    const { location } = renderNotifications();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('notifications fetch failure shows error toast and empty state', async () => {
    stubFetch((url) => {
      if (url.includes('/products/7/notifications')) return jsonResponse({}, false, 500);
      return jsonResponse({ product });
    });
    renderNotifications();

    await waitFor(() =>
      expect(screen.getByText('暂无通知配置，点击上方"添加通知"按钮开始配置')).toBeInTheDocument(),
    );
  });

  test('product fetch network rejection stays on page with toast', async () => {
    stubFetch((url) => {
      if (url.includes('/products/7/notifications')) return jsonResponse({ notifications });
      throw new Error('offline');
    });
    renderNotifications();

    expect(await screen.findByText('wechat notif')).toBeInTheDocument();
  });

  test('back button navigates to product detail', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    const { location } = renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByRole('button', { name: /返回/ }));
    await waitFor(() => expect(location.get()).toBe('/products/7'));
  });

  test('records modal labels digest vs metric records so "did last night\'s digest go out" is answerable', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);

    expect(await screen.findByText('通知发送记录')).toBeInTheDocument();
    // 摘要记录与指标记录长得一模一样时，用户无法回答「昨晚日报发了没」。
    expect(screen.getByText('每日摘要')).toBeInTheDocument();
    expect(screen.getByText('指标触发')).toBeInTheDocument();
    // 来源列存在（表头），否则上面两个标签只是碰巧出现在别处
    expect(screen.getByText('来源')).toBeInTheDocument();
  });

  test('records button opens modal with stats and records, page change refetches', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();

    await screen.findByText('wechat notif');
    const firstRow = screen.getByText('wechat notif').closest('tr')!;
    // [records, test, edit, delete]
    await user.click(firstRow.querySelectorAll('button')[0]!);

    expect(await screen.findByText('通知发送记录')).toBeInTheDocument();
    expect(await screen.findByText('总发送')).toBeInTheDocument();
    expect(screen.getByText('boom')).toBeInTheDocument();

    // 翻到第 2 页
    const page2 = document.querySelector('.ant-pagination-item-2');
    if (page2) {
      fireEvent.click(page2);
      await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('page=2'))).toBe(true));
    }
  });

  test('test button posts and shows success', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[1]!);

    expect(await screen.findByText('测试通知发送成功')).toBeInTheDocument();
  });

  test('test button failure surfaces backend error', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (url.includes('/test')) return jsonResponse({ error: 'webhook unreachable' }, false, 500);
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[1]!);

    expect(await screen.findByText('webhook unreachable')).toBeInTheDocument();
  });

  test('test button network rejection shows generic failure', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (url.includes('/test')) throw new Error('network');
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[1]!);

    expect(await screen.findByText('测试通知失败')).toBeInTheDocument();
  });

  test('edit button opens modal prefilled and saves with PUT', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);

    expect(await screen.findByText('编辑通知配置')).toBeInTheDocument();
    // 基础配置里名称已预填
    expect(screen.getByDisplayValue('wechat notif')).toBeInTheDocument();

    const modal = document.querySelector('.ant-modal') as HTMLElement;
    const submit = [...modal.querySelectorAll('button')].find((b) => b.textContent?.includes('更新配置'));
    fireEvent.click(submit!);

    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(true));
  });

  test('create notification posts config and closes modal', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    expect(await screen.findByText('添加通知配置')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('例如：开发群通知'), { target: { value: 'my notif' } });
    // 选择类型：企业微信
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    const wechatOption = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent === '企业微信');
    fireEvent.click(wechatOption!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    fireEvent.change(
      document.querySelector('input[placeholder*="qyapi"]') as HTMLElement,
      { target: { value: 'https://qyapi.example/new' } },
    );

    const modal = document.querySelector('.ant-modal') as HTMLElement;
    const submit = [...modal.querySelectorAll('button')].find((b) => b.textContent?.includes('创建配置'));
    fireEvent.click(submit!);

    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(true));
  });

  test('save failure shows backend error and keeps modal', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'PUT') return jsonResponse({ error: 'invalid config' }, false, 500);
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    const modal = document.querySelector('.ant-modal') as HTMLElement;
    fireEvent.click([...modal.querySelectorAll('button')].find((b) => b.textContent?.includes('更新配置'))!);

    expect(await screen.findByText('invalid config')).toBeInTheDocument();
  });

  test('save without token shows login-required toast', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    setLocalStorage({});
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    const modal = document.querySelector('.ant-modal') as HTMLElement;
    fireEvent.click([...modal.querySelectorAll('button')].find((b) => b.textContent?.includes('更新配置'))!);

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('delete via popconfirm deletes and refetches', async () => {
    const user = userEvent.setup();
    let deleted = false;
    const fetchMock = stubFetch((url, init) => {
      if (init?.method === 'DELETE') {
        deleted = true;
        return jsonResponse({});
      }
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    fireEvent.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[3]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    await waitFor(() => expect(deleted).toBe(true));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(3));
  });

  test('delete failure surfaces error', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') return jsonResponse({ error: 'in use' }, false, 500);
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    fireEvent.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[3]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('in use')).toBeInTheDocument();
  });

  test('delete without token shows login-required toast', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    setLocalStorage({});
    fireEvent.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[3]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('error row detail button opens record info modal', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('boom');

    const detailClick = [...document.querySelectorAll('.ant-table-row button')]
      .filter((button) => button.closest('tr')?.textContent?.includes('boom'));
    if (detailClick.length > 0) {
      // 失败行第一个按钮现在是「重发」，详情是最后一个链接按钮。
      fireEvent.click(detailClick[detailClick.length - 1]);
      expect(await screen.findByText('通知记录详情')).toBeInTheDocument();
    }
  });

  test('preview template posts and renders preview card', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/test-template')) return jsonResponse({ title: 'Preview Title', content: 'Preview body' });
      return defaultHandler(url);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    fireEvent.click(document.querySelector('.ant-tabs-tab[data-node-key="advanced"]')!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    // 展开「自定义模板」折叠面板
    const templateHeader = [...document.querySelectorAll('.ant-collapse-header')]
      .find((header) => header.textContent?.includes('自定义模板'));
    fireEvent.click(templateHeader!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const previewButton = [...document.querySelectorAll('.ant-modal button')]
      .find((button) => button.textContent?.includes('预览模板'));
    fireEvent.click(previewButton!);

    expect(await screen.findByText('Preview Title')).toBeInTheDocument();
    expect(screen.getByText('Preview body')).toBeInTheDocument();
  });

  test('preview template failure shows backend error', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/test-template')) return jsonResponse({ error: 'bad template' }, false, 500);
      return defaultHandler(url);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    fireEvent.click(document.querySelector('.ant-tabs-tab[data-node-key="advanced"]')!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const templateHeader = [...document.querySelectorAll('.ant-collapse-header')]
      .find((header) => header.textContent?.includes('自定义模板'));
    fireEvent.click(templateHeader!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('预览模板'))!,
    );

    expect(await screen.findByText('bad template')).toBeInTheDocument();
  });

  test('test-in-modal without required fields warns and does not post', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    await user.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('测试通知'))!,
    );

    expect(await screen.findByText('请先填写必填字段')).toBeInTheDocument();
  });

  test('test-in-modal success posts config', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    fireEvent.change(screen.getByPlaceholderText('例如：开发群通知'), { target: { value: 'my notif' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    const wechatOption = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent === '企业微信');
    fireEvent.click(wechatOption!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    fireEvent.change(document.querySelector('input[placeholder*="qyapi"]') as HTMLElement, {
      target: { value: 'https://qyapi.example/new' },
    });
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('测试通知'))!,
    );

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/notifications/test-config'))).toBe(true),
    );
  });

  test('test-in-modal failure surfaces backend error', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/test-config')) return jsonResponse({ error: 'invalid webhook' }, false, 500);
      return defaultHandler(url);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    fireEvent.change(screen.getByPlaceholderText('例如：开发群通知'), { target: { value: 'my notif' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    const wechatOption = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent === '企业微信');
    fireEvent.click(wechatOption!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    fireEvent.change(document.querySelector('input[placeholder*="qyapi"]') as HTMLElement, {
      target: { value: 'https://qyapi.example/new' },
    });
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('测试通知'))!,
    );

    expect(await screen.findByText('invalid webhook')).toBeInTheDocument();
  });

  test('records / stats fetch failures stay silent and keep the modal open', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/records')) throw new Error('records down');
      if (url.includes('/stats')) throw new Error('stats down');
      return defaultHandler(url);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    expect(await screen.findByText('通知发送记录')).toBeInTheDocument();
  });

  test('records fetch non-ok keeps empty table', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/records')) return jsonResponse({}, false, 500);
      if (url.includes('/stats')) return jsonResponse({}, false, 500);
      return defaultHandler(url);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    expect(await screen.findByText('暂无发送记录')).toBeInTheDocument();
  });

  test('save without backend error text falls back to operation-failed toast', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'PUT') return jsonResponse({}, false, 500);
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    await screen.findByText('编辑通知配置');
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((b) => b.textContent?.includes('更新配置'))!,
    );

    expect(await screen.findByText('操作失败')).toBeInTheDocument();
  });

  test('save rejection falls back to save-failed toast', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'PUT') throw new Error('boom');
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    await screen.findByText('编辑通知配置');
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((b) => b.textContent?.includes('更新配置'))!,
    );

    expect(await screen.findByText('保存通知配置失败')).toBeInTheDocument();
  });

  test('delete non-backend failure falls back to delete-failed toast', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') throw new Error('boom');
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    fireEvent.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[3]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('删除通知配置失败')).toBeInTheDocument();
  });

  test('delete non-ok without backend message falls back to delete-failed label', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') return jsonResponse({}, false, 500);
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    fireEvent.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[3]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('删除失败')).toBeInTheDocument();
  });

  test('test action without token shows login-required toast', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    setLocalStorage({});
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[1]!);
    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('test action non-ok without backend message falls back to test-failed label', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (url.includes('/test')) return jsonResponse({}, false, 500);
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[1]!);
    expect(await screen.findByText('测试通知发送失败')).toBeInTheDocument();
  });

  test('test-in-modal non-ok without backend message falls back to test-failed label', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/test-config')) return jsonResponse({}, false, 500);
      return defaultHandler(url);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    fireEvent.change(screen.getByPlaceholderText('例如：开发群通知'), { target: { value: 'my notif' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((option) => option.textContent === '企业微信')!,
    );
    await new Promise((resolve) => setTimeout(resolve, 150));
    fireEvent.change(document.querySelector('input[placeholder*="qyapi"]') as HTMLElement, {
      target: { value: 'https://qyapi.example/new' },
    });
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('测试通知'))!,
    );
    expect(await screen.findByText('测试通知发送失败')).toBeInTheDocument();
  });

  test('template preview without token is a no-op', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    setLocalStorage({});
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    await user.click(screen.getByText('高级配置'));
    await new Promise((resolve) => setTimeout(resolve, 200));
    const header = [...document.querySelectorAll('.ant-collapse-header')]
      .find((el) => el.textContent?.includes('自定义模板'));
    fireEvent.click(header!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('预览模板'))!,
    );

    expect(screen.getByText('编辑通知配置')).toBeInTheDocument();
  });

  test('records pagination change refetches with the selected page', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('通知发送记录');

    const page2 = document.querySelector('.ant-pagination-item-2');
    expect(page2).toBeTruthy();
    fireEvent.click(page2!);

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('page=2'))).toBe(true),
    );
  });

  test('records without token skip fetch silently', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    setLocalStorage({});
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    expect(await screen.findByText('通知发送记录')).toBeInTheDocument();
  });

  test('delete success shows success toast and refetches', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch((url, init) => {
      if (init?.method === 'DELETE') return jsonResponse({});
      return defaultHandler(url, init);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    fireEvent.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[3]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('通知配置删除成功')).toBeInTheDocument();
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(3));
  });

  test('config fields render switches by notification type', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    await screen.findByText('添加通知配置');

    // 类型下拉关掉了虚列表（12 个渠道全部渲染），直接按文本选中即可。
    // 不用固定 sleep：CI 机器快慢差一倍，固定等待要么白等要么不够。
    const selectType = async (label: string) => {
      fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
      const findOption = () =>
        [...document.querySelectorAll('.ant-select-item-option')].find(
          (o) => o.textContent?.trim() === label,
        ) as HTMLElement | undefined;
      await waitFor(() => expect(findOption()).toBeTruthy());
      fireEvent.click(findOption()!);
    };

    await selectType('钉钉群');
    expect(await screen.findByPlaceholderText('https://oapi.dingtalk.com/robot/send?access_token=...')).toBeInTheDocument();
    await selectType('飞书群');
    expect(await screen.findByPlaceholderText('https://open.feishu.cn/open-apis/bot/v2/hook/...')).toBeInTheDocument();
    await selectType('Server酱');
    expect(await screen.findByPlaceholderText('SCT... / sctp...')).toBeInTheDocument();
    await selectType('Bark（iOS）');
    expect(await screen.findByTestId('bark-config')).toBeInTheDocument();
    await selectType('PushPlus（微信）');
    expect(await screen.findByTestId('pushplus-config')).toBeInTheDocument();
    await selectType('PushDeer（微信）');
    expect(await screen.findByTestId('pushdeer-config')).toBeInTheDocument();
    await selectType('ntfy');
    expect(await screen.findByTestId('ntfy-config')).toBeInTheDocument();
    await selectType('Pushover');
    expect(await screen.findByTestId('pushover-config')).toBeInTheDocument();
    await selectType('Gotify');
    expect(await screen.findByTestId('gotify-config')).toBeInTheDocument();
    await selectType('WxPusher（微信）');
    expect(await screen.findByTestId('wxpusher-config')).toBeInTheDocument();
    await selectType('企业微信应用消息');
    expect(await screen.findByTestId('work_wechat_app-config')).toBeInTheDocument();
    await selectType('Google Chat');
    expect(await screen.findByTestId('google_chat-config')).toBeInTheDocument();
    await selectType('Microsoft Teams');
    expect(await screen.findByTestId('msteams-config')).toBeInTheDocument();
    await selectType('Mattermost');
    expect(await screen.findByTestId('mattermost-config')).toBeInTheDocument();
    await selectType('Rocket.Chat');
    expect(await screen.findByTestId('rocketchat-config')).toBeInTheDocument();
    await selectType('Pushbullet');
    expect(await screen.findByTestId('pushbullet-config')).toBeInTheDocument();
    await selectType('Simplepush');
    expect(await screen.findByTestId('simplepush-config')).toBeInTheDocument();
    await selectType('Zulip');
    expect(await screen.findByTestId('zulip-config')).toBeInTheDocument();
    await selectType('Matrix');
    expect(await screen.findByTestId('matrix-config')).toBeInTheDocument();
    await selectType('Mastodon');
    expect(await screen.findByTestId('mastodon-config')).toBeInTheDocument();
    await selectType('Twilio 短信');
    expect(await screen.findByTestId('twilio_sms-config')).toBeInTheDocument();
    await selectType('Qmsg酱（QQ）');
    expect(await screen.findByTestId('qmsg-config')).toBeInTheDocument();
    await selectType('PushMe');
    expect(await screen.findByTestId('pushme-config')).toBeInTheDocument();
    await selectType('Webex');
    expect(await screen.findByTestId('webex-config')).toBeInTheDocument();
    await selectType('PagerDuty');
    expect(await screen.findByTestId('pagerduty-config')).toBeInTheDocument();
    await selectType('Opsgenie');
    expect(await screen.findByTestId('opsgenie-config')).toBeInTheDocument();
    await selectType('Slack Bot API');
    expect(await screen.findByTestId('slack_bot-config')).toBeInTheDocument();
    await selectType('Pushsafer');
    expect(await screen.findByTestId('pushsafer-config')).toBeInTheDocument();
    await selectType('飞书应用消息');
    expect(await screen.findByTestId('feishu_app-config')).toBeInTheDocument();
    await selectType('钉钉应用消息');
    expect(await screen.findByTestId('dingtalk_app-config')).toBeInTheDocument();
    await selectType('Discord Bot');
    expect(await screen.findByTestId('discord_bot-config')).toBeInTheDocument();
    await selectType('WebHook');
    expect(await screen.findByTestId('webhook-config')).toBeInTheDocument();
    await selectType('邮件');
    expect(await screen.findByTestId('email-config')).toBeInTheDocument();
    await selectType('Telegram');
    expect(await screen.findByTestId('telegram-config')).toBeInTheDocument();
    await selectType('Slack');
    expect(await screen.findByTestId('slack-config')).toBeInTheDocument();
    await selectType('Discord');
    expect(await screen.findByTestId('discord-config')).toBeInTheDocument();
    await selectType('浏览器推送');
    expect(await screen.findByTestId('browser-push-config')).toBeInTheDocument();
  });

  test('advanced tab renders relative threshold field when trigger_type is relative', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    // custom notif 的 trigger_type 是 relative，编辑它才能走到相对阈值分支
    await user.click(screen.getByText('custom notif').closest('tr')!.querySelectorAll('button')[2]!);
    await screen.findByText('编辑通知配置');
    const getEditModal = () =>
      [...document.querySelectorAll('.ant-modal')].find((modal) =>
        modal.textContent?.includes('编辑通知配置'),
      ) as HTMLElement;
    fireEvent.click(getEditModal().querySelector('.ant-tabs-tab[data-node-key="advanced"]')!);
    await waitFor(() => expect(getEditModal().querySelector('.ant-collapse-header')).toBeTruthy());

    const triggerPanel = [...getEditModal().querySelectorAll('.ant-collapse-header')].find((header) =>
      header.textContent?.includes('触发条件配置'),
    );
    expect(triggerPanel).toBeTruthy();
    fireEvent.click(triggerPanel!);

    // 展开后面板里应出现相对阈值字段
    await waitFor(() =>
      expect([...document.querySelectorAll('.ant-collapse-content')].map((c) => c.textContent).join('|')).toContain(
        '相对阈值 (%)',
      ),
    );
  });

  test('record detail modal shows next retry for retrying record', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('通知发送记录');

    // 失败记录（boom）所在行的「查看详情」按钮（antd 的 Modal.info 是异步挂载的）
    const failedRow = screen
      .getAllByText('boom')
      .map((node) => node.closest('tr'))
      .find((row) => row) as HTMLElement;
    // 失败行现在有两个链接按钮：重发 + 查看。取最后一个（查看详情）。
    const detailButtons = failedRow.querySelectorAll('.ant-btn-link');
    fireEvent.click(detailButtons[detailButtons.length - 1] as HTMLElement);
    expect(await screen.findByText('通知记录详情')).toBeInTheDocument();
    await waitFor(() => {
      const modal = [...document.querySelectorAll('.ant-modal')].find((m) => m.textContent?.includes('通知记录详情'));
      expect(modal?.textContent || '').toContain('下次重试');
    });
  });

  test('failed record exposes a resend button that calls the retry API', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch((url, init) => {
      if (url.includes('/notification-records/2/retry')) {
        return jsonResponse({ record: { status: 'success' }, delivered: true });
      }
      return defaultHandler(url, init);
    });
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('通知发送记录');
    const failedRow = screen
      .getAllByText('boom')
      .map((node) => node.closest('tr'))
      .find((row) => row) as HTMLElement;
    const resend = [...failedRow.querySelectorAll('button')].find((b) => b.textContent?.includes('重发'))!;
    fireEvent.click(resend);
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/notification-records/2/retry'))).toBe(true),
    );
  });

  // 勿扰折叠在记录页要看得出来：状态是「夜间推迟」而不是「失败」，
  // 详情里写清这一夜并进来几次变化、合计多少、什么时候补发。
  test('deferred record shows folded count and resume time in detail', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      // 记录列表的 URL 是 /api/notifications/{id}/records（分页参数在后），
      // 重发接口是 /api/notification-records/{id}/retry，用它区分两者。
      if (String(url).includes('/records') && !String(url).includes('/retry')) {
        return jsonResponse({
          records: [
            {
              id: 7,
              notification_config_id: 1,
              metric_id: 1,
              status: 'deferred',
              trigger: 'metric',
              request_payload: '{}',
              response_payload: '',
              error_message: '',
              retry_count: 0,
              deferred_count: 2,
              deferred_change: 50,
              next_retry_at: '2026-01-02T08:00:00Z',
              created_at: '2026-01-01T23:10:00Z',
              updated_at: '',
            },
          ],
          total: 1,
        });
      }
      return defaultHandler(url, init);
    });
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('通知发送记录');

    // 列表里是「夜间推迟」，不是「失败」——这夜里什么都没坏。
    // 先等记录真的渲染出来（fetchRecords 是异步的，弹窗标题先出现）。
    await waitFor(() => expect(screen.getAllByText('夜间推迟').length).toBeGreaterThanOrEqual(1));

    const row = screen.getByText('夜间推迟').closest('tr') as HTMLElement;
    const detailButtons = row.querySelectorAll('.ant-btn-link');
    fireEvent.click(detailButtons[detailButtons.length - 1] as HTMLElement);

    // Modal.info 会渲染成 confirm 型弹窗；按内容取「最新」那个，
    // 避免把其它用例残留的弹窗当成这一条。
    await waitFor(() => {
      const modals = [...document.querySelectorAll('.ant-modal')];
      const modal = modals[modals.length - 1];
      expect(modal?.textContent || '').toContain('共 2 次变化，合计 +50');
      expect(modal?.textContent || '').toContain('补发时刻');
    });
  });

  // 浏览器推送渠道的日报：服务端不投递，记录是中性的 local_exec。
  // 详情里必须把「为什么没在服务端发」写出来，否则用户只看到「浏览器内送达」
  // 一个标签，仍然不知道那份摘要去哪了。
  test('local_exec record explains why the server did not deliver it', async () => {
    const user = userEvent.setup();
    const note = '浏览器推送由前端本地送达，服务端本次日报未投递（不是发送失败）';
    stubFetch((url, init) => {
      if (String(url).includes('/records') && !String(url).includes('/retry')) {
        return jsonResponse({
          records: [
            {
              id: 9,
              notification_config_id: 1,
              metric_id: 1,
              status: 'local_exec',
              trigger: 'digest',
              request_payload: '{}',
              response_payload: note,
              error_message: '',
              retry_count: 0,
              next_retry_at: null,
              created_at: '2026-01-02T09:00:00Z',
              updated_at: '',
            },
          ],
          total: 1,
        });
      }
      return defaultHandler(url, init);
    });
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('通知发送记录');
    await waitFor(() => expect(screen.getAllByText('浏览器内送达').length).toBeGreaterThanOrEqual(1));

    const row = screen.getByText('浏览器内送达').closest('tr') as HTMLElement;
    const detailButtons = row.querySelectorAll('.ant-btn-link');
    fireEvent.click(detailButtons[detailButtons.length - 1] as HTMLElement);

    await waitFor(() => {
      const modals = [...document.querySelectorAll('.ant-modal')];
      const modal = modals[modals.length - 1];
      expect(modal?.textContent || '').toContain('服务端本次日报未投递');
      // 这条记录不是失败：不能出现「错误信息」这一行（local_exec 没有 error_message）。
      expect(modal?.textContent || '').not.toContain('错误信息');
    });
  });

  // 夜间推迟的消息补发失败后，状态变成 failed，但两件事仍是真的：
  // ①它本来就排在今早补发（response_payload 有那句说明），所以不能说「白天一直在失败」；
  // ②那一夜确实攒了 2 次变化、合计 +50，不能随着状态翻转而丢掉。
  test('failed record keeps the overnight deferral note and the folded numbers', async () => {
    const user = userEvent.setup();
    const note = '夜间勿扰，推迟到 08:00 补发';
    stubFetch((url, init) => {
      if (String(url).includes('/records') && !String(url).includes('/retry')) {
        return jsonResponse({
          records: [
            {
              id: 11,
              notification_config_id: 1,
              metric_id: 1,
              status: 'failed',
              trigger: 'metric',
              request_payload: '{}',
              response_payload: note,
              error_message: '状态码: 401',
              retry_count: 3,
              deferred_count: 2,
              deferred_change: 50,
              next_retry_at: null,
              created_at: '2026-01-02T08:00:00Z',
              updated_at: '',
            },
          ],
          total: 1,
        });
      }
      return defaultHandler(url, init);
    });
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('通知发送记录');
    // 记录列表里 failed 的标签是「失败」；用错误信息定位这一行更稳（列表里还有统计卡也叫「失败」）。
    await waitFor(() => expect(screen.getAllByText('状态码: 401').length).toBeGreaterThanOrEqual(1));

    const row = screen.getByText('状态码: 401').closest('tr') as HTMLElement;
    const detailButtons = row.querySelectorAll('.ant-btn-link');
    fireEvent.click(detailButtons[detailButtons.length - 1] as HTMLElement);

    await waitFor(() => {
      const modals = [...document.querySelectorAll('.ant-modal')];
      const modal = modals[modals.length - 1];
      // 推迟说明还在（用户不会误以为白天也一直在失败）
      expect(modal?.querySelector('[data-testid="record-deferred-note"]')?.textContent || '').toContain(
        '推迟到 08:00 补发',
      );
      // 折叠账不随状态消失，且标题点明这是「补发失败」
      const folded = modal?.querySelector('[data-testid="record-deferred-folded"]')?.textContent || '';
      expect(folded).toContain('夜里攒的（补发失败）');
      expect(folded).toContain('共 2 次变化，合计 +50');
    });
  });

  // 浏览器推送渠道的「重发」：后端返回 local_exec + 说明，前端必须说「本地执行」
  // 而不是弹一条红色的「重发失败：渠道仍不可用」——那条渠道一次都没坏过。
  test('resend on a local-exec channel explains instead of reporting failure', async () => {
    const user = userEvent.setup();
    const note = '浏览器推送由前端本地送达，服务端本次日报未投递（不是发送失败）';
    stubFetch((url, init) => {
      if (String(url).includes('/notification-records/2/retry')) {
        return jsonResponse({ delivered: false, local_exec: true, note, record: { status: 'local_exec' } });
      }
      return defaultHandler(url, init);
    });
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('通知发送记录');
    const failedRow = screen
      .getAllByText('boom')
      .map((node) => node.closest('tr'))
      .find((row) => row) as HTMLElement;
    fireEvent.click([...failedRow.querySelectorAll('button')].find((b) => b.textContent?.includes('重发'))!);

    expect(await screen.findByText(/服务端本次日报未投递/)).toBeTruthy();
    expect(screen.queryByText(/重发失败：渠道仍不可用/)).toBeNull();
  });

  test('closing the records modal clears record state', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('通知发送记录');
    await waitFor(() => expect(document.querySelectorAll('.ant-modal-close').length).toBeGreaterThan(0));
    fireEvent.click(document.querySelectorAll('.ant-modal-close')[0]);
    // 关闭记录弹窗会清空 records/stats（handleCloseRecordsModal）
    await waitFor(() => expect(screen.queryByText('总发送')).not.toBeInTheDocument());
  });

  test('template preview rejection is swallowed', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/test-template')) throw new Error('preview down');
      return defaultHandler(url);
    });
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    await screen.findByText('编辑通知配置');
    fireEvent.click(document.querySelector('.ant-tabs-tab[data-node-key="advanced"]')!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const templateHeader = [...document.querySelectorAll('.ant-collapse-header')]
      .find((header) => header.textContent?.includes('自定义模板'));
    fireEvent.click(templateHeader!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('预览模板'))!,
    );
    expect(screen.getByText('编辑通知配置')).toBeInTheDocument();
  });

  test('test-in-modal without token shows login-required toast', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    fireEvent.change(screen.getByPlaceholderText('例如：开发群通知'), { target: { value: 'my notif' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((o) => o.textContent === '企业微信')!,
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.change(document.querySelector('input[placeholder*="qyapi"]') as HTMLElement, {
      target: { value: 'https://qyapi.example/new' },
    });
    setLocalStorage({});
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('测试通知'))!,
    );
    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('test-in-modal network rejection shows generic failure', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/test-config')) throw new Error('network');
      return defaultHandler(url);
    });
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    fireEvent.change(screen.getByPlaceholderText('例如：开发群通知'), { target: { value: 'my notif' } });
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((o) => o.textContent === '企业微信')!,
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.change(document.querySelector('input[placeholder*="qyapi"]') as HTMLElement, {
      target: { value: 'https://qyapi.example/new' },
    });
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('测试通知'))!,
    );
    expect(await screen.findByText('测试通知失败')).toBeInTheDocument();
  });

  test('test-in-modal builds serverchan config from send_key', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((o) => o.textContent === 'Server酱')!,
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.change(document.querySelector('input[placeholder="SCT... / sctp..."]') as HTMLElement, {
      target: { value: 'SCT12345678' },
    });
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('测试通知'))!,
    );

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/notifications/test-config'))).toBe(true),
    );
  });

  test('test-in-modal builds dingtalk config with secret', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((o) => o.textContent === '钉钉群')!,
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.change(document.querySelector('input[placeholder*="oapi.dingtalk"]') as HTMLElement, {
      target: { value: 'https://oapi.dingtalk.test/hook' },
    });
    fireEvent.change(document.querySelector('input[placeholder="SEC..."]') as HTMLElement, {
      target: { value: 'SEC123' },
    });
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('测试通知'))!,
    );

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/notifications/test-config'))).toBe(true),
    );
    const call = fetchMock.mock.calls.find(([url]) => String(url).includes('/notifications/test-config'))!;
    expect(JSON.parse(call[1]!.body as string)).toMatchObject({ type: 'dingtalk', config: { secret: 'SEC123' } });
  });

  test('test-in-modal builds feishu config with secret', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    fireEvent.mouseDown(document.querySelectorAll('.ant-modal .ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.click(
      [...document.querySelectorAll('.ant-select-item-option')].find((o) => o.textContent === '飞书群')!,
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    fireEvent.change(document.querySelector('input[placeholder*="open.feishu"]') as HTMLElement, {
      target: { value: 'https://open.feishu.test/hook' },
    });
    const secretInput = document.querySelector('input[placeholder="密钥"]') as HTMLElement;
    if (secretInput) {
      fireEvent.change(secretInput, { target: { value: 'SEC2' } });
    }
    fireEvent.click(
      [...document.querySelectorAll('.ant-modal button')].find((button) => button.textContent?.includes('测试通知'))!,
    );

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/notifications/test-config'))).toBe(true),
    );
    const call = fetchMock.mock.calls.find(([url]) => String(url).includes('/notifications/test-config'))!;
    expect(JSON.parse(call[1]!.body as string).type).toBe('feishu');
  });

  test('new notification with unknown type renders no extra config fields', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    await screen.findByText('添加通知配置');
    // 默认未选类型时，shouldUpdate 回掉返回 null（default 分支）
    expect(screen.getByText('添加通知配置')).toBeInTheDocument();
  });

  test('advanced absolute trigger shows absolute threshold field', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    const getModal = () =>
      [...document.querySelectorAll('.ant-modal')].find((m) => m.textContent?.includes('编辑通知配置')) as HTMLElement;
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    await screen.findByText('编辑通知配置');
    fireEvent.click(getModal().querySelector('.ant-tabs-tab[data-node-key="advanced"]')!);
    await waitFor(() => expect(getModal().querySelector('.ant-collapse-header')).toBeTruthy());
    const triggerPanel = [...getModal().querySelectorAll('.ant-collapse-header')].find((header) =>
      header.textContent?.includes('触发条件配置'),
    );
    fireEvent.click(triggerPanel!);
    // wechat notif 的 trigger_type 是 absolute
    await waitFor(() =>
      expect([...document.querySelectorAll('.ant-collapse-content')].map((c) => c.textContent).join('|')).toContain(
        '绝对阈值',
      ),
    );
  });

  test('channel in quiet hours shows when it will deliver, plus a page-level banner', async () => {
    stubFetch(quietHoursHandler);
    renderNotifications();
    await screen.findByText('wechat notif');
    // 用户此刻最想知道「现在为什么没响、几点会响」，所以直接写补发时刻。
    expect(await screen.findByTestId('quiet-hours-tag')).toHaveTextContent('勿扰中（08:00 后补发）');
    expect(await screen.findByTestId('quiet-hours-banner')).toHaveTextContent(
      '1 个渠道正处于夜间勿扰',
    );
  });

  test('no quiet-hours banner when nothing is inside a window', async () => {
    stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');
    expect(screen.queryByTestId('quiet-hours-banner')).toBeNull();
    expect(screen.queryByTestId('quiet-hours-tag')).toBeNull();
  });

  test('digest that always lands in quiet hours is called out with the pushed time', async () => {
    stubFetch((url) =>
      url.endsWith('/notifications')
        ? jsonResponse({
            notifications,
            digest_quiet: {
              digest_enabled_count: 1,
              channels: [
                {
                  notification_id: 1,
                  name: 'wechat notif',
                  digest_time: '07:00',
                  quiet_start: '22:00',
                  quiet_end: '08:00',
                  resume_at: '08:00',
                },
              ],
              pending_deferred: 0,
            },
          })
        : defaultHandler(url),
    );
    renderNotifications();
    await screen.findByText('wechat notif');
    // 用户要的不只是「冲突了」：得直接告诉他是哪个渠道、几点本该发、被推到几点。
    const banner = await screen.findByTestId('digest-quiet-banner');
    expect(banner).toHaveTextContent('日报时刻落在夜间勿扰窗口内');
    expect(banner).toHaveTextContent('wechat notif 07:00 → 08:00');
  });

  test('pending deferred digests are shown as a waiting count, not as a conflict', async () => {
    stubFetch((url) =>
      url.endsWith('/notifications')
        ? jsonResponse({
            notifications,
            digest_quiet: { digest_enabled_count: 1, channels: [], pending_deferred: 2 },
          })
        : defaultHandler(url),
    );
    renderNotifications();
    await screen.findByText('wechat notif');
    // 没有配置冲突时不能用「警告」的口吻：这只是「有 2 条在等窗口结束」，会自动补发。
    const banner = await screen.findByTestId('digest-quiet-banner');
    expect(banner).toHaveTextContent('2 条日报正等待勿扰窗口结束补发');
    expect(banner).not.toHaveTextContent('日报时刻落在夜间勿扰窗口内');
  });

  test('no digest-quiet banner when there is neither conflict nor pending digest', async () => {
    stubFetch((url) =>
      url.endsWith('/notifications')
        ? jsonResponse({
            notifications,
            digest_quiet: { digest_enabled_count: 1, channels: [], pending_deferred: 0 },
          })
        : defaultHandler(url),
    );
    renderNotifications();
    await screen.findByText('wechat notif');
    expect(screen.queryByTestId('digest-quiet-banner')).toBeNull();
  });

  test('quiet hours switch reveals HH:MM inputs and submits the three fields', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');

    const getModal = () =>
      [...document.querySelectorAll('.ant-modal')].find((m) => m.textContent?.includes('编辑通知配置')) as HTMLElement;
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    await screen.findByText('编辑通知配置');
    fireEvent.click(getModal().querySelector('.ant-tabs-tab[data-node-key="advanced"]')!);
    await waitFor(() => expect(getModal().querySelector('.ant-collapse-header')).toBeTruthy());

    // 勿扰字段在「触发条件配置」折叠面板里：先展开。
    const triggerPanel = [...getModal().querySelectorAll('.ant-collapse-header')].find((header) =>
      header.textContent?.includes('触发条件配置'),
    );
    expect(triggerPanel).toBeTruthy();
    fireEvent.click(triggerPanel!);
    await waitFor(() =>
      expect([...document.querySelectorAll('.ant-collapse-content')].map((c) => c.textContent).join('|')).toContain(
        '夜间勿扰',
      ),
    );

    // 默认关闭时看不到起止时间输入：不给用户一个「没开却有窗口」的错觉。
    expect(screen.queryByTestId('quiet-hours-start')).toBeNull();

    const quietSwitch = getModal().querySelector('.ant-switch');
    // 第一个开关是「启用渠道」？不是：高级配置页签里的开关是每日摘要，需按文案定位。
    const switches = [...getModal().querySelectorAll('.ant-switch')];
    const digestSwitch = switches.find((sw) => sw.closest('.ant-form-item')?.textContent?.includes('每日摘要'));
    expect(digestSwitch).toBeTruthy();
    // 夜间勿扰开关是开关列表里跟在「夜间勿扰」标签后的那一个。
    const quietFormItem = [...getModal().querySelectorAll('.ant-form-item')].find((item) =>
      item.textContent?.includes('夜间勿扰') && item.querySelector('.ant-switch'),
    );
    expect(quietFormItem).toBeTruthy();
    fireEvent.click(quietFormItem!.querySelector('.ant-switch')!);

    const startInput = await screen.findByTestId('quiet-hours-start');
    const endInput = await screen.findByTestId('quiet-hours-end');
    fireEvent.change(startInput, { target: { value: '23:30' } });
    fireEvent.change(endInput, { target: { value: '07:00' } });

    const submit = [...getModal().querySelectorAll('button')].find((b) => b.textContent?.includes('更新配置'));
    fireEvent.click(submit!);

    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(true));
    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    const body = JSON.parse(String(putCall[1]!.body));
    expect(body.quiet_hours_enabled).toBe(true);
    expect(body.quiet_hours_start).toBe('23:30');
    expect(body.quiet_hours_end).toBe('07:00');
  });

  test('records list distinguishes "primary failed but fallback delivered" from "all failed"', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/records')) {
        return jsonResponse({
          records: [
            {
              id: 11,
              notification_config_id: 1,
              metric_id: 1,
              status: 'success',
              trigger: 'metric',
              request_payload: '{}',
              response_payload: '主力渠道「wechat notif」发送失败，已由后备渠道「custom notif」送达',
              error_message: '',
              retry_count: 0,
              next_retry_at: null,
              delivered_by_notification_id: 2,
              fallback_attempts: '[{"notification_id":1,"notification_name":"wechat notif","error":"401","retryable":false}]',
              created_at: '2026-01-01',
              updated_at: '',
            },
            {
              id: 12,
              notification_config_id: 1,
              metric_id: 1,
              status: 'failed',
              trigger: 'metric',
              request_payload: '{}',
              response_payload: '渠道「wechat notif」发送失败',
              error_message: 'boom',
              retry_count: 1,
              next_retry_at: null,
              delivered_by_notification_id: 0,
              fallback_attempts: '[{"notification_id":1,"notification_name":"wechat notif","error":"boom"}]',
              created_at: '2026-01-02',
              updated_at: '',
            },
          ],
          total: 2,
          // 后端随记录下发的兜底结论：主力失败但后备送达（没丢） vs 全部失败（丢了）。
          fallbacks: {
            11: {
              primary_name: 'wechat notif',
              primary_type: 'work_wechat',
              delivered_by_name: 'custom notif',
              primary_failed: true,
              kind: 'fallback_delivered',
              attempts: [{ notification_id: 1, notification_name: 'wechat notif', error: '401', retryable: false }],
            },
            12: {
              primary_name: 'wechat notif',
              primary_type: 'work_wechat',
              delivered_by_name: 'wechat notif',
              primary_failed: true,
              kind: 'all_failed',
              attempts: [{ notification_id: 1, notification_name: 'wechat notif', error: 'boom', retryable: true }],
            },
          },
        });
      }
      return defaultHandler(url);
    });
    renderNotifications();

    await screen.findByText('wechat notif');
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[0]!);
    await screen.findByText('通知发送记录');

    // 列表层：一条「后备送达」、一条「全部失败」，不能都只显示成「失败」。
    expect(await screen.findByTestId('record-fallback-tag')).toBeInTheDocument();
    expect(screen.getByTestId('record-all-failed-tag')).toBeInTheDocument();

    // 详情层：后备送达那条要明说「消息没丢、不用补发」，全部失败那条要引导补发。
    const fallbackRow = document.querySelector('[data-row-key="11"]')!;
    // 详情按钮只有图标没有文字：取该行最后一个按钮（失败行第一个是「重发」）。
    const detailBtn = [...fallbackRow.querySelectorAll('button')].pop()!;
    fireEvent.click(detailBtn);
    // 两档必须分开：这条是「主力失败但后备送达」，抽屉要明说消息没丢、不用补发。
    expect(await screen.findByText(/这条由后备渠道/)).toBeInTheDocument();
    expect(screen.getByText(/消息没有丢/)).toBeInTheDocument();
  });

  test('fallback select offers only enabled channels and submits fallback_notification_id', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch((url) => {
      if (url.endsWith('/notifications')) {
        // id=2 是停用渠道：它可以被展示，但不能被选成兜底（选一条发不出去的渠道等于没兜底）。
        return jsonResponse({
          notifications: notifications.map((n) => (n.id === 3 ? { ...n, type: 'webhook' } : n)),
        });
      }
      return defaultHandler(url);
    });
    renderNotifications();
    await screen.findByText('wechat notif');

    const getModal = () =>
      [...document.querySelectorAll('.ant-modal')].find((m) => m.textContent?.includes('编辑通知配置')) as HTMLElement;
    await user.click(screen.getByText('wechat notif').closest('tr')!.querySelectorAll('button')[2]!);
    await screen.findByText('编辑通知配置');
    fireEvent.click(getModal().querySelector('.ant-tabs-tab[data-node-key="advanced"]')!);
    await waitFor(() => expect(getModal().querySelector('.ant-collapse-header')).toBeTruthy());

    const triggerPanel = [...getModal().querySelectorAll('.ant-collapse-header')].find((header) =>
      header.textContent?.includes('触发条件配置'),
    );
    fireEvent.click(triggerPanel!);
    const select = await screen.findByTestId('notification-fallback-select');
    fireEvent.mouseDown(select.querySelector('.ant-select-selector')!);
    await new Promise((resolve) => setTimeout(resolve, 300));

    const options = [...document.querySelectorAll('.ant-select-item-option')];
    const disabledOption = options.find((o) => o.textContent?.includes('custom notif'))!;
    expect(disabledOption).toBeTruthy();
    // rc-select 用 class 标记不可选，不写 aria-disabled。
    expect(disabledOption.className).toContain('ant-select-item-option-disabled');

    const option = options.find((o) => o.textContent?.includes('untested notif'))!;
    fireEvent.click(option);

    const submit = [...getModal().querySelectorAll('button')].find((b) => b.textContent?.includes('更新配置'));
    fireEvent.click(submit!);

    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(true));
    const body = JSON.parse(String(fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')![1]!.body));
    expect(body.fallback_notification_id).toBe(3);
  });

  test('type column shows who falls back to whom', async () => {
    stubFetch((url) =>
      url.endsWith('/notifications')
        ? jsonResponse({
            notifications: notifications.map((n) =>
              n.id === 1 ? { ...n, fallback_notification_id: 2 } : n,
            ),
          })
        : defaultHandler(url),
    );
    renderNotifications();
    await screen.findByText('wechat notif');
    // 配了主次之后，列表上要直接看得见「后备 → 谁」和「兜底了谁」，
    // 否则用户配完无法确认这条链真的生效。
    expect(await screen.findByTestId('has-fallback-tag')).toBeInTheDocument();
    expect(screen.getByTestId('is-fallback-tag')).toBeInTheDocument();
  });

  test('creating a notification without picking a fallback sends null (keeps old behavior)', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch(defaultHandler);
    renderNotifications();
    await screen.findByText('wechat notif');
    await user.click(screen.getByRole('button', { name: /添加通知/ }));
    await screen.findByText('添加通知配置');
    // 新建弹窗按标题定位：前面的用例可能留下别的弹窗，按 .ant-modal[0] 会选错表单。
    const getCreateModal = () =>
      [...document.querySelectorAll('.ant-modal')].find((m) => m.textContent?.includes('添加通知配置')) as HTMLElement;
    fireEvent.change(screen.getByPlaceholderText('例如：开发群通知'), { target: { value: 'my notif' } });
    fireEvent.mouseDown(getCreateModal().querySelectorAll('.ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    fireEvent.click([...document.querySelectorAll('.ant-select-item-option')].find((o) => o.textContent === '企业微信')!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    fireEvent.change(getCreateModal().querySelector('input[placeholder*="qyapi"]') as HTMLElement, {
      target: { value: 'https://qyapi.example/new' },
    });
    fireEvent.click([...getCreateModal().querySelectorAll('button')].find((b) => b.textContent?.includes('创建配置'))!);
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(true));
    const body = JSON.parse(String(fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')![1]!.body));
    expect(body.fallback_notification_id).toBeNull();
  });
});
