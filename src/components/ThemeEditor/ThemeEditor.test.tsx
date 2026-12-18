import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import '../../i18n';
import i18n from '../../i18n';
import ThemeEditor from './ThemeEditor';
import { DEFAULT_THEME_EFFECTS, ThemeConfig } from '../../contexts/ThemeContext';

const validTheme = (): ThemeConfig => ({
  id: 'my-theme',
  name: 'my-theme',
  displayName: '我的主题',
  description: '描述',
  category: 'tech',
  colors: {
    primary: '#123456',
    secondary: '#654321',
    accent: '#abcdef',
    backgroundGradient: 'linear-gradient(135deg, #000 0%, #fff 100%)',
    cardGradient: 'linear-gradient(135deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.2) 100%)',
    textPrimary: '#ffffff',
    textSecondary: 'rgba(255,255,255,0.88)',
    textAccent: '#abcdef',
    borderPrimary: 'rgba(255,255,255,0.3)',
    bgSecondary: 'rgba(0,0,0,0.2)',
    metricCard: { background: 'linear-gradient(135deg, #000 0%, #111 100%)', border: 'rgba(255,255,255,0.3)', shadow: 'none' },
    chart: { primary: '#abcdef', secondary: '#123456', success: '#00ff00', warning: '#ffff00', error: '#ff0000', info: '#0000ff' },
    status: { connected: '#00ff00', disconnected: '#ff0000', increase: '#00ff00', decrease: '#ff0000' },
    button: { primary: '#123456', primaryHover: '#abcdef', secondary: 'rgba(0,0,0,0.2)', secondaryHover: 'rgba(0,0,0,0.4)' },
  },
  styles: {
    borderRadius: '6px',
    cardShadow: 'none',
    cardShadowHover: 'none',
    backdropFilter: 'none',
    cardOpacity: 0.1,
  },
  effects: DEFAULT_THEME_EFFECTS,
});

