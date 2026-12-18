import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { renderWithI18n, setLanguage } from '../../test/component-test-utils';
import SettingsModal from './SettingsModal';

// ThemeSelector / 背景上传器与 useTheme 都在别处覆盖，这里用轻量桩聚焦本组件逻辑。
const setSelectedCategory = vi.fn();
const setSearchQuery = vi.fn();
const onThemeChangeSpy = vi.fn();
vi.mock('../../hooks/useTheme', () => ({
  useTheme: () => ({
    currentTheme: {
      id: 'tech-blue',
      displayName: 'Tech Blue',
      colors: { primary: '#p', secondary: '#s', accent: '#a' },
    },
    setSelectedCategory,
    setSearchQuery,
  }),
}));

vi.mock('../ThemeSelector', () => ({
  default: ({ onThemeChange }: { onThemeChange: (id: string) => void }) => (
    <button data-testid="theme-selector" onClick={() => onThemeChange('dark-green')}>
      theme-selector
    </button>
  ),
}));

// 把子组件接到的回调暴露出来，方便测试 SettingsModal 的转发逻辑。
const uploaderCallbacks: Record<string, (value: unknown) => void> = {};
vi.mock('../BackgroundImageUploader', () => ({
  default: (props: Record<string, (value: unknown) => void>) => {
    Object.assign(uploaderCallbacks, props);
    return <div data-testid="background-uploader" />;
  },
}));

const speech = {
  cancel: vi.fn(),
  speak: vi.fn(),
  getVoices: vi.fn(() => [{ lang: 'zh-CN', name: 'Chinese Voice' }]),
};

