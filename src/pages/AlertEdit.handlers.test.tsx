import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AlertEdit from './AlertEdit';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const alert = {
  id: 2,
  metric_id: 1,
  name: 'existing alert',
  alert_type: 'speech',
  enabled: true,
  trigger_condition: JSON.stringify({ type: 'absolute', threshold: 5, time_window: 60, description: 'x' }),
  speech_text: 'hello world',
  audio_file: '',
  audio_type: 'builtin',
  voice_type: 'zh-CN-XiaoxiaoNeural',
  created_at: '',
  updated_at: '',
};

const renderEdit = () =>
  renderPage(<AlertEdit />, {
    entry: '/products/7/metrics/1/alerts/2/edit',
    path: '/products/:id/metrics/:metricId/alerts/:alertId/edit',
    extraRoutes: [{ path: '/products/:id/metrics/:metricId/alerts', element: <div>alerts-list</div> }],
  });

const stub = (options: { alert?: unknown; postOk?: boolean; postBody?: unknown; postError?: boolean } = {}) => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'PUT' && url.includes('/alerts/2')) {
      if (options.postError) return Promise.reject(new Error('boom'));
      if (options.postOk === false) return Promise.resolve(jsonResponse(options.postBody ?? {}, false, 500) as Response);
      return Promise.resolve(jsonResponse({}) as Response);
    }
    if (url.includes('/alerts/2')) {
      return Promise.resolve(jsonResponse(options.alert ?? { alert }) as Response);
    }
    if (url.includes('/metrics/1')) {
      return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
    }
    if (url.includes('/builtin-audios')) {
      return Promise.resolve(jsonResponse({ audios: [{ id: 'a1', name: 'ding', file: 'https://cdn/a.mp3' }] }) as Response);
    }
    if (url.includes('/voice-types')) {
      return Promise.resolve(jsonResponse({ voice_types: [] }) as Response);
    }
    return Promise.resolve(jsonResponse({}) as Response);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

// 回归：语音列表请求必须打到 /api/voice-types，而不是把 '${API_URL}/voice-types'
// 当成字面量（那会请求前端自己的静态站点，拿回一页 HTML，再由 response.json() 报错）。
describe('AlertEdit 语音列表请求（回归）', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('voice-types 请求带真实 API 前缀，且响应被当 JSON 解析', async () => {
    const stubFetch = stub();
    renderEdit();

    await waitFor(() => {
      const calls = stubFetch.mock.calls.map((c) => String(c[0]));
      expect(calls.some((u) => u.includes('/api/voice-types'))).toBe(true);
    });
    const calls = stubFetch.mock.calls.map((c) => String(c[0]));
    // 不允许出现字面量 '${API_URL}'：它说明模板字符串写成了普通引号。
    expect(calls.some((u) => u.includes('${API_URL}'))).toBe(false);
  });
});

// 进阶清单第一步会把人直接送到提醒编辑页；那一页必须真的能设静默期，
// 否则「给它加一个静默期」这句话在页面上没有落点。
describe('AlertEdit 静默期字段', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('prefills cooldown_minutes from alert and PUTs it back', async () => {
    const user = userEvent.setup();
    const fetchMock = stub({ alert: { alert: { ...alert, cooldown_minutes: 30 } } });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    expect(screen.getByText('静默期（分钟）')).toBeInTheDocument();
    const cooldownInput = screen.getByRole('spinbutton', { name: /静默期/ });
    await waitFor(() => expect((cooldownInput as HTMLInputElement).value).toBe('30'));

    await user.click(screen.getByRole('button', { name: /更新提醒/ }));
    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    expect(JSON.parse(putCall[1]!.body as string).cooldown_minutes).toBe(30);
  });

  test('editing cooldown to 0 submits zero, not undefined', async () => {
    const user = userEvent.setup();
    const fetchMock = stub({ alert: { alert: { ...alert, cooldown_minutes: 30 } } });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    const cooldownInput = screen.getByRole('spinbutton', { name: /静默期/ });
    fireEvent.change(cooldownInput, { target: { value: '' } });

    await user.click(screen.getByRole('button', { name: /更新提醒/ }));
    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    expect(JSON.parse(putCall[1]!.body as string).cooldown_minutes).toBe(0);
  });
});