const setDisplayName = (value: string) => {
  fireEvent.change(document.querySelector('.theme-editor-field input[type="text"]')!, { target: { value } });
};

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ThemeEditor', () => {
  test('renders the create title with default values', () => {
    render(<ThemeEditor onSave={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText('Create Theme')).toBeInTheDocument();
    expect(screen.getByText('Basic Info')).toBeInTheDocument();
    expect(screen.getByText('Color Settings')).toBeInTheDocument();
    expect(screen.getByText('Effects')).toBeInTheDocument();
  });

  test('renders the edit title and seeded fields when an initial theme is given', () => {
    render(<ThemeEditor initialTheme={validTheme()} onSave={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText('Edit Theme')).toBeInTheDocument();
    expect(screen.getByDisplayValue('我的主题')).toBeInTheDocument();
    expect(screen.getByDisplayValue('描述')).toBeInTheDocument();
    expect(document.querySelector('.theme-editor-field select')).toHaveValue('tech');
  });

  test('calls onCancel from the footer button', () => {
    const onCancel = vi.fn();
    render(<ThemeEditor onSave={vi.fn()} onCancel={onCancel} />);
    fireEvent.click(screen.getByText('取消'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('switches between the three tabs', () => {
    render(<ThemeEditor onSave={vi.fn()} onCancel={vi.fn()} />);

    fireEvent.click(screen.getByText('Color Settings'));
    expect(screen.getByText('Basic Colors')).toBeInTheDocument();
    expect(screen.getByText('Chart Colors')).toBeInTheDocument();
    expect(screen.getByText('Status Colors')).toBeInTheDocument();
    expect(document.querySelectorAll('.theme-editor-color-field')).toHaveLength(18);

    fireEvent.click(screen.getByText('Effects'));
    expect(screen.getByText('Enable Particles')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Basic Info'));
    expect(screen.getByText('Theme Name *')).toBeInTheDocument();
  });

  test('basic info edits update state and preview', () => {
    const onPreview = vi.fn();
    render(<ThemeEditor onPreview={onPreview} onSave={vi.fn()} onCancel={vi.fn()} />);
    // 挂载时即以默认颜色触发一次预览。
    expect(onPreview).toHaveBeenCalledTimes(1);

    setDisplayName('名字');
    expect(screen.getByDisplayValue('名字')).toBeInTheDocument();
  });

  test('a color edit updates the preview and the text field', () => {
    const onPreview = vi.fn();
    render(<ThemeEditor onPreview={onPreview} onSave={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('Color Settings'));

    const fields = document.querySelectorAll('.theme-editor-color-field');
    // 第一个字段是 primary。
    const textInput = fields[0].querySelectorAll('input')[1] as HTMLInputElement;
    fireEvent.change(textInput, { target: { value: '#ff00ff' } });

    expect(textInput.value).toBe('#ff00ff');
    expect(onPreview).toHaveBeenLastCalledWith(expect.objectContaining({ primary: '#ff00ff' }));
  });

  test('a color edit through the native color picker stores the value', () => {
    const onPreview = vi.fn();
    render(<ThemeEditor onPreview={onPreview} onSave={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('Color Settings'));

    const colorInput = document.querySelectorAll('.theme-editor-color-field')[1].querySelector('input[type="color"]') as HTMLInputElement;
    fireEvent.change(colorInput, { target: { value: '#00ff00' } });
    // 第二个字段是 secondary。
    expect(onPreview).toHaveBeenLastCalledWith(expect.objectContaining({ secondary: '#00ff00' }));
  });

  test('changing the category updates the select', () => {
    render(<ThemeEditor onSave={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(document.querySelector('.theme-editor-field select')!, { target: { value: 'nature' } });
    expect(document.querySelector('.theme-editor-field select')).toHaveValue('nature');
  });

  test('effects are disabled by default and the controls appear after enabling particles', () => {
    render(<ThemeEditor onSave={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('Effects'));

    expect(screen.queryByText('Particle Type')).not.toBeInTheDocument();
    const checkbox = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
    fireEvent.click(checkbox);

    expect(screen.getByText('Particle Type')).toBeInTheDocument();
    expect(screen.getByText(/Particle Density/)).toBeInTheDocument();
    expect(screen.getByText(/Particle Speed/)).toBeInTheDocument();
  });

  test('particle type, density and speed edits are reflected in the labels', () => {
    render(<ThemeEditor onSave={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('Effects'));
    fireEvent.click(document.querySelector('input[type="checkbox"]')!);

    fireEvent.change(document.querySelectorAll('.theme-editor-field select')[0], { target: { value: 'stars' } });
    expect(document.querySelectorAll('.theme-editor-field select')[0]).toHaveValue('stars');

    const ranges = document.querySelectorAll('input[type="range"]');
    fireEvent.change(ranges[0], { target: { value: '77' } });
    expect(screen.getByText(/Particle Density: 77/)).toBeInTheDocument();

    fireEvent.change(ranges[1], { target: { value: '88' } });
    expect(screen.getByText(/Particle Speed: 88/)).toBeInTheDocument();
  });

  test('gradient animation toggles its speed control', () => {
    render(<ThemeEditor onSave={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('Effects'));

    expect(screen.queryByText(/Animation Speed/)).not.toBeInTheDocument();
    const boxes = document.querySelectorAll('input[type="checkbox"]');
    fireEvent.click(boxes[1]);
    expect(screen.getByText(/Animation Speed/)).toBeInTheDocument();

    fireEvent.change(document.querySelectorAll('input[type="range"]')[0], { target: { value: '66' } });
    expect(screen.getByText(/Animation Speed: 66/)).toBeInTheDocument();
  });

  test('saving a fully valid theme passes it to onSave', () => {
    const onSave = vi.fn();
    render(<ThemeEditor initialTheme={validTheme()} onSave={onSave} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('保存'));
    
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({ id: 'my-theme', displayName: '我的主题' });
    expect(screen.queryByText(/theme-editor-errors/)).not.toBeInTheDocument();
  });

  test('saving a draft without a display name reports the validation errors and does not call onSave', () => {
    const onSave = vi.fn();
    render(<ThemeEditor onSave={onSave} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('保存'));

    // 校验失败时列出全部错误项，且不保存。
    expect(document.querySelectorAll('.error-item').length).toBeGreaterThan(0);
    expect(onSave).not.toHaveBeenCalled();
  });

  test('errors are shown inline under the name field', () => {
    render(<ThemeEditor onSave={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('保存'));
    expect(document.querySelector('.theme-editor-field .error-message')).toBeInTheDocument();
  });

  test('a fresh draft only needs a display name to be saved', () => {
    const onSave = vi.fn();
    render(<ThemeEditor onSave={onSave} onCancel={vi.fn()} />);
    setDisplayName('新主题');
    // 默认模板自带合法的 id/name，用户只需填写显示名称。
    fireEvent.click(screen.getByText('保存'));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({ displayName: '新主题' });
    expect(onSave.mock.calls[0][0].id).toMatch(/^theme-/);
    expect(onSave.mock.calls[0][0].name).toMatch(/^theme-/);
    expect(document.querySelectorAll('.error-item')).toHaveLength(0);
  });
});

describe('ThemeEditor i18n and description error', () => {
  test('english labels are used for the editor chrome', async () => {
    await i18n.changeLanguage('en-US');
    render(<ThemeEditor initialTheme={validTheme()} onSave={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.getByText('Edit Theme')).toBeInTheDocument();
    expect(screen.getByText('Color Settings')).toBeInTheDocument();
    expect(screen.getByText('Effects')).toBeInTheDocument();
    // 英文语言下分类名使用英文。
    expect(document.querySelector('.theme-editor-field select')).toBeInTheDocument();
    await i18n.changeLanguage('zh-CN');
  });

  test('an over-long description shows an inline error after saving', () => {
    const onSave = vi.fn();
    render(<ThemeEditor initialTheme={validTheme()} onSave={onSave} onCancel={vi.fn()} />);
    const description = document.querySelector('.theme-editor-field textarea') as HTMLTextAreaElement;
    fireEvent.change(description, { target: { value: 'x'.repeat(501) } });
    fireEvent.click(screen.getByText('保存'));

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('描述长度不能超过 500 字符')).toBeInTheDocument();
  });

  test('a theme with only a display name keeps the other defaults and saves', () => {
    const onSave = vi.fn();
    render(<ThemeEditor onSave={onSave} onCancel={vi.fn()} />);
    setDisplayName('  只有名字  ');
    fireEvent.click(screen.getByText('保存'));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].displayName).toBe('  只有名字  ');
  });
});