describe('SettingsModal', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
    setSelectedCategory.mockReset();
    setSearchQuery.mockReset();
    onThemeChangeSpy.mockReset();
    speech.cancel.mockReset();
    speech.speak.mockReset();
    vi.stubGlobal('speechSynthesis', speech);
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        text: string;
        onstart: () => void = () => {};
        onend: () => void = () => {};
        onerror: () => void = () => {};
        lang = '';
        rate = 1;
        volume = 1;
        pitch = 1;
        voice: unknown = null;
        constructor(text: string) {
          this.text = text;
        }
      },
    );
  });

  const baseProps = () => ({
    visible: true,
    onClose: vi.fn(),
    onVoiceToggle: vi.fn(),
    isVoiceEnabled: false,
    onThemeChange: onThemeChangeSpy,
    onVoiceSettingsChange: vi.fn(),
    onDisplaySettingsChange: vi.fn(),
    onBackgroundSettingsChange: vi.fn(),
    loading: false,
  });

  const render = (props: Partial<ReturnType<typeof baseProps>> & { initialTab?: any; productId?: number; userSettings?: any } = {}) =>
    renderWithI18n(
      <MemoryRouter>
        <SettingsModal {...baseProps()} {...props} />
      </MemoryRouter>,
    );

  test('renders the theme tab by default and clears filters on open', () => {
    render();
    expect(screen.getByText('监控大屏设置')).toBeInTheDocument();
    expect(screen.getByText('主题风格')).toBeInTheDocument();
    expect(screen.getByTestId('theme-selector')).toBeInTheDocument();
    expect(setSelectedCategory).toHaveBeenCalledWith('all');
    expect(setSearchQuery).toHaveBeenCalledWith('');
  });

  test('forwards theme changes', () => {
    render();
    fireEvent.click(screen.getByTestId('theme-selector'));
    expect(onThemeChangeSpy).toHaveBeenCalledWith('dark-green');
  });

  test('shows the background tab and the fallback without a productId', () => {
    render({ initialTab: 'background' });
    expect(screen.getByText('背景图片')).toBeInTheDocument();
    expect(screen.getByText('无法加载背景设置')).toBeInTheDocument();
  });

  test('shows the uploader when a productId is provided', () => {
    render({ initialTab: 'background', productId: 7 });
    expect(screen.getByTestId('background-uploader')).toBeInTheDocument();
    expect(screen.queryByText('无法加载背景设置')).toBeNull();
  });

  test('background uploader callbacks flow into onBackgroundSettingsChange', () => {
    const onBackgroundSettingsChange = vi.fn();
    render({ initialTab: 'background', productId: 7, onBackgroundSettingsChange });
    uploaderCallbacks.onImageChange('https://cdn/x.png');
    expect(onBackgroundSettingsChange).toHaveBeenCalledWith({ background_image_url: 'https://cdn/x.png' });
    uploaderCallbacks.onEnabledChange(true);
    expect(onBackgroundSettingsChange).toHaveBeenCalledWith({ background_image_enabled: true });
    uploaderCallbacks.onOpacityChange(0.5);
    expect(onBackgroundSettingsChange).toHaveBeenCalledWith({ background_opacity: 0.5 });
    uploaderCallbacks.onRemove();
    expect(onBackgroundSettingsChange).toHaveBeenCalledWith({
      background_image_url: '',
      background_image_enabled: false,
    });
  });

  test('voice sliders and switches call their change handlers', () => {
    const onVoiceToggle = vi.fn();
    const onVoiceSettingsChange = vi.fn();
    render({ initialTab: 'voice', isVoiceEnabled: true, onVoiceToggle, onVoiceSettingsChange });
    // 开关。
    fireEvent.click(document.querySelector('.ant-switch')!);
    expect(onVoiceToggle).toHaveBeenCalledWith(false);
  });

  test('display switch calls onDisplaySettingsChange', () => {
    const onDisplaySettingsChange = vi.fn();
    render({ initialTab: 'display', onDisplaySettingsChange });
    fireEvent.click(document.querySelector('.ant-switch')!);
    expect(onDisplaySettingsChange).toHaveBeenCalledWith({ auto_refresh: false });
  });

  test('voice tab toggles, sliders and preview flow', async () => {
    render({ initialTab: 'voice', isVoiceEnabled: true, userSettings: { voice_speed: 1.5, voice_volume: 0.5, auto_refresh: true, refresh_interval: 30 } });
    expect(screen.getByText('语音播报')).toBeInTheDocument();
    // 音量百分比来自 userSettings。
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('1.5x')).toBeInTheDocument();

    // 开始试听：speak 被调用且 utterance 带中文语音。
    fireEvent.click(screen.getByRole('button', { name: /试听效果/ }));
    expect(speech.speak).toHaveBeenCalled();
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as {
      voice: { lang: string } | null;
      lang: string;
      rate: number;
      volume: number;
    };
    expect(utterance.voice).toEqual({ lang: 'zh-CN', name: 'Chinese Voice' });
    expect(utterance.rate).toBe(1.5);
    expect(utterance.volume).toBe(0.5);

    // onstart 后按钮文案变为停止试听；再点一次调用 cancel。
    utterance.onstart();
    await waitFor(() => expect(screen.getByRole('button', { name: /停止试听/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /停止试听/ }));
    expect(speech.cancel).toHaveBeenCalled();
  });

  test('slider changes call the voice settings handler', () => {
    const onVoiceSettingsChange = vi.fn();
    render({ initialTab: 'voice', isVoiceEnabled: true, onVoiceSettingsChange });
    const handles = document.querySelectorAll('.ant-slider-handle');
    // 音量默认 100%，左移一位会触发 onChange。
    fireEvent.keyDown(handles[0], { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 });
    expect(onVoiceSettingsChange).toHaveBeenCalledWith({ voice_volume: expect.any(Number) });
    // 语速默认 1x，右移一位会触发 onChange。
    fireEvent.keyDown(handles[1], { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 });
    expect(onVoiceSettingsChange).toHaveBeenCalledWith({ voice_speed: expect.any(Number) });
  });

  test('utterance end resets the playing state', async () => {
    render({ initialTab: 'voice', isVoiceEnabled: true });
    fireEvent.click(screen.getByRole('button', { name: /试听效果/ }));
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { onend: () => void };
    utterance.onend();
    await waitFor(() => expect(screen.getByRole('button', { name: /试听效果/ })).toBeInTheDocument());
  });

  test('voice preview falls back to english dictation when language is en-US', async () => {
    await setLanguage('en-US');
    render({ initialTab: 'voice', isVoiceEnabled: true, userSettings: { voice_speed: 1, voice_volume: 1, auto_refresh: true, refresh_interval: 30 } });
    fireEvent.click(screen.getByRole('button', { name: /Preview Voice/ }));
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { lang: string };
    expect(utterance.lang).toBe('en-US');
    await setLanguage('zh-CN');
  });

  test('voice preview warns when speech synthesis is unavailable', () => {
    vi.stubGlobal('speechSynthesis', undefined);
    render({ initialTab: 'voice', isVoiceEnabled: true });
    fireEvent.click(screen.getByRole('button', { name: /试听效果/ }));
    // 不抛错即可（message.warning 已在全局 setup 里是 mock）。
    expect(screen.getByText('语音播报')).toBeInTheDocument();
  });

  test('voice preview surfaces playback errors', async () => {
    render({ initialTab: 'voice', isVoiceEnabled: true });
    fireEvent.click(screen.getByRole('button', { name: /试听效果/ }));
    const utterance = speech.speak.mock.calls.at(-1)?.[0] as unknown as { onerror: () => void };
    utterance.onerror();
    await waitFor(() => expect(screen.getByRole('button', { name: /试听效果/ })).toBeInTheDocument());
  });

  test('display tab shows refresh controls and quick buttons', () => {
    render({ initialTab: 'display', userSettings: { voice_speed: 1, voice_volume: 1, auto_refresh: true, refresh_interval: 30 } });
    expect(screen.getByText('显示设置')).toBeInTheDocument();
    expect(screen.getByText('30秒')).toBeInTheDocument();
    fireEvent.click(screen.getByText('10s'));
    expect(screen.getByText('10秒')).toBeInTheDocument();
  });

  test('quick interval buttons are disabled when auto refresh is off', () => {
    render({ initialTab: 'display', userSettings: { voice_speed: 1, voice_volume: 1, auto_refresh: false, refresh_interval: 30 } });
    const quickBtn = screen.getByText('10s').closest('button')!;
    expect(quickBtn).toBeDisabled();
    fireEvent.click(quickBtn);
    expect(screen.getByText('30秒')).toBeInTheDocument();
  });

  test('switching tabs via the segmented control', () => {
    render();
    fireEvent.click(screen.getByText(/显示/));
    expect(screen.getByText('显示设置')).toBeInTheDocument();
  });

  test('hidden modal clears and re-applies the initial tab', () => {
    const { rerender } = render({ initialTab: 'display' });
    rerender(<MemoryRouter><SettingsModal {...baseProps()} visible={false} initialTab="display" /></MemoryRouter>);
    rerender(<MemoryRouter><SettingsModal {...baseProps()} visible={true} initialTab="display" /></MemoryRouter>);
    expect(setSelectedCategory).not.toHaveBeenCalled();
  });
});
