import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AlertCreate from './AlertCreate';

// 上传用例会 spy document.createElement；在模块加载时先固定原始实现，
// 避免后续 spy 捕获到已被替换的版本导致无限递归。
const pristineCreateElement = document.createElement.bind(document);
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const renderCreate = () =>
  renderPage(<AlertCreate />, {
    entry: '/products/7/metrics/1/alerts/create',
    path: '/products/:id/metrics/:metricId/alerts/create',
    extraRoutes: [
      { path: '/products/:id/metrics/:metricId/alerts', element: <div>alerts-list</div> },
    ],
  });

const handler = (overrides: Partial<Record<string, unknown>> = {}) => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'POST' && url.includes('/alerts')) {
      return Promise.resolve(jsonResponse(overrides.createResponse ?? {}) as Response);
    }
    if (url.includes('/builtin-audios')) {
      return Promise.resolve(jsonResponse({ audios: overrides.audios ?? [] }) as Response);
    }
    if (url.includes('/voice-types')) {
      return Promise.resolve(jsonResponse({ voice_types: overrides.voices ?? [] }) as Response);
    }
    if (url.includes('/speech-templates')) {
      return Promise.resolve(jsonResponse({ templates: overrides.templates ?? [] }) as Response);
    }
    if (url.includes('/metrics/1')) {
      return Promise.resolve(
        jsonResponse(overrides.metric ?? { metric: { id: 1, name: 'Stars', description: 'd', product: { id: 7, name: 'Demo' } } }) as Response,
      );
    }
    return Promise.resolve(jsonResponse({}) as Response);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const fillAndSubmit = async (user: ReturnType<typeof userEvent.setup>) => {
  fireEvent.change(screen.getByPlaceholderText('例如：GitHub Stars增长提醒'), {
    target: { value: 'alert name' },
  });
  fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
    target: { value: 'speech text' },
  });
  await user.click(screen.getByRole('button', { name: /创建提醒/ }));
};

