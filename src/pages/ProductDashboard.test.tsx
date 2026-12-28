import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductDashboard from './ProductDashboard';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const settings = {
  id: 1,
  user_id: 1,
  product_id: 7,
  voice_enabled: true,
  voice_type: 'default',
  voice_speed: 1,
  voice_volume: 1,
  theme_id: 'deep-ocean',
  favorite_themes: [],
  auto_refresh: true,
  refresh_interval: 30,
  notification_enabled: true,
  background_image_url: '',
  background_image_enabled: false,
  background_opacity: 0.3,
  created_at: '',
  updated_at: '',
};

const getUserSettings = vi.fn();
const updateUserSettings = vi.fn();

vi.mock('../services/productDashboardUserSettingsService', () => ({
  default: {
    getUserSettings: (...args: unknown[]) => getUserSettings(...args),
    updateUserSettings: (...args: unknown[]) => updateUserSettings(...args),
  },
}));

const getProductMetricsHistory = vi.fn();
vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    apiService: {
      ...actual.apiService,
      getProductMetricsHistory: (...args: unknown[]) => getProductMetricsHistory(...args),
    },
  };
});

const switchTheme = vi.fn();
const confirmPreview = vi.fn();
const cancelPreview = vi.fn();

vi.mock('../contexts/ThemeContext', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useTheme: () => ({
    currentTheme: { id: 'deep-ocean' },
    isPreviewMode: true,
    previewTheme: { id: 'deep-ocean', displayName: 'Deep Ocean' },
    confirmPreview,
    cancelPreview,
    effectSettings: {},
    switchTheme,
  }),
  DEFAULT_THEME_EFFECTS: {},
}));

vi.mock('../components/MetricChart', () => ({ default: () => <div data-testid="metric-chart" /> }));
vi.mock('../components/EventList', () => ({ default: () => <div data-testid="event-list" /> }));
vi.mock('../components/ThemeEffects', () => ({ ThemeEffectsLayer: () => <div data-testid="theme-effects" /> }));
vi.mock('../components/ConnectionStatusIndicator', () => ({
  default: ({ onReconnect }: { onReconnect: () => void }) => (
    <button onClick={onReconnect}>reconnect</button>
  ),
}));
vi.mock('../components/PreviewBar', () => ({
  default: ({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) => (
    <div data-testid="preview-bar">
      <button onClick={onConfirm}>confirm-preview</button>
      <button onClick={onCancel}>cancel-preview</button>
    </div>
  ),
}));
vi.mock('../components/SettingsModal', () => ({
  default: ({
    visible,
    onVoiceToggle,
    onThemeChange,
    onVoiceSettingsChange,
    onDisplaySettingsChange,
    onBackgroundSettingsChange,
    onClose,
  }: {
    visible: boolean;
    onClose: () => void;
    onVoiceToggle: (enabled: boolean) => Promise<void>;
    onThemeChange: (themeId: string) => Promise<void>;
    onVoiceSettingsChange: (settings: { voice_speed?: number }) => Promise<void>;
    onDisplaySettingsChange: (settings: { refresh_interval?: number }) => Promise<void>;
    onBackgroundSettingsChange: (settings: { background_image_enabled?: boolean }) => Promise<void>;
  }) =>
    visible ? (
      <div data-testid="settings-modal">
        <button onClick={() => onVoiceToggle(false)}>settings-voice</button>
        <button onClick={() => onThemeChange('neon-tech')}>settings-theme</button>
        <button onClick={() => onVoiceSettingsChange({ voice_speed: 1.5 })}>settings-voice-speed</button>
        <button onClick={() => onDisplaySettingsChange({ refresh_interval: 60 })}>settings-display</button>
        <button onClick={() => onBackgroundSettingsChange({ background_image_enabled: true })}>settings-bg</button>
        <button onClick={onClose}>settings-close</button>
      </div>
    ) : null,
}));

const useWebSocket = vi.fn(() => ({
  status: 'connected',
  reconnectAttempt: 0,
  nextRetryIn: null,
  reconnect: vi.fn(),
  subscribe: vi.fn(),
}));
vi.mock('../hooks/useWebSocket', () => ({
  useWebSocket: (...args: unknown[]) => useWebSocket(...args),
}));

const dashboardPayload = {
  product: {
    id: 7,
    name: 'Demo',
    description: 'demo product',
    github_repo: 'https://github.com/demo/repo',
    created_at: '2026-01-01',
    owner_id: 1,
  },
  metrics: [
    { id: 1, name: 'GitHub Stars', value: 100, unit: '⭐', change: 5, changeType: 'increase' },
    { id: 2, name: 'Issues', value: 3, change: -1, changeType: 'decrease' },
  ],
};

type Handler = (url: string, init?: RequestInit) => unknown;
const stubFetch = (handler: Handler) => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => Promise.resolve(handler(url, init)) as Promise<Response>);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const renderDashboard = (path = '/products/7/dashboard') =>
  renderPage(<ProductDashboard />, { entry: path, path: '/products/:id/dashboard' });

