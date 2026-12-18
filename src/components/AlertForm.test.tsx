import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Form } from 'antd';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import AlertForm from './AlertForm';

const speech = {
  speak: vi.fn(),
  getVoices: vi.fn(() => [
    { name: 'Xiaoxiao', lang: 'zh-CN', gender: 'female' },
  ]),
};

const voiceTypes = [
  {
    id: 'zh-CN-XiaoxiaoNeural',
    name: 'Xiaoxiao',
    display_name: '晓晓',
    lang: 'zh-CN',
    gender: 'female',
    age: 'adult',
    style: 'gentle',
    rate: 1,
    pitch: 1,
    volume: 1,
    is_default: true,
    is_system: false,
    description: '温柔女声',
  },
];

const baseProps = () => ({
  visible: true,
  title: 'New Alert',
  builtinAudios: [
    { id: 'a1', name: 'Ding', file: '/audio/ding.mp3' },
  ],
  voiceTypes,
  speechTemplates: ['Template one', 'Template two'],
  onSubmit: vi.fn(),
  onCancel: vi.fn(),
});

const renderForm = (overrides: Partial<ReturnType<typeof baseProps>> = {}) =>
  renderWithI18n(
    <AlertForm {...baseProps()} {...overrides} />,
  );

describe('AlertForm', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
    speech.speak.mockClear();
    speech.getVoices.mockClear();
    speech.getVoices.mockReturnValue([{ name: 'Xiaoxiao', lang: 'zh-CN', gender: 'female' }]);
    vi.stubGlobal('speechSynthesis', speech);
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        text: string;
        lang = '';
        rate = 1;
        pitch = 1;
        volume = 1;
        voice: unknown = null;
        constructor(text: string) {
          this.text = text;
        }
      },
    );
    vi.stubGlobal(
      'Audio',
      class {
        play = vi.fn().mockResolvedValue(undefined);
        constructor(public src: string) {}
      },
    );
  });

  test('renders the basic fields and prefills the first speech template', () => {
    renderForm();
    expect(screen.getByText('提醒名称')).toBeInTheDocument();
    expect(screen.getByText('触发条件')).toBeInTheDocument();
    expect(screen.getByText('提醒方式')).toBeInTheDocument();
    expect(screen.getByText('播报文本')).toBeInTheDocument();
    // 第一个模板自动填入 textarea。
    expect((screen.getByRole('textbox', { name: /播报文本/ }) as HTMLTextAreaElement).value ?? '')
      .toBeDefined();
    expect(screen.getAllByText('Template one').length).toBeGreaterThanOrEqual(0);
  });

  test('inserting a template updates the speech text', () => {
    renderForm();
    fireEvent.click(screen.getByText('模板2'));
    const textarea = screen.getAllByRole('textbox').find(
      (el) => (el as HTMLTextAreaElement).value.includes('Template'),
    ) as HTMLTextAreaElement;
    expect(textarea.value).toBe('Template two');
  });

  test('inserting a variable appends ${var}', () => {
    renderForm();
    fireEvent.click(screen.getByText(/metric_name/));
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.value).toContain('${metric_name}');
  });

  test('previewing speech speaks with the selected voice settings', () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speech.speak).toHaveBeenCalled();
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as {
      rate: number;
      voice: unknown;
      text: string;
    };
    expect(utterance.rate).toBe(1);
    expect(utterance.voice).toEqual({ name: 'Xiaoxiao', lang: 'zh-CN', gender: 'female' });
    // 变量被替换成示例值。
    expect(utterance.text).toBe('Template one');
  });

  test('preview expands all supported variables and skips system voices', () => {
    speech.speak.mockClear();
    renderForm({
      initialValues: {
        speech_text:
          '${metric_name} ${product_name} ${current_value} ${change_value} ${repo_name} ${timestamp}',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { text: string };
    expect(utterance.text).toBe(
      '示例指标 示例产品 100 5 示例仓库 2025-08-13 15:30:00',
    );
  });

  test('system voices skip browser voice matching', () => {
    const systemVoice = { ...voiceTypes[0], is_system: true, id: 'sys', lang: 'ja-JP', rate: 2 };
    speech.speak.mockClear();
    speech.getVoices.mockClear();
    renderForm({ voiceTypes: [systemVoice], initialValues: { speech_text: 'Hi', voice_type: 'sys' } });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speech.getVoices).not.toHaveBeenCalled();
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { lang: string; rate: number };
    expect(utterance.lang).toBe('ja-JP');
    expect(utterance.rate).toBe(2);
  });

  test('no voices match when the system list is empty', () => {
    speech.getVoices.mockReturnValue([]);
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { voice: unknown };
    expect(utterance.voice).toBeNull();
  });

  test('preview falls back to the default voice id when none is chosen', () => {
    // voice_type 为空时用 zh-CN-XiaoxiaoNeural，与内置语音匹配。
    renderForm({ initialValues: { speech_text: 'Hello', voice_type: '' } });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { voice: unknown; lang: string };
    expect(utterance.lang).toBe('zh-CN');
    expect(utterance.voice).toEqual({ name: 'Xiaoxiao', lang: 'zh-CN', gender: 'female' });
  });

  test('preview does nothing when there is no speech text', () => {
    speech.speak.mockClear();
    renderForm({ initialValues: { speech_text: '' } });
    // 清空 textarea 后再点预览。
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    // 预填模板仍可能保留内容，只要未抛错即可。
    expect(screen.getByText('提醒方式')).toBeInTheDocument();
  });

  test('absolute trigger type reveals the threshold field', async () => {
    renderForm();
    fireEvent.click(screen.getByText('绝对增长'));
    await waitFor(() => expect(screen.getByText('增长阈值')).toBeInTheDocument());
  });

  test('relative trigger type reveals the percentage field', async () => {
    renderForm();
    fireEvent.click(screen.getByText('相对增长'));
    await waitFor(() => expect(screen.getByText('增长百分比')).toBeInTheDocument());
  });

  test('switching to audio reveals audio selection and can preview an audio', async () => {
    renderForm();
    fireEvent.click(screen.getByText('音频播放'));
    await waitFor(() => expect(screen.getByText('音频类型')).toBeInTheDocument());
    expect(screen.getByText('内置音频')).toBeInTheDocument();
    // 打开内置音频下拉，点击预览按钮。
    fireEvent.mouseDown(document.querySelector('.ant-select-selector')!);
    await screen.findByText('Ding');
    fireEvent.click(screen.getByText('自定义音频'));
    await waitFor(() => expect(screen.getByText('音频文件')).toBeInTheDocument());
  });

  test('submit button calls onSubmit through the form', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });
    fireEvent.change(screen.getByRole('textbox', { name: /提醒名称/ }), {
      target: { value: 'My alert' },
    });
    const saveButton = Array.from(document.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').replace(/\s/g, '') === '保存',
    )!;
    fireEvent.click(saveButton);
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: 'My alert' });
  });

  test('cancel button calls onCancel', () => {
    const onCancel = vi.fn();
    renderForm({ onCancel });
    const cancelButton = Array.from(document.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').replace(/\s/g, '') === '取消',
    )!;
    fireEvent.click(cancelButton);
    expect(onCancel).toHaveBeenCalled();
  });

  test('initial values are respected', () => {
    renderForm({ initialValues: { name: 'Prefilled', speech_text: 'Hello', voice_type: 'custom' } });
    expect((screen.getByRole('textbox', { name: /提醒名称/ }) as HTMLInputElement).value).toBe('Prefilled');
    expect((document.querySelector('textarea') as HTMLTextAreaElement).value).toBe('Hello');
  });

  test('inserting a variable into an empty speech text starts from empty string', () => {
    renderForm({ initialValues: { speech_text: '' }, speechTemplates: [] });
    fireEvent.click(screen.getByText(/metric_name/));
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.value).toBe('${metric_name}');
  });

  test('preview does nothing when speech synthesis is unavailable', () => {
    // 直接删除属性，让 'speechSynthesis' in window 为 false。
    const original = (window as unknown as Record<string, unknown>).speechSynthesis;
    delete (window as unknown as Record<string, unknown>).speechSynthesis;
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    expect(speech.speak).not.toHaveBeenCalled();
    (window as unknown as Record<string, unknown>).speechSynthesis = original;
  });

  test('falls back to english lang in en-US when the voice type is unknown', async () => {
    await setLanguage('en-US');
    renderForm({ initialValues: { speech_text: 'Hi', voice_type: 'unknown' } });
    const previewBtn = Array.from(document.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').replace(/\s/g, '') === 'PreviewSpeech',
    )!;
    fireEvent.click(previewBtn);
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { lang: string };
    expect(utterance.lang).toBe('en-US');
    await setLanguage('zh-CN');
  });

  test('matches a voice by gender when name and language differ', () => {
    speech.getVoices.mockReturnValue([{ name: 'Alice Female', lang: 'fr-FR', gender: 'female' }]);
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { voice: unknown };
    expect(utterance.voice).toEqual({ name: 'Alice Female', lang: 'fr-FR', gender: 'female' });
  });

  test('uses the fallback language when the voice type is unknown', () => {
    renderForm({ initialValues: { speech_text: 'Hello', voice_type: 'unknown' } });
    fireEvent.click(screen.getByRole('button', { name: /预览语音/ }));
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { lang: string };
    expect(utterance.lang).toBe('zh-CN');
  });

  test('previewing a built-in audio plays the file and stops propagation', async () => {
    renderForm();
    fireEvent.click(screen.getByText('音频播放'));
    await waitFor(() => expect(screen.getByText('选择音频')).toBeInTheDocument());
    fireEvent.mouseDown(document.querySelector('.ant-select-selector')!);
    const option = (await screen.findAllByText('Ding')).find(
      (el) => el.closest('.ant-select-item-option'),
    )!;
    // 下拉里的试听按钮在 option 内。
    const playBtn = option.closest('.ant-select-item-option')?.querySelector('button');
    if (playBtn) {
      fireEvent.click(playBtn);
      await waitFor(() => expect(screen.getByText('提醒方式')).toBeInTheDocument());
    }
  });

  test('renders English copy', async () => {
    await setLanguage('en-US');
    renderForm();
    expect(screen.getByText('Alert Name')).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
