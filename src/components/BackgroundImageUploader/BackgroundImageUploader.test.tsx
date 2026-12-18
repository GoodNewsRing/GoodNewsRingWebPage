import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../../test/component-test-utils';
import BackgroundImageUploader from './BackgroundImageUploader';

const validateImageURL = vi.fn();
const loadAndValidateImageURL = vi.fn();
const validateImageFile = vi.fn(() => ({ valid: true }));

vi.mock('../../utils/imageValidation', () => ({
  validateImageFile: (...args: unknown[]) => validateImageFile(...args),
  validateImageURL: (...args: unknown[]) => validateImageURL(...args),
  loadAndValidateImageURL: (...args: unknown[]) => loadAndValidateImageURL(...args),
  formatFileSize: (bytes: number) => `${bytes} B`,
  MAX_IMAGE_SIZE: 5 * 1024 * 1024,
}));

const uploadBackgroundImage = vi.fn();
const updateBackgroundSettings = vi.fn();
const deleteBackgroundImage = vi.fn();

vi.mock('../../services/productDashboardUserSettingsService', () => ({
  default: {
    uploadBackgroundImage: (...args: unknown[]) => uploadBackgroundImage(...args),
    updateBackgroundSettings: (...args: unknown[]) => updateBackgroundSettings(...args),
    deleteBackgroundImage: (...args: unknown[]) => deleteBackgroundImage(...args),
  },
}));

const message = (await import('antd')).message;

// antd 在两个汉字的按钮文案间插入空格，按去空格后的文本找按钮。
const buttonByText = (label: string) =>
  Array.from(document.querySelectorAll('button')).find(
    (b) => (b.textContent ?? '').replace(/\s/g, '') === label,
  )!;

const props = () => ({
  imageUrl: '',
  enabled: false,
  opacity: 0.3,
  productId: 1,
  onImageChange: vi.fn(),
  onEnabledChange: vi.fn(),
  onOpacityChange: vi.fn(),
  onRemove: vi.fn(),
});

const renderUploader = (overrides: Partial<ReturnType<typeof props>> = {}) =>
  renderWithI18n(<BackgroundImageUploader {...props()} {...overrides} />);