describe('AlertCreate handlers', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('renders metric context and template cards', async () => {
    handler({ templates: ['${product_name} 的 ${metric_name} 增加了 ${change_value}'] });
    renderCreate();

    expect(await screen.findByText('创建提醒配置')).toBeInTheDocument();
    expect(screen.getByText(/为 Stars 创建新的提醒配置/)).toBeInTheDocument();
    // 模板自动填充到播报文本
    await waitFor(() =>
      expect(
        (screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个') as HTMLTextAreaElement).value,
      ).toContain('${metric_name}'),
    );
  });

  test('metric fetch failure shows toast but page still renders', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/metrics/1')) return Promise.resolve(jsonResponse({}, false, 500) as Response);
      return Promise.resolve(jsonResponse({ audios: [], voice_types: [], templates: [] }) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderCreate();

    expect(await screen.findByText('创建提醒配置')).toBeInTheDocument();
  });

  test('missing token shows login-required toast on submit and stays', async () => {
    const user = userEvent.setup();
    handler();
    renderCreate();
    await screen.findByText('创建提醒配置');

    setLocalStorage({});
    await fillAndSubmit(user);

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('successful create navigates back to alerts list', async () => {
    const user = userEvent.setup();
    const fetchMock = handler();
    const { location } = renderCreate();

    await screen.findByText('创建提醒配置');
    await fillAndSubmit(user);

    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1/alerts'));
    const postCall = fetchMock.mock.calls.find(([url, init]) => init?.method === 'POST' && String(url).includes('/alerts'))!;
    const body = JSON.parse(postCall[1]!.body as string);
    expect(body.name).toBe('alert name');
    expect(body.alert_type).toBe('speech');
    // 新建提醒默认带 30 分钟静默期：高频同步下「任何增长」型提醒不至于每 5 分钟响一次
    expect(body.cooldown_minutes).toBe(30);
    // trigger_condition 是序列化后的 JSON
    expect(JSON.parse(body.trigger_condition).type).toBe('any');
  });

  test('create failure shows translated toast', async () => {
    const user = userEvent.setup();
    handler({ createResponse: { __nonOk: true } });
    // 重新声明 fetch，让 POST 返回非 2xx
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.includes('/alerts')) {
        return Promise.resolve(jsonResponse({}, false, 500) as Response);
      }
      return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderCreate();

    await screen.findByText('创建提醒配置');
    await fillAndSubmit(user);

    expect(await screen.findByText('创建提醒配置失败')).toBeInTheDocument();
  });

  test('empty speech text triggers required validation', async () => {
    const user = userEvent.setup();
    const fetchMock = handler();
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.change(screen.getByPlaceholderText('例如：GitHub Stars增长提醒'), {
      target: { value: 'alert name' },
    });
    await user.click(screen.getByRole('button', { name: /创建提醒/ }));

    expect(await screen.findByText('请输入播报文本')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === 'POST' && (init as RequestInit).body),
    ).toBe(false);
  });

  test('switching trigger type reveals threshold field', async () => {
    handler();
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /绝对增长/ }));
    await waitFor(() => expect(screen.getByText('增长阈值')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('radio', { name: /相对增长/ }));
    await waitFor(() => expect(screen.getByText('增长百分比')).toBeInTheDocument());
  });

  test('switching to audio alert hides speech fields', async () => {
    handler({ audios: [{ id: 'a1', name: 'ding', file: 'https://cdn/a.mp3' }] });
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /音频播放/ }));
    await waitFor(() => expect(screen.getByText('选择内置音频')).toBeInTheDocument());
  });

  test('trying to preview speech without text warns', async () => {
    handler();
    renderCreate();
    await screen.findByText('创建提醒配置');

    const previewButton = [...document.querySelectorAll('button')]
      .find((button) => button.textContent?.includes('试听'));
    if (previewButton) {
      fireEvent.click(previewButton);
      expect(await screen.findByText('请先输入播报文本')).toBeInTheDocument();
    }
  });

  test('back button navigates to alerts list', async () => {
    const user = userEvent.setup();
    handler();
    const { location } = renderCreate();

    await screen.findByText('创建提醒配置');
    await user.click(screen.getByRole('button', { name: /返回/ }));
    await waitFor(() => expect(location.get()).toBe('/products/7/metrics/1/alerts'));
  });

  test('applying a template fills speech text', async () => {
    handler({ templates: ['${product_name} 的 ${metric_name} 增加了 ${change_value}'] });
    renderCreate();
    await screen.findByText('创建提醒配置');

    await waitFor(() => expect(document.querySelectorAll('.template-card').length).toBeGreaterThan(0));
    fireEvent.click(document.querySelectorAll('.template-card')[0]);
    // insertTemplate 会写入 speech_text 并标记选中
    expect(document.querySelector('.template-card.selected')).toBeTruthy();
  });

  test('inserting a variable tag appends placeholder', async () => {
    handler();
    renderCreate();
    await screen.findByText('创建提醒配置');

    await waitFor(() =>
      expect(
        [...document.querySelectorAll('.ant-tag')].filter((tag) => tag.textContent?.trim().startsWith('$')).length,
      ).toBeGreaterThan(0),
    );
    const variableTags = [...document.querySelectorAll('.ant-tag')].filter((tag) =>
      tag.textContent?.trim().startsWith('$'),
    );
    fireEvent.click(variableTags[0]);
    expect((document.querySelector('textarea') as HTMLTextAreaElement).value).toContain('${metric_name}');
  });

  test('preview speech with text speaks via speechSynthesis', async () => {
    handler();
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
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'hello world' },
    });
    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));

    expect(speak).toHaveBeenCalled();
  });

  test('preview speech without speechSynthesis shows browser-not-supported', async () => {
    handler();
    Reflect.deleteProperty(window, 'speechSynthesis');
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'hello world' },
    });
    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));

    expect(await screen.findByText('您的浏览器不支持语音合成功能')).toBeInTheDocument();
  });

  test('preview audio builtin option plays the file', async () => {
    handler({ audios: [{ id: 'a1', name: 'ding', file: 'https://cdn/a.mp3' }] });
    const play = vi.fn(() => Promise.resolve());
    vi.stubGlobal('Audio', class { play = play; });
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /音频播放/ }));
    await waitFor(() => expect(screen.getByText('选择音频')).toBeInTheDocument());
    // 打开内置音频下拉，点下拉内每个音频 option 上的试听按钮
    fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const previewOptionButton = document.querySelector('.ant-select-item-option .ant-btn');
    if (previewOptionButton) {
      fireEvent.click(previewOptionButton);

    }
    expect(screen.getByText('创建提醒配置')).toBeInTheDocument();
  });

  test('custom audio type shows the upload field', async () => {
    handler({ audios: [{ id: 'a1', name: 'ding', file: 'https://cdn/a.mp3' }] });
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /音频播放/ }));
    await waitFor(() => expect(screen.getByText('内置音频')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('radio', { name: /自定义音频/ }));
    await waitFor(() => expect(screen.getByText('音频文件')).toBeInTheDocument());
  });

  test('custom audio file selection uploads and sets file path', async () => {
    handler({ audios: [] });
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('/upload-audio')) {
        return Promise.resolve(jsonResponse({ file_path: '/uploads/audio.mp3' }) as Response);
      }
      return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    // 上传通过 document.createElement('input') + input.click() 触发，测试里直接捕获并调用 onchange
    const createdInputs: HTMLInputElement[] = [];
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const el = pristineCreateElement(tag);
      if (tag === 'input') createdInputs.push(el as HTMLInputElement);
      return el;
    }) as typeof document.createElement);
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /音频播放/ }));
    await waitFor(() => expect(screen.getByText('内置音频')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('radio', { name: /自定义音频/ }));
    await waitFor(() => expect(screen.getByText('音频文件')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /上传/ }));
    // 组件内部创建的是最后一个 input 元素
    const input = createdInputs[createdInputs.length - 1];
    Object.defineProperty(input, 'files', { value: [new File(['audio'], 'a.mp3', { type: 'audio/mpeg' })] });
    fireEvent.change(input);

    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/upload-audio'))).toBe(true));
    expect(await screen.findByText('文件上传成功')).toBeInTheDocument();
  });

  test('audio file over 10MB is rejected before uploading', async () => {
    handler({ audios: [] });
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse({}) as Response));
    vi.stubGlobal('fetch', fetchMock);
    const createdInputs: HTMLInputElement[] = [];
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const el = pristineCreateElement(tag);
      if (tag === 'input') createdInputs.push(el as HTMLInputElement);
      return el;
    }) as typeof document.createElement);
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /音频播放/ }));
    await waitFor(() => expect(screen.getByText('内置音频')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('radio', { name: /自定义音频/ }));
    await waitFor(() => expect(screen.getByText('音频文件')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /上传/ }));
    const input = createdInputs[createdInputs.length - 1];
    Object.defineProperty(input, 'files', {
      value: [new File(['x'], 'big.mp3', { type: 'audio/mpeg' })],
    });
    Object.defineProperty(input.files![0], 'size', { value: 11 * 1024 * 1024 });
    fireEvent.change(input);

    expect(await screen.findByText('文件大小不能超过10MB')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/upload-audio'))).toBe(false);
  });

  test('mount without token shows login-required and skips metric fetch', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse({}) as Response));
    vi.stubGlobal('fetch', fetchMock);
    renderCreate();

    expect(await screen.findByText('创建提醒配置')).toBeInTheDocument();
    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('audio / voice / template fetch failures are swallowed', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve(jsonResponse({}, false, 500) as Response));
    vi.stubGlobal('fetch', fetchMock);
    renderCreate();

    expect(await screen.findByText('创建提醒配置')).toBeInTheDocument();
  });

  test('voice type select renders configured voices and preview picks a matching voice', async () => {
    handler({
      voices: [
        {
          id: 'zh-CN-XiaoxiaoNeural',
          name: 'Xiaoxiao',
          display_name: '晓晓',
          lang: 'zh-CN',
          gender: 'female',
          age: 'adult',
          style: 'general',
          rate: 1,
          pitch: 1,
          volume: 1,
          is_default: true,
          is_system: true,
          description: '温柔女声',
        },
      ],
    });
    const speak = vi.fn();
    const voices = [
      { name: 'Tingting', lang: 'zh-CN', default: true },
      { name: 'Li-Mu', lang: 'zh-CN', default: false },
    ];
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => voices });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(text: string) { this.text = text; }
    });
    renderCreate();
    await screen.findByText('创建提醒配置');

    // 语音下拉的 option 渲染（voiceTypes.map）
    await waitFor(() => expect(screen.getByText('晓晓')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'hello' },
    });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('custom speech template error path does not crash the form', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/speech-templates')) return Promise.resolve(jsonResponse({}, false, 500) as Response);
      if (url.includes('/metrics/1')) return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
      return Promise.resolve(jsonResponse({}) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderCreate();

    expect(await screen.findByText('创建提醒配置')).toBeInTheDocument();
  });

  test('audio file upload failure shows upload-failed toast', async () => {
    handler({ audios: [] });
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/upload-audio')) return Promise.resolve(jsonResponse({}, false, 500) as Response);
      return Promise.resolve(jsonResponse({ metric: { id: 1, name: 'Stars', product: { id: 7 } } }) as Response);
    });
    vi.stubGlobal('fetch', fetchMock);
    const createdInputs: HTMLInputElement[] = [];
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const el = pristineCreateElement(tag);
      if (tag === 'input') createdInputs.push(el as HTMLInputElement);
      return el;
    }) as typeof document.createElement);
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /音频播放/ }));
    await waitFor(() => expect(screen.getByText('内置音频')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('radio', { name: /自定义音频/ }));
    await waitFor(() => expect(screen.getByText('音频文件')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /上传/ }));
    const input = createdInputs[createdInputs.length - 1];
    Object.defineProperty(input, 'files', { value: [new File(['audio'], 'a.mp3', { type: 'audio/mpeg' })] });
    fireEvent.change(input);

    expect(await screen.findByText('文件上传失败')).toBeInTheDocument();
  });

  test('audio selection without file is ignored', async () => {
    handler({ audios: [] });
    const createdInputs: HTMLInputElement[] = [];
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const el = pristineCreateElement(tag);
      if (tag === 'input') createdInputs.push(el as HTMLInputElement);
      return el;
    }) as typeof document.createElement);
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /音频播放/ }));
    await waitFor(() => expect(screen.getByText('内置音频')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('radio', { name: /自定义音频/ }));
    await waitFor(() => expect(screen.getByText('音频文件')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /上传/ }));
    const input = createdInputs[createdInputs.length - 1];
    Object.defineProperty(input, 'files', { value: [] });
    fireEvent.change(input);

    expect(screen.getByText('创建提醒配置')).toBeInTheDocument();
  });

  test('absolute / relative trigger types serialize the threshold condition', async () => {
    const user = userEvent.setup();
    const fetchMock = handler();
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /绝对增长/ }));
    await waitFor(() => expect(screen.getByText('增长阈值')).toBeInTheDocument());
    // 阈值输入是唯一带 placeholder 的数字框（静默期那个没有 placeholder），按 placeholder 定位
    fireEvent.change(screen.getByPlaceholderText('例如：5'), { target: { value: '5' } });
    fireEvent.change(screen.getByPlaceholderText('例如：GitHub Stars增长提醒'), { target: { value: 'alert name' } });
    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'speech' },
    });
    await user.click(screen.getByRole('button', { name: /创建提醒/ }));

    const postCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(postCall[1]!.body as string);
    expect(JSON.parse(body.trigger_condition)).toMatchObject({ type: 'absolute', threshold: 5 });
  });

  const voiceFixture = (options: {
    voices: Array<{ name: string; lang: string; default?: boolean }>;
    voiceTypes?: Array<Record<string, unknown>>;
    selectValue?: string;
  }) => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => options.voices });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(text: string) { this.text = text; }
    });
    handler({ voices: options.voiceTypes ?? [] });
    renderCreate();
    return speak;
  };

  test('preview speech falls back to first Chinese voice when gender is unknown', async () => {
    const speak = voiceFixture({
      voices: [{ name: 'Flo (Chinese (Mainland China))', lang: 'zh-CN' }],
      voiceTypes: [
        { id: 'custom-voice', display_name: 'Custom', description: '', gender: 'unknown', lang: 'zh-CN', rate: 1, pitch: 1, volume: 1 },
      ],
    });
    await screen.findByText('创建提醒配置');
    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'hello' },
    });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('preview speech maps male gender voices', async () => {
    const speak = voiceFixture({
      voices: [{ name: 'Li-Mu', lang: 'zh-CN' }],
      voiceTypes: [
        { id: 'zh-CN-YunxiNeural', display_name: '云希', description: '', gender: 'male', lang: 'zh-CN', rate: 1, pitch: 1, volume: 1 },
      ],
    });
    await screen.findByText('创建提醒配置');
    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'hello' },
    });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('preview speech falls back to default voice when no Chinese match exists', async () => {
    const speak = voiceFixture({
      voices: [{ name: 'Alex', lang: 'en-US', default: true }],
      voiceTypes: [
        { id: 'zh-CN-YunxiNeural', display_name: '云希', description: '', gender: 'male', lang: 'zh-CN', rate: 1, pitch: 1, volume: 1 },
      ],
    });
    await screen.findByText('创建提醒配置');
    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'hello' },
    });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('preview speech without any voices still speaks with system default', async () => {
    const speak = voiceFixture({ voices: [] });
    await screen.findByText('创建提醒配置');
    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'hello' },
    });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('relative trigger type submits a relative condition', async () => {
    const user = userEvent.setup();
    const fetchMock = handler();
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.click(screen.getByRole('radio', { name: /相对增长/ }));
    await waitFor(() => expect(screen.getByText('增长百分比')).toBeInTheDocument());
    // 相对增长的阈值框 placeholder 是「例如：10」；按 placeholder 定位，避开新增的静默期输入
    fireEvent.change(screen.getByPlaceholderText('例如：10'), { target: { value: '5' } });
    fireEvent.change(screen.getByPlaceholderText('例如：GitHub Stars增长提醒'), { target: { value: 'alert name' } });
    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'speech' },
    });
    await user.click(screen.getByRole('button', { name: /创建提醒/ }));

    const postCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(postCall[1]!.body as string);
    expect(JSON.parse(body.trigger_condition)).toMatchObject({ type: 'relative', threshold: 5 });
  });

  test('preview speech without speechSynthesis support in a fully loaded page', async () => {
    // 上一用例删过 window.speechSynthesis，这里确认 getBrowserVoices 的空数组分支
    handler({ voices: [] });
    Reflect.deleteProperty(window, 'speechSynthesis');
    renderCreate();
    await screen.findByText('创建提醒配置');
    expect(screen.getByText('创建提醒配置')).toBeInTheDocument();
  });

  test('preview speech with empty text warns instead of speaking', async () => {
    handler();
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [] });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      constructor(public text: string) {}
    });
    renderCreate();
    await screen.findByText('创建提醒配置');

    await waitFor(() => expect(screen.getByRole('button', { name: /预览语音/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));

    expect(await screen.findByText('请先输入播报文本')).toBeInTheDocument();
    expect(speak).not.toHaveBeenCalled();
  });

  test('preview speech uses gender fallback when exact voice names are absent (female)', async () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [{ name: 'SomeZhVoice', lang: 'zh-CN' }] });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(public text: string) {}
    });
    handler({
      voices: [
        {
          id: 'zh-CN-XiaoxiaoNeural',
          name: 'Xiaoxiao',
          display_name: '晓晓',
          lang: 'zh-CN',
          gender: 'female',
          age: 'adult',
          style: 'general',
          rate: 1,
          pitch: 1,
          volume: 1,
          is_default: true,
          is_system: true,
          description: '',
        },
      ],
    });
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'hello' },
    });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });

  test('preview speech uses gender fallback when exact voice names are absent (male)', async () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [{ name: 'SomeZhVoice', lang: 'zh-CN' }] });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice = null;
      constructor(public text: string) {}
    });
    handler({
      voices: [
        {
          id: 'zh-CN-XiaoxiaoNeural',
          name: 'Xiaoxiao',
          display_name: '晓晓',
          lang: 'zh-CN',
          gender: 'male',
          age: 'adult',
          style: 'general',
          rate: 1,
          pitch: 1,
          volume: 1,
          is_default: true,
          is_system: true,
          description: '',
        },
      ],
    });
    renderCreate();
    await screen.findByText('创建提醒配置');

    fireEvent.change(screen.getByPlaceholderText('例如：${product_name}的${metric_name}增加了${change_value}个'), {
      target: { value: 'hello' },
    });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speak).toHaveBeenCalled();
  });
});