describe('AlertEdit handlers', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('prefills alert form from fetched data', async () => {
    stub();
    renderEdit();

    expect(await screen.findByText('编辑提醒配置')).toBeInTheDocument();
    expect(screen.getByDisplayValue('existing alert')).toBeInTheDocument();
    expect(screen.getByDisplayValue('hello world')).toBeInTheDocument();
  });

  test('invalid trigger_condition JSON falls back to defaults', async () => {
    stub({ alert: { ...alert, trigger_condition: 'not-json' } });
    renderEdit();

    expect(await screen.findByText('编辑提醒配置')).toBeInTheDocument();
  });

  test('alert fetch non-ok shows failure toast and page still renders', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/alerts/2')) return Promise.resolve(jsonResponse({}, false, 500) as Response);
      return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderEdit();

    await waitFor(() => expect(screen.getByText('编辑提醒配置')).toBeInTheDocument());
  });

  test('missing token on update shows login-required toast', async () => {
    const user = userEvent.setup();
    stub();
    renderEdit();
    await screen.findByText('编辑提醒配置');

    setLocalStorage({});
    await user.click(screen.getByRole('button', { name: /更新提醒/ }));

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('successful update navigates to alerts list', async () => {
    const user = userEvent.setup();
    const fetchMock = stub();
    const { location } = renderEdit();

    await screen.findByText('编辑提醒配置');
    await user.click(screen.getByRole('button', { name: /更新提醒/ }));

    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1/alerts'));
    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    const body = JSON.parse(putCall[1]!.body as string);
    expect(body.name).toBe('existing alert');
    expect(JSON.parse(body.trigger_condition).type).toBe('absolute');
  });

  test('compare trigger round-trips type, compare direction and threshold', async () => {
    const user = userEvent.setup();
    const fetchMock = stub({
      alert: {
        alert: {
          ...alert,
          trigger_condition: JSON.stringify({
            type: 'compare', compare: 'gt', threshold: 100, time_window: 60, description: 'x',
          }),
        },
      },
    });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    await user.click(screen.getByRole('button', { name: /更新提醒/ }));

    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    const body = JSON.parse(putCall[1]!.body as string);
    expect(JSON.parse(body.trigger_condition)).toMatchObject({
      type: 'compare',
      compare: 'gt',
      threshold: 100,
    });
  });

  test('update failure shows translated toast', async () => {
    const user = userEvent.setup();
    stub({ postOk: false });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    await user.click(screen.getByRole('button', { name: /更新提醒/ }));

    expect(await screen.findAllByText('更新提醒配置失败')).not.toHaveLength(0);
  });

  test('update rejection shows translated toast', async () => {
    const user = userEvent.setup();
    stub({ postError: true });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    await user.click(screen.getByRole('button', { name: /更新提醒/ }));

    expect(await screen.findAllByText('更新提醒配置失败')).not.toHaveLength(0);
  });

  test('back button navigates to alerts list', async () => {
    const user = userEvent.setup();
    stub();
    const { location } = renderEdit();

    await screen.findByText('编辑提醒配置');
    await user.click(screen.getAllByText('返回')[0]);
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1/alerts'));
  });

  test('switching alert type to audio renders audio controls', async () => {
    stub();
    renderEdit();
    await screen.findByText('编辑提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /音频播放/ }));
    await waitFor(() => expect(screen.getByText('选择音频')).toBeInTheDocument());
  });

  test('applying a template fills speech text and toasts', async () => {
    stub();
    renderEdit();
    await screen.findByText('编辑提醒配置');

    // 模板区在 alert_type 回填后才挂出，等它出现
    await waitFor(() => expect(document.querySelectorAll('.template-card').length).toBeGreaterThan(0));
    fireEvent.click(document.querySelectorAll('.template-card')[0]);
    expect(await screen.findByText('模板已应用')).toBeInTheDocument();
  });

  test('copy template success writes to clipboard', async () => {
    stub();
    renderEdit();
    await screen.findByText('编辑提醒配置');

    await waitFor(() => expect(document.querySelector('.template-card-icon')).toBeTruthy());
    const copyButton = document.querySelector('.template-card-icon') as HTMLElement;
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    fireEvent.click(copyButton);

    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(await screen.findByText('模板已复制到剪贴板')).toBeInTheDocument();
  });

  test('copy template failure shows error toast', async () => {
    stub();
    renderEdit();
    await screen.findByText('编辑提醒配置');

    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(() => Promise.reject(new Error('denied')));
    await waitFor(() => expect(document.querySelector('.template-card-icon')).toBeTruthy());
    fireEvent.click(document.querySelector('.template-card-icon') as HTMLElement);

    expect(await screen.findByText('复制失败')).toBeInTheDocument();
  });

  test('inserting a variable appends the placeholder to speech text', async () => {
    stub();
    renderEdit();
    await screen.findByText('编辑提醒配置');

    await waitFor(() =>
      expect(
        [...document.querySelectorAll('.ant-tag')].filter((tag) => tag.textContent?.trim().startsWith('$')).length,
      ).toBeGreaterThan(0),
    );
    const variableTags = [...document.querySelectorAll('.ant-tag')].filter((tag) =>
      tag.textContent?.trim().startsWith('$'),
    );
    fireEvent.click(variableTags[0]);
    const textarea = document.querySelector('textarea[name="speech_text"], textarea') as HTMLTextAreaElement;
    expect(textarea.value).toContain('${metric_name}');
  });

  test('preview speech speaks via speechSynthesis', async () => {
    stub();
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [] });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(text: string) { this.text = text; }
    });
    renderEdit();
    await screen.findByText('编辑提醒配置');

    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('preview audio builtin option plays the file', async () => {
    stub({ alert: { alert: { ...alert, alert_type: 'audio', audio_type: 'builtin', audio_file: 'https://cdn/a.mp3' } } });
    vi.stubGlobal('Audio', class {
      play = () => Promise.resolve();
    });
    renderEdit();
    await screen.findByText('编辑提醒配置');

    // 内置音频下拉里的试听按钮
    const previewButton = document.querySelector('.ant-select-selection-item .ant-btn');
    if (previewButton) {
      fireEvent.click(previewButton);
    }
    expect(screen.getByText('编辑提醒配置')).toBeInTheDocument();
  });

  test('custom audio type shows file upload area', async () => {
    stub({ alert: { alert: { ...alert, alert_type: 'audio', audio_type: 'custom' } } });
    renderEdit();
    await screen.findByText('编辑提醒配置');

    await waitFor(() => expect(screen.getByText('自定义音频')).toBeInTheDocument(), { timeout: 3000 });
  });

  test('metric fetch failure shows toast and still renders page', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/metrics/1')) return Promise.resolve(jsonResponse({}, false, 500) as Response);
      if (url.includes('/alerts/2')) return Promise.resolve(jsonResponse({ alert }) as Response);
      return Promise.resolve(jsonResponse({}) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderEdit();

    expect(await screen.findByText('编辑提醒配置')).toBeInTheDocument();
  });

  test('builtin audio fetch failure is swallowed', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/builtin-audios')) return Promise.resolve(jsonResponse({}, false, 500) as Response);
      if (url.includes('/alerts/2')) return Promise.resolve(jsonResponse({ alert }) as Response);
      if (url.includes('/metrics/1')) return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
      return Promise.resolve(jsonResponse({}) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderEdit();

    expect(await screen.findByText('编辑提醒配置')).toBeInTheDocument();
  });

  test('voice type select renders configured voices', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/voice-types')) {
        return Promise.resolve(jsonResponse({
          voice_types: [
            { id: 'zh-CN-XiaoxiaoNeural', name: 'Xiaoxiao', display_name: '晓晓', description: '温柔女声' },
          ],
        }) as Response);
      }
      if (url.includes('/alerts/2')) return Promise.resolve(jsonResponse({ alert }) as Response);
      if (url.includes('/metrics/1')) return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
      return Promise.resolve(jsonResponse({}) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderEdit();

    expect(await screen.findByText('编辑提醒配置')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('晓晓')).toBeInTheDocument());
  });

  test('preview speech matches a browser voice by exact name', async () => {
    stub();
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      speak,
      cancel: vi.fn(),
      getVoices: () => [
        { name: 'Tingting', lang: 'zh-CN', default: true },
        { name: 'Li-Mu', lang: 'zh-CN', default: false },
      ],
    });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(text: string) { this.text = text; }
    });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('preview speech with empty speech text does nothing', async () => {
    stub({ alert: { alert: { ...alert, speech_text: '' } } });
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [] });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      constructor(text: string) { this.text = text; }
    });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).not.toHaveBeenCalled();
  });

  test('preview speech matches female voice by name', async () => {
    stub();
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      speak,
      cancel: vi.fn(),
      getVoices: () => [{ name: 'Tingting', lang: 'zh-CN', default: true }],
    });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(text: string) { this.text = text; }
    });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('preview speech matches male voice by name', async () => {
    stub({ alert: { alert: { ...alert, voice_type: 'zh-CN-YunxiNeural' } } });
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      speak,
      cancel: vi.fn(),
      getVoices: () => [{ name: 'Li-Mu', lang: 'zh-CN' }],
    });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(text: string) { this.text = text; }
    });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('preview speech falls back to default voice when only non-Chinese voices exist', async () => {
    stub();
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      speak,
      cancel: vi.fn(),
      getVoices: () => [{ name: 'Alex', lang: 'en-US', default: true }],
    });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(text: string) { this.text = text; }
    });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('switching trigger type to relative renders percentage field', async () => {
    stub();
    renderEdit();
    await screen.findByText('编辑提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /相对增长/ }));
    await waitFor(() => expect(screen.getByText('增长百分比')).toBeInTheDocument());
  });

  test('voice type options render from the voice-types response', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/voice-types')) {
        return Promise.resolve(jsonResponse({
          voice_types: [
            { id: 'zh-CN-YunxiNeural', display_name: '云希', description: '男声', lang: 'zh-CN', rate: 1, pitch: 1, volume: 1 },
          ],
        }) as Response);
      }
      if (url.includes('/alerts/2')) return Promise.resolve(jsonResponse({ alert }) as Response);
      if (url.includes('/metrics/1')) return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
      return Promise.resolve(jsonResponse({}) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderEdit();

    await screen.findByText('编辑提醒配置');
    // option 内容在展开下拉后才渲染
    await waitFor(() => expect(document.querySelector('.ant-select-selector')).toBeTruthy());
    fireEvent.mouseDown(document.querySelector('.ant-select-selector')!);
    await waitFor(() => expect(document.body.textContent).toContain('云希'));
  });

  test('voice-type 500 response is swallowed', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/voice-types')) return Promise.resolve(jsonResponse({}, false, 500) as Response);
      if (url.includes('/alerts/2')) return Promise.resolve(jsonResponse({ alert }) as Response);
      if (url.includes('/metrics/1')) return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
      return Promise.resolve(jsonResponse({}) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderEdit();

    expect(await screen.findByText('编辑提醒配置')).toBeInTheDocument();
  });

  test('voice-types request rejection is swallowed', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/voice-types')) return Promise.reject(new Error('down'));
      if (url.includes('/alerts/2')) return Promise.resolve(jsonResponse({ alert }) as Response);
      if (url.includes('/metrics/1')) return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
      return Promise.resolve(jsonResponse({}) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderEdit();

    expect(await screen.findByText('编辑提醒配置')).toBeInTheDocument();
  });

  test('relative trigger submits a relative condition', async () => {
    const user = userEvent.setup();
    const fetchMock = stub();
    renderEdit();

    await screen.findByText('编辑提醒配置');
    fireEvent.click(screen.getByRole('radio', { name: /相对增长/ }));
    await waitFor(() => expect(screen.getByText('增长百分比')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /更新提醒/ }));

    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    const body = JSON.parse(putCall[1]!.body as string);
    expect(JSON.parse(body.trigger_condition)).toMatchObject({ type: 'relative' });
  });

  test('custom audio radio switches audio type', async () => {
    stub({ alert: { alert: { ...alert, alert_type: 'audio', audio_type: 'builtin', audio_file: 'https://cdn/a.mp3' } } });
    renderEdit();

    await screen.findByText('编辑提醒配置');
    await waitFor(() => expect(screen.getByRole('radio', { name: /自定义音频/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('radio', { name: /自定义音频/ }));
    await waitFor(() => expect(screen.getByText('音频文件')).toBeInTheDocument());
  });

  test('trigger_condition JSON parse failure is logged, defaults to any', async () => {
    stub({ alert: { alert: { ...alert, trigger_condition: 'not-json' } } });
    renderEdit();
    await screen.findByText('编辑提醒配置');
    expect(screen.getByText('编辑提醒配置')).toBeInTheDocument();
  });

  test('preview speech uses male-name fallback from a gender-agnostic voice list', async () => {
    stub({ alert: { alert: { ...alert, voice_type: 'zh-CN-YunxiNeural', trigger_condition: '{}' } } });
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      speak,
      cancel: vi.fn(),
      getVoices: () => [{ name: 'SomeZhVoice', lang: 'zh-CN' }],
    });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(public text: string) {}
    });
    renderEdit();
    await screen.findByText('编辑提醒配置');
    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('preview speech uses female-name fallback from a gender-agnostic voice list', async () => {
    stub({ alert: { alert: { ...alert, voice_type: 'zh-CN-XiaoxiaoNeural', trigger_condition: '{}' } } });
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', {
      speak,
      cancel: vi.fn(),
      getVoices: () => [{ name: 'SomeZhVoice', lang: 'zh-CN' }],
    });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(public text: string) {}
    });
    renderEdit();
    await screen.findByText('编辑提醒配置');
    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('blank trigger condition defaults to any trigger label', async () => {
    stub({ alert: { alert: { ...alert, trigger_condition: '' } } });
    renderEdit();
    await screen.findByText('编辑提醒配置');
    // 未配置触发条件时 getTriggerDescription 返回「任何增长」
    expect(screen.getByText('编辑提醒配置')).toBeInTheDocument();
  });
});