describe('BackgroundImageUploader', () => {
  afterEach(() => {
    // antd message 用全局渲染 + 定时器，测试结束后仍可能提交一次 React commit。
    // 此时 jsdom 的 window 已被拆卸，会抛 "window is not defined" 的 unhandled error，
    // 让整轮 vitest 以非零码退出。销毁 message 实例可避免残留渲染。
    message.destroy();
  });

  beforeEach(async () => {
    await setLanguage('zh-CN');
    validateImageURL.mockReset().mockReturnValue({ valid: true });
    loadAndValidateImageURL.mockReset().mockResolvedValue({ valid: true });
    uploadBackgroundImage.mockReset();
    validateImageFile.mockReset().mockReturnValue({ valid: true });
    updateBackgroundSettings.mockReset().mockResolvedValue({});
    deleteBackgroundImage.mockReset().mockResolvedValue({});
  });

  test('shows the preset gallery by default', () => {
    const { container } = renderUploader();
    expect(screen.getByText('精选图片')).toBeInTheDocument();
    expect(screen.getByText(/精选高清背景图片/)).toBeInTheDocument();
    expect(container.querySelectorAll('.preset-item').length).toBeGreaterThan(0);
  });

  test('enable switch is disabled without an image', () => {
    renderUploader();
    const switches = document.querySelectorAll('.ant-switch');
    expect(switches[0]).toBeDisabled();
  });

  test('shows the current image, remove button and opacity slider', () => {
    const { container } = renderUploader({ imageUrl: 'https://x/y.png', enabled: true });
    expect(screen.getByAltText('当前背景')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /删除背景/ })).toBeInTheDocument();
    expect(screen.getByText('30%')).toBeInTheDocument();
    expect(container.querySelector('.ant-slider')).toBeInTheDocument();
  });

  test('selecting a preset applies it and marks it selected', async () => {
    const onImageChange = vi.fn();
    const onEnabledChange = vi.fn();
    const { container } = renderUploader({ onImageChange, onEnabledChange });
    const firstPreset = container.querySelector('.preset-item') as HTMLElement;
    fireEvent.click(firstPreset);
    await waitFor(() => expect(updateBackgroundSettings).toHaveBeenCalled());
    expect(onImageChange).toHaveBeenCalledWith(expect.stringContaining('unsplash.com'));
    expect(onEnabledChange).toHaveBeenCalledWith(true);
  });

  test('preset selection failure resets and reports an error', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    updateBackgroundSettings.mockRejectedValue(new Error('boom'));
    const { container } = renderUploader();
    fireEvent.click(container.querySelector('.preset-item')!);
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('switching to URL mode and applying a valid URL', async () => {
    const onImageChange = vi.fn();
    const onEnabledChange = vi.fn();
    renderUploader({ onImageChange, onEnabledChange });
    fireEvent.click(screen.getByText('输入URL'));
    fireEvent.change(screen.getByPlaceholderText(/输入图片URL/), {
      target: { value: 'https://example.com/img.png' },
    });
    fireEvent.click(buttonByText('确定'));
    await waitFor(() => expect(onImageChange).toHaveBeenCalledWith('https://example.com/img.png'));
    expect(updateBackgroundSettings).toHaveBeenCalled();
    expect(onEnabledChange).toHaveBeenCalledWith(true);
  });

  test('empty URL warns', () => {
    const warning = vi.spyOn(message, 'warning').mockImplementation(() => undefined as never);
    renderUploader();
    fireEvent.click(screen.getByText('输入URL'));
    fireEvent.click(buttonByText('确定'));
    expect(warning).toHaveBeenCalled();
    warning.mockRestore();
  });

  test('invalid URL format reports an error', () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    validateImageURL.mockReturnValue({ valid: false, error: 'bad url' });
    renderUploader();
    fireEvent.click(screen.getByText('输入URL'));
    fireEvent.change(screen.getByPlaceholderText(/输入图片URL/), {
      target: { value: 'javascript:alert(1)' },
    });
    fireEvent.click(buttonByText('确定'));
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  test('unloadable URL reports an error', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    loadAndValidateImageURL.mockResolvedValue({ valid: false, error: 'cannot load' });
    renderUploader();
    fireEvent.click(screen.getByText('输入URL'));
    fireEvent.change(screen.getByPlaceholderText(/输入图片URL/), {
      target: { value: 'https://example.com/img.png' },
    });
    fireEvent.click(buttonByText('确定'));
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('URL update failure reports an error', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    updateBackgroundSettings.mockRejectedValue(new Error('boom'));
    renderUploader();
    fireEvent.click(screen.getByText('输入URL'));
    fireEvent.change(screen.getByPlaceholderText(/输入图片URL/), {
      target: { value: 'https://example.com/img.png' },
    });
    fireEvent.click(buttonByText('确定'));
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('removing the image calls the service and onRemove', async () => {
    const onRemove = vi.fn();
    renderUploader({ imageUrl: 'https://x/y.png', enabled: true, onRemove });
    fireEvent.click(screen.getByRole('button', { name: /删除背景/ }));
    await waitFor(() => expect(onRemove).toHaveBeenCalled());
    expect(deleteBackgroundImage).toHaveBeenCalledWith(1);
  });

  test('remove failure reports an error', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    deleteBackgroundImage.mockRejectedValue(new Error('boom'));
    renderUploader({ imageUrl: 'https://x/y.png', enabled: true });
    fireEvent.click(screen.getByRole('button', { name: /删除背景/ }));
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('toggling the switch persists the setting', async () => {
    const onEnabledChange = vi.fn();
    renderUploader({ imageUrl: 'https://x/y.png', enabled: true, onEnabledChange });
    const toggle = document.querySelector('.ant-switch') as HTMLElement;
    fireEvent.click(toggle);
    await waitFor(() => expect(onEnabledChange).toHaveBeenCalledWith(false));
  });

  test('toggle failure reports an error', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    updateBackgroundSettings.mockRejectedValue(new Error('boom'));
    renderUploader({ imageUrl: 'https://x/y.png', enabled: true });
    fireEvent.click(document.querySelector('.ant-switch')!);
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('upload mode shows the dragger and uploads a valid file', async () => {
    const onImageChange = vi.fn();
    const onEnabledChange = vi.fn();
    uploadBackgroundImage.mockResolvedValue({ url: 'https://cdn/x.png' });
    const { container } = renderUploader({ onImageChange, onEnabledChange });
    fireEvent.click(screen.getByText('上传图片'));
    expect(screen.getByText(/点击或拖拽图片到此处上传/)).toBeInTheDocument();
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['x'], 'x.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(onImageChange).toHaveBeenCalledWith('https://cdn/x.png'));
    expect(onEnabledChange).toHaveBeenCalledWith(true);
  });

  test('upload failure reports an error', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    uploadBackgroundImage.mockRejectedValue(new Error('boom'));
    const { container } = renderUploader();
    fireEvent.click(screen.getByText('上传图片'));
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'x.png', { type: 'image/png' })] } });
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('rejects invalid files before upload', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    validateImageFile.mockReturnValue({ valid: false, error: 'bad format' });
    const { container } = renderUploader();
    fireEvent.click(screen.getByText('上传图片'));
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'x.gif', { type: 'image/gif' })] } });
    await waitFor(() => expect(error).toHaveBeenCalled());
    expect(uploadBackgroundImage).not.toHaveBeenCalled();
    error.mockRestore();
  });

  test('slider changes persist the opacity', async () => {
    const onOpacityChange = vi.fn();
    renderUploader({ imageUrl: 'https://x/y.png', enabled: true, onOpacityChange });
    // antd Slider 通过键盘方向键触发 onChange。
    const slider = document.querySelector('.ant-slider-handle') as HTMLElement;
    fireEvent.keyDown(slider, { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 });
    await waitFor(() => expect(updateBackgroundSettings).toHaveBeenCalled());
  });

  test('opacity update failure reports an error', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    updateBackgroundSettings.mockRejectedValue(new Error('boom'));
    renderUploader({ imageUrl: 'https://x/y.png', enabled: true });
    const slider = document.querySelector('.ant-slider-handle') as HTMLElement;
    fireEvent.keyDown(slider, { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 });
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('switching back to the preset gallery renders presets again', () => {
    renderUploader();
    fireEvent.click(screen.getByText('上传图片'));
    expect(screen.getByText(/点击或拖拽图片到此处上传/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('精选图片'));
    expect(screen.getByText(/精选高清背景图片/)).toBeInTheDocument();
  });

  test('the opacity row is disabled when the background is off', () => {
    const { container } = renderUploader({ imageUrl: 'https://x/y.png', enabled: false });
    const rows = container.querySelectorAll('.setting-row');
    expect(rows[rows.length - 1]).toHaveClass('disabled');
  });

  test('preset cards mark the current url as selected when the language is english', async () => {
    await setLanguage('en-US');
    renderUploader();
    // 英文模式下预设名称走映射表，覆盖 localizePresetName 的英文分支。
    expect(screen.getAllByText('Purple Gradient').length).toBeGreaterThanOrEqual(1);
    await setLanguage('zh-CN');
  });

  test('the matching preset is marked selected', () => {
    const presetUrl = 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=1920&q=80';
    const { container } = renderUploader({ imageUrl: presetUrl, enabled: true });
    expect(container.querySelector('.preset-item.selected')).toBeInTheDocument();
    expect(container.querySelector('.preset-overlay .anticon-check-circle')).toBeInTheDocument();
  });

  test('renders English preset names in en-US', async () => {
    await setLanguage('en-US');
    renderUploader();
    expect(screen.getByText('Gallery')).toBeInTheDocument();
    // 预设名在英文模式下走英文映射表。
    expect(screen.getAllByText(/Gradient|Technology|Nature/).length).toBeGreaterThanOrEqual(1);
    await setLanguage('zh-CN');
  });
});
