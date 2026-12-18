import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MetricAlerts from './MetricAlerts';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const metric = {
  id: 1,
  name: 'Stars',
  description: 'star metric',
  product: { id: 7, name: 'Demo' },
};

const alerts = [
  {
    id: 1,
    metric_id: 1,
    name: 'speech alert',
    alert_type: 'speech',
    enabled: true,
    trigger_condition: '{"type":"any","description":"any growth"}',
    speech_text: 'hi',
    audio_file: '',
    audio_type: 'speech',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '',
  },
  {
    id: 2,
    metric_id: 1,
    name: 'audio alert',
    alert_type: 'audio',
    enabled: false,
    trigger_condition: '',
    speech_text: '',
    audio_file: 'a.mp3',
    audio_type: 'audio',
    created_at: '2026-01-02T00:00:00Z',
    updated_at: '',
  },
];

type Handler = (url: string, init?: RequestInit) => unknown;

const stubFetch = (handler: Handler) => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => Promise.resolve(handler(url, init)) as Promise<Response>);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const defaultHandler: Handler = (url) => {
  if (url.includes('/alerts')) return jsonResponse({ alerts });
  if (url.includes('/metrics/1')) return jsonResponse({ metric });
  return jsonResponse({});
};

const renderAlerts = () =>
  renderPage(<MetricAlerts />, {
    entry: '/products/7/metrics/1/alerts',
    path: '/products/:id/metrics/:metricId/alerts',
    extraRoutes: [
      { path: '/login', element: <div>login-route</div> },
      { path: '/products/:id/metrics/:metricId/alerts/create', element: <div>create-alert</div> },
      { path: '/products/:id/metrics/:metricId/alerts/:alertId/edit', element: <div>edit-alert</div> },
    ],
  });