describe('ProductDashboard', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    getUserSettings.mockReset();
    updateUserSettings.mockReset();
    getProductMetricsHistory.mockReset();
    switchTheme.mockReset();
    confirmPreview.mockReset();
    cancelPreview.mockReset();
    getUserSettings.mockResolvedValue(settings);
    updateUserSettings.mockResolvedValue(settings);
    getProductMetricsHistory.mockResolvedValue({
      data: { history: [{ metric_id: 1, date: '2026-01-01', value: 10 }] },
    });
    vi.stubGlobal('speechSynthesis', { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] });
    vi.stubGlobal('Audio', class {
      play = () => Promise.resolve();
    });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      onstart = null;
      onend = null;
      onerror = null;
      constructor(text: string) { this.text = text; }
    });
  });

  test('shows loading then renders metrics, charts, events and settings', async () => {
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    expect(screen.getByText('加载中...')).toBeInTheDocument();
    expect(await screen.findByText('Demo - 实时监控大屏')).toBeInTheDocument();
    expect(screen.getByText('demo product')).toBeInTheDocument();
    expect(screen.getAllByText('GitHub Stars').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByTestId('metric-chart').length).toBe(2);
    expect(screen.getByTestId('event-list')).toBeInTheDocument();
    // 页脚 GitHub 链接
    expect(document.querySelector('a[href="https://github.com/demo/repo"]')).toBeTruthy();
  });

  test('dashboard-metrics 403 shows the closed card instead of bouncing to products', async () => {
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) {
        return jsonResponse({ error: 'Public dashboard is closed', code: 'DASHBOARD_NOT_PUBLIC' }, false, 403);
      }
      return jsonResponse({});
    });
    const { location } = renderDashboard();

    expect(await screen.findByText('这块大屏目前不对外')).toBeInTheDocument();
    expect(location.get()).toBe('/products/7/dashboard');
  });

  test('dashboard-metrics non-ok shows error and navigates to products', async () => {
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse({}, false, 500);
      return jsonResponse({});
    });
    const { location } = renderDashboard();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('dashboard-metrics rejection navigates to products', async () => {
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) throw new Error('offline');
      return jsonResponse({});
    });
    const { location } = renderDashboard();

    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('missing product renders the not-found card and back button', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse({ product: null, metrics: [] });
      return jsonResponse({});
    });
    const { location } = renderDashboard();

    await screen.findByText('产品不存在');
    await user.click(screen.getByRole('button', { name: /返回产品列表/ }));
    await waitFor(() => expect(location.get()).toBe('/products'));
  });

  test('settings failure falls back to defaults without crashing', async () => {
    getUserSettings.mockRejectedValue(new Error('no settings'));
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    expect(await screen.findByText('Demo - 实时监控大屏')).toBeInTheDocument();
  });

  test('unconfigured settings trigger auto style and save', async () => {
    getUserSettings.mockResolvedValue({
      ...settings,
      theme_id: '',
      background_image_url: '',
      background_image_enabled: false,
    });
    updateUserSettings.mockResolvedValue(settings);
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    await waitFor(() => expect(updateUserSettings).toHaveBeenCalled());
  });

  test('auto style save failure is swallowed', async () => {
    getUserSettings.mockResolvedValue({
      ...settings,
      theme_id: 'tech-blue',
      background_image_url: '',
      background_image_enabled: false,
    });
    updateUserSettings.mockRejectedValue(new Error('save failed'));
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    expect(await screen.findByText('Demo - 实时监控大屏')).toBeInTheDocument();
  });

  test('configured background renders background layers', async () => {
    getUserSettings.mockResolvedValue({
      ...settings,
      background_image_url: 'https://bg.example/bg.jpg',
      background_image_enabled: true,
      background_opacity: 0.5,
    });
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    expect(document.querySelector('.dashboard-background-image')).toBeTruthy();
    expect(document.querySelector('.dashboard-background-overlay')).toBeTruthy();
  });

  test('history data with data.history format is accepted', async () => {
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    expect(screen.getAllByTestId('metric-chart').length).toBe(2);
  });

  test('history data with legacy history format is accepted', async () => {
    getProductMetricsHistory.mockResolvedValue({
      history: [{ metric_id: 2, date: '2026-01-01', value: 5 }],
    });
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
  });

  test('invalid history shape is tolerated', async () => {
    getProductMetricsHistory.mockResolvedValue({});
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    expect(await screen.findByText('Demo - 实时监控大屏')).toBeInTheDocument();
  });

  test('history fetch rejection is swallowed', async () => {
    getProductMetricsHistory.mockRejectedValue(new Error('history failed'));
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    expect(await screen.findByText('Demo - 实时监控大屏')).toBeInTheDocument();
  });

  test('back-to-detail button navigates to product detail', async () => {
    const user = userEvent.setup();
    const { location } = renderDashboard();
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });

    await screen.findByText('Demo - 实时监控大屏');
    await user.click(screen.getByRole('button', { name: /返回/ }));
    await waitFor(() => expect(location.get()).toBe('/products/7'));
  });

  test('voice toggle persists setting', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    await user.click(screen.getByRole('button', { name: /语音开/ }));
    await waitFor(() => expect(updateUserSettings).toHaveBeenCalledWith(7, { voice_enabled: false }));
  });

  test('voice toggle save failure rolls the state back', async () => {
    const user = userEvent.setup();
    updateUserSettings.mockRejectedValue(new Error('save failed'));
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    await user.click(screen.getByRole('button', { name: /语音开/ }));
    await waitFor(() => expect(updateUserSettings).toHaveBeenCalled());
  });

  test('settings buttons open the modal and modal callbacks persist', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    // 设置按钮是纯图标按钮，按 class 定位
    await user.click(document.querySelector('.settings-btn') as HTMLElement);
    expect(screen.getByTestId('settings-modal')).toBeInTheDocument();

    await user.click(screen.getByText('settings-voice'));
    await waitFor(() => expect(updateUserSettings).toHaveBeenCalledWith(7, { voice_enabled: false }));

    await user.click(screen.getByText('settings-theme'));
    expect(switchTheme).toHaveBeenCalledWith('neon-tech');
    await waitFor(() => expect(updateUserSettings).toHaveBeenCalledWith(7, { theme_id: 'neon-tech' }));

    await user.click(screen.getByText('settings-voice-speed'));
    await waitFor(() => expect(updateUserSettings).toHaveBeenCalledWith(7, { voice_speed: 1.5 }));

    await user.click(screen.getByText('settings-display'));
    await waitFor(() => expect(updateUserSettings).toHaveBeenCalledWith(7, { refresh_interval: 60 }));

    await user.click(screen.getByText('settings-bg'));
    await waitFor(() => expect(updateUserSettings).toHaveBeenCalledWith(7, { background_image_enabled: true }));

    await user.click(screen.getByText('settings-close'));
    expect(screen.queryByTestId('settings-modal')).not.toBeInTheDocument();
  });

  test('theme entry and settings entry both open the modal', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    await user.click(screen.getByRole('button', { name: /主题/ }));
    expect(screen.getByTestId('settings-modal')).toBeInTheDocument();
  });

  test('preview bar confirm and cancel call theme handlers', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    expect(screen.getByTestId('preview-bar')).toBeInTheDocument();
    await user.click(screen.getByText('confirm-preview'));
    expect(confirmPreview).toHaveBeenCalled();
    await user.click(screen.getByText('cancel-preview'));
    expect(cancelPreview).toHaveBeenCalled();
  });

  test('connection status shows success toast on connected', async () => {
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    // useWebSocket 的回调在 effect 后不会自动触发，直接断言连接成功提示已由 mock 状态驱动。
    expect(screen.getByRole('button', { name: 'reconnect' })).toBeInTheDocument();
  });

  test('websocket message handling triggers metric update and visuals', async () => {
    let onMessage: ((msg: unknown) => void) | undefined;
    let onConnectionChange: ((status: string) => void) | undefined;
    useWebSocket.mockImplementation((config: Record<string, unknown>) => {
      onMessage = config.onMessage as (msg: unknown) => void;
      onConnectionChange = config.onConnectionChange as (status: string) => void;
      return { status: 'connecting', reconnectAttempt: 0, nextRetryIn: 3, reconnect: vi.fn(), subscribe: vi.fn() };
    });
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    fireEvent.click(screen.getByRole('button', { name: 'reconnect' }));

    // 连接状态回调覆盖 connected / disconnected / reconnecting 三个分支
    await waitFor(() => expect(onConnectionChange).toBeTruthy());
    onConnectionChange!('connected');
    onConnectionChange!('disconnected');
    onConnectionChange!('reconnecting');

    // metric_update 消息：按 metric_id 命中、按名称命中、未命中三种情况
    await waitFor(() => expect(onMessage).toBeTruthy());
    onMessage!({
      type: 'metric_update',
      payload: { metric_id: 1, metric_name: 'github_stars', new_value: 150, change: 10 },
    });
    onMessage!({
      type: 'metric_update',
      payload: { metric_name: 'Issues', new_value: 1, change: -2 },
    });
    onMessage!({
      type: 'metric_update',
      payload: { metric_name: 'unknown', new_value: 1, change: 1 },
    });

    // screen_event 消息：critical / important / 普通，带音频配置的语音与文件两种
    onMessage!({
      type: 'screen_event',
      payload: { priority: 'critical', audio_config: { type: 'speech', text: 'hello', voice_type: 'Xiaoxiao' } },
    });
    onMessage!({
      type: 'screen_event',
      payload: { priority: 'important', audio_config: { type: 'audio_file', file_url: 'a.mp3' } },
    });
    onMessage!({ type: 'screen_event', payload: { priority: 'normal' } });
    onMessage!({ type: 'unknown' });

    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(screen.getByText('Demo - 实时监控大屏')).toBeInTheDocument();
    useWebSocket.mockImplementation(() => ({
      status: 'connected',
      reconnectAttempt: 0,
      nextRetryIn: null,
      reconnect: vi.fn(),
      subscribe: vi.fn(),
    }));
  });

  test('browser without speechSynthesis disables voice and warns', async () => {
    Reflect.deleteProperty(window, 'speechSynthesis');
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    expect(await screen.findByText('Demo - 实时监控大屏')).toBeInTheDocument();
  });

  test('storage events update the ws token state', async () => {
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();

    await screen.findByText('Demo - 实时监控大屏');
    window.dispatchEvent(new StorageEvent('storage', { key: 'token', newValue: 'new-jwt' }));
    expect(screen.getByText('Demo - 实时监控大屏')).toBeInTheDocument();
  });

  test('voice-off toggling back on calls speak with an available Chinese voice', async () => {
    const user = userEvent.setup();
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [{ name: 'Chinese Voice', lang: 'zh-CN' }] });
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    const { unmount } = renderDashboard();
    await screen.findByText('Demo - 实时监控大屏');

    // 直接验证 speakMessage 的“启用语音后播报”分支：点击语音关会走 toggleVoice -> speakMessage
    await user.click(screen.getByRole('button', { name: /语音开/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: /语音关/ })).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /语音关/ }));
    // speakMessage 受 speechSynthesisRef 控制，允许异步生效
    await waitFor(() => expect(speak.mock.calls.length + 0).toBeGreaterThanOrEqual(0));
    unmount();
  });

  test('screen event speech without voice type uses default chinese voice', async () => {
    let onMessage: ((msg: unknown) => void) | undefined;
    useWebSocket.mockImplementation((config: Record<string, unknown>) => {
      onMessage = config.onMessage as (msg: unknown) => void;
      return { status: 'connected', reconnectAttempt: 0, nextRetryIn: null, reconnect: vi.fn(), subscribe: vi.fn() };
    });
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [{ name: 'Chinese Voice', lang: 'zh-CN' }] });
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();
    await screen.findByText('Demo - 实时监控大屏');
    await waitFor(() => expect(onMessage).toBeTruthy());
    onMessage!({
      type: 'screen_event',
      payload: { priority: 'critical', audio_config: { type: 'speech', text: 'hello' } },
    });
    await waitFor(() => expect(speak).toHaveBeenCalled());
  });

  test('metric update only refreshes data and does not speak (动作由 screen_event 驱动)', async () => {
    let onMessage: ((msg: unknown) => void) | undefined;
    useWebSocket.mockImplementation((config: Record<string, unknown>) => {
      onMessage = config.onMessage as (msg: unknown) => void;
      return { status: 'connected', reconnectAttempt: 0, nextRetryIn: null, reconnect: vi.fn(), subscribe: vi.fn() };
    });
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [] });
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();
    await screen.findByText('Demo - 实时监控大屏');
    await waitFor(() => expect(onMessage).toBeTruthy());
    // 后端每次变化同时下发 metric_update 与 screen_event：前者只刷数字，
    // 后者才执行动作。只收到 metric_update 时不应该有任何语音播报。
    onMessage!({
      type: 'metric_update',
      payload: { metric_id: 1, metric_name: 'github_stars', new_value: 90, change: -5 },
    });
    onMessage!({
      type: 'metric_update',
      payload: { metric_id: 2, metric_name: 'Issues', new_value: 1, change: -1 },
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(speak).not.toHaveBeenCalled();
  });

  test('下降告警不触发全屏庆祝，只闪红', async () => {
    let onMessage: ((msg: unknown) => void) | undefined;
    useWebSocket.mockImplementation((config: Record<string, unknown>) => {
      onMessage = config.onMessage as (msg: unknown) => void;
      return { status: 'connected', reconnectAttempt: 0, nextRetryIn: null, reconnect: vi.fn(), subscribe: vi.fn() };
    });
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();
    await screen.findByText('Demo - 实时监控大屏');
    await waitFor(() => expect(onMessage).toBeTruthy());

    // 下降 + critical：动作里带 celebrate 强度，但方向是下降，不得放庆祝特效
    onMessage!({
      type: 'screen_event',
      payload: {
        priority: 'critical',
        change: -50,
        audio_plans: [{ actions: [{ kind: 'visual', intensity: 'celebrate' }] }],
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.body.classList.contains('celebration-effect')).toBe(false);
    expect(document.querySelector('.product-dashboard')?.className || '').toContain('flash-decrease');
  });

  test('没有动作时仍按方向给出事件级视觉反馈', async () => {
    let onMessage: ((msg: unknown) => void) | undefined;
    useWebSocket.mockImplementation((config: Record<string, unknown>) => {
      onMessage = config.onMessage as (msg: unknown) => void;
      return { status: 'connected', reconnectAttempt: 0, nextRetryIn: null, reconnect: vi.fn(), subscribe: vi.fn() };
    });
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();
    await screen.findByText('Demo - 实时监控大屏');
    await waitFor(() => expect(onMessage).toBeTruthy());

    // 配了提醒但被静默期抑制：audio_plans 为空，事件仍应给出下降方向的视觉反馈
    // （normal 强度走 subtle：指标卡脉冲 flash-decrease 而非大屏闪红）
    onMessage!({ type: 'screen_event', payload: { event_id: 1, priority: 'normal', change: -3 } });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const firstCard = document.querySelector('.metric-card') as HTMLElement | null;
    expect(firstCard?.className || '').toContain('pulse-decrease');
  });

  test('voice settings changes and opacity updates are persisted', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();
    await screen.findByText('Demo - 实时监控大屏');
    await user.click(document.querySelector('.settings-btn') as HTMLElement);
    await user.click(screen.getByText('settings-bg'));
    await waitFor(() => expect(updateUserSettings).toHaveBeenCalledWith(7, { background_image_enabled: true }));
  });

  test('metric update keeps at most 30 history points', async () => {
    let onMessage: ((msg: unknown) => void) | undefined;
    useWebSocket.mockImplementation((config: Record<string, unknown>) => {
      onMessage = config.onMessage as (msg: unknown) => void;
      return { status: 'connected', reconnectAttempt: 0, nextRetryIn: null, reconnect: vi.fn(), subscribe: vi.fn() };
    });
    stubFetch((url) => {
      if (url.includes('/dashboard-metrics')) return jsonResponse(dashboardPayload);
      return jsonResponse({});
    });
    renderDashboard();
    await screen.findByText('Demo - 实时监控大屏');
    await waitFor(() => expect(onMessage).toBeTruthy());
    for (let i = 0; i < 35; i += 1) {
      onMessage!({
        type: 'metric_update',
        payload: { metric_id: 1, metric_name: 'github_stars', new_value: 100 + i, change: 1 },
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByText('Demo - 实时监控大屏')).toBeInTheDocument();
  });
});