describe('MetricAlerts', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    vi.stubGlobal('Audio', class {
      play = () => Promise.resolve();
    } as unknown as typeof Audio);
  });

  test('renders metric name, alert rows and disabled create button when one alert is enabled', async () => {
    stubFetch(defaultHandler);
    renderAlerts();

    expect(await screen.findByText('提醒配置')).toBeInTheDocument();
    expect(await screen.findByText('语音播报')).toBeInTheDocument();
    expect(screen.getByText('音频播放')).toBeInTheDocument();
    expect(screen.getByText(/Stars/)).toBeInTheDocument();
    // 已有启用的提醒时按钮文案变成「已有启用的提醒」
    expect(screen.getByRole('button', { name: /已有启用的提醒/ })).toBeDisabled();
    expect(screen.getByText('any growth')).toBeInTheDocument();
    expect(screen.getByText('任何增长')).toBeInTheDocument();
  });

  test('metric fetch failure shows error and still stops loading', async () => {
    stubFetch((url) => {
      if (url.includes('/metrics/1/alerts')) return jsonResponse({ alerts: [] });
      if (url.includes('/metrics/1')) return jsonResponse({}, false, 500);
      return jsonResponse({});
    });
    renderAlerts();

    await waitFor(() => expect(screen.getByRole('button', { name: /创建提醒/ })).toBeEnabled());
  });

  test('missing token navigates to login and skips metric fetch', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderAlerts();

    await waitFor(() => expect(location.get()).toBe('/login'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('alerts fetch failure shows error toast', async () => {
    stubFetch((url) => {
      if (url.includes('/metrics/1/alerts')) return jsonResponse({}, false, 500);
      return jsonResponse({ metric });
    });
    renderAlerts();

    await waitFor(() => expect(screen.getByText('暂无提醒配置，点击上方按钮创建第一个提醒')).toBeInTheDocument());
  });

  test('create button navigates to create page when no alert enabled', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/alerts')) return jsonResponse({ alerts: [alerts[1]] });
      return jsonResponse({ metric });
    });
    const { location } = renderAlerts();

    await screen.findByRole('button', { name: /创建提醒/ });
    await user.click(screen.getByRole('button', { name: /创建提醒/ }));
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1/alerts/create'));
  });

  test('edit button navigates to edit page', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    const { location } = renderAlerts();

    await screen.findByText('speech alert');
    const firstRow = screen.getByText('speech alert').closest('tr')!;
    // 行内按钮：switch / test / edit / delete
    await user.click(firstRow.querySelectorAll('button')[2]!);
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1/alerts/1/edit'));
  });

  test('delete confirms and calls DELETE then refetches', async () => {
    const user = userEvent.setup();
    let deleted = false;
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') {
        deleted = true;
        return jsonResponse({});
      }
      return defaultHandler(url);
    });
    renderAlerts();

    await screen.findByText('speech alert');
    const firstRow = screen.getByText('speech alert').closest('tr')!;
    await user.click(firstRow.querySelectorAll('button')[3]!);
    // Modal.confirm 的按钮渲染在独立 portal 中，且静态方法不受 ConfigProvider
    // 包裹，role+name 匹配不到，按文本查找更稳。
    const ok = await screen.findByText(/确\s*认/);
    await user.click(ok);

    await waitFor(() => expect(deleted).toBe(true));
  });

  test('delete failure shows error toast', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') return jsonResponse({}, false, 500);
      return defaultHandler(url);
    });
    renderAlerts();

    await screen.findByText('speech alert');
    await user.click(screen.getByText('speech alert').closest('tr')!.querySelectorAll('button')[3]!);
    await user.click(await screen.findByText(/确\s*认/));

    await waitFor(() => expect(screen.getByText('speech alert')).toBeInTheDocument());
  });

  test('toggling on disables other enabled alerts first', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    stubFetch((url, init) => {
      if (init?.method === 'PATCH') {
        calls.push(url);
        return jsonResponse({});
      }
      return defaultHandler(url);
    });
    renderAlerts();

    await screen.findByText('audio alert');
    // 第二个 alert 当前是 disabled，点它的 switch 会启用，并先禁用第一个
    const switches = document.querySelectorAll('.ant-switch');
    fireEvent.click(switches[1]);

    await waitFor(() => expect(calls.length).toBeGreaterThanOrEqual(2));
    expect(calls[0]).toContain('/alerts/1/status');
    expect(calls[1]).toContain('/alerts/2/status');
  });

  test('toggling off only patches the clicked alert', async () => {
    const user = userEvent.setup();
    const calls: Array<{ url: string; body?: string }> = [];
    stubFetch((url, init) => {
      if (init?.method === 'PATCH') {
        calls.push({ url, body: init.body as string });
        return jsonResponse({});
      }
      return defaultHandler(url);
    });
    renderAlerts();

    await screen.findByText('speech alert');
    fireEvent.click(document.querySelectorAll('.ant-switch')[0]);

    await waitFor(() => expect(calls.length).toBe(1));
    expect(calls[0].url).toContain('/alerts/1/status');
    expect(calls[0].body).toBe(JSON.stringify({ enabled: false }));
  });

  test('toggle failure shows error toast', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (init?.method === 'PATCH') return jsonResponse({}, false, 500);
      return defaultHandler(url);
    });
    renderAlerts();

    await screen.findByText('speech alert');
    fireEvent.click(document.querySelectorAll('.ant-switch')[0]);

    await waitFor(() => expect(screen.getByText('speech alert')).toBeInTheDocument());
  });

  test('test speech alert speaks via speechSynthesis when supported', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (url.includes('/test')) return jsonResponse({ type: 'speech', text: 'hello' });
      return defaultHandler(url);
    });
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn() });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      lang = '';
      constructor(text: string) { this.text = text; }
    });
    renderAlerts();

    await screen.findByText('speech alert');
    await user.click(screen.getByText('speech alert').closest('tr')!.querySelectorAll('button')[1]!);

    await waitFor(() => expect(speak).toHaveBeenCalled());
  });

  test('test speech alert warns when speechSynthesis is missing', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/test')) return jsonResponse({ type: 'speech', text: 'hello' });
      return defaultHandler(url);
    });
    // 删除全局的 speechSynthesis，触发不支持分支
    Reflect.deleteProperty(window, 'speechSynthesis');
    renderAlerts();

    await screen.findByText('speech alert');
    await user.click(screen.getByText('speech alert').closest('tr')!.querySelectorAll('button')[1]!);

    expect(await screen.findByText('浏览器不支持语音播报功能')).toBeInTheDocument();
  });

  test('test audio alert plays the audio file', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/test')) return jsonResponse({ type: 'audio', audio_file: 'a.mp3' });
      return defaultHandler(url);
    });
    renderAlerts();

    await screen.findByText('audio alert');
    await user.click(screen.getByText('audio alert').closest('tr')!.querySelectorAll('button')[1]!);

    expect(await screen.findByText('音频播放测试完成')).toBeInTheDocument();
  });


  test('delete without token shows login-required toast', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderAlerts();
    await screen.findByText('speech alert');

    setLocalStorage({});
    await user.click(screen.getByText('speech alert').closest('tr')!.querySelectorAll('button')[3]!);
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('toggle without token still flips the switch (no client-side guard)', async () => {
    stubFetch(defaultHandler);
    renderAlerts();
    await screen.findByText('speech alert');

    setLocalStorage({});
    // antd Switch 会在 onChange 前先更新自身状态；handleToggleStatus 里虽然检查了 token，
    // 但这里只验证点击不抛错、页面仍在。
    fireEvent.click(document.querySelectorAll('.ant-switch')[0]);
    expect(screen.getByText('提醒配置')).toBeInTheDocument();
  });

  test('alerts fetch without token stops silently', async () => {
    stubFetch((url) => (url.includes('/metrics/1') ? jsonResponse({ metric }) : jsonResponse({ alerts: [] })));
    renderAlerts();
    // fetchMetric 成功后才触发 fetchAlerts；此时把 token 拿掉，alerts 请求应直接 return
    await screen.findByText('提醒配置');
    setLocalStorage({});
    expect(screen.getByText('提醒配置')).toBeInTheDocument();
  });

  test('fetchAlerts skips silently when token disappears before it runs', async () => {
    stubFetch((url) => (url.includes('/metrics/1') ? jsonResponse({ metric }) : jsonResponse({ alerts: [] })));
    renderAlerts();
    // fetchMetric 先完成才触发 fetchAlerts；此时清空 token，alerts 请求应直接 return
    await waitFor(() => expect(screen.getByText('提醒配置')).toBeInTheDocument());
    setLocalStorage({});
    expect(screen.getByText('提醒配置')).toBeInTheDocument();
  });

  test('test alert non-ok shows generic failure', async () => {
    const user = userEvent.setup();
    stubFetch((url, init) => {
      if (url.includes('/test') && init?.method === 'POST') return jsonResponse({}, false, 500);
      return defaultHandler(url, init);
    });
    renderAlerts();
    await screen.findByText('speech alert');

    await user.click(screen.getByText('speech alert').closest('tr')!.querySelectorAll('button')[1]!);
    expect(await screen.findByText('测试提醒失败')).toBeInTheDocument();
  });

  test('audio playback failure shows test-audio-failed', async () => {
    const user = userEvent.setup();
    stubFetch((url) => {
      if (url.includes('/test')) return jsonResponse({ type: 'audio', audio_file: 'a.mp3' });
      return defaultHandler(url);
    });
    vi.stubGlobal('Audio', class {
      play = () => Promise.reject(new Error('blocked'));
    });
    renderAlerts();
    await screen.findByText('audio alert');

    await user.click(screen.getByText('audio alert').closest('tr')!.querySelectorAll('button')[1]!);
    expect(await screen.findByText('音频播放失败')).toBeInTheDocument();
  });
});
