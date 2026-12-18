import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { message } from 'antd';
import '../../i18n';
import i18n from '../../i18n';
import { ThemeConfig } from '../../contexts/ThemeContext';

const baseColors = {
  primary: '#123456',
  secondary: '#654321',
  accent: '#abcdef',
  backgroundGradient: 'linear-gradient(135deg, #000 0%, #fff 100%)',
  cardGradient: 'linear-gradient(135deg, #000 0%, #fff 100%)',
  textPrimary: '#ffffff',
  textSecondary: '#eeeeee',
  textAccent: '#abcdef',
  borderPrimary: 'rgba(255,255,255,0.3)',
  bgSecondary: 'rgba(0,0,0,0.2)',
  metricCard: { background: 'linear-gradient(135deg, #000 0%, #111 100%)', border: 'rgba(255,255,255,0.3)', shadow: 'none' },
  chart: { primary: '#abcdef', secondary: '#123456', success: '#00ff00', warning: '#ffff00', error: '#ff0000', info: '#0000ff' },
  status: { connected: '#00ff00', disconnected: '#ff0000', increase: '#00ff00', decrease: '#ff0000' },
  button: { primary: '#123456', primaryHover: '#abcdef', secondary: 'rgba(0,0,0,0.2)', secondaryHover: 'rgba(0,0,0,0.4)' },
};

const baseStyles = {
  borderRadius: '6px',
  cardShadow: 'none',
  cardShadowHover: 'none',
  backdropFilter: 'none',
  cardOpacity: 0.1,
};

const themeWith = (id: string, displayName: string, extra: Partial<ThemeConfig> = {}): ThemeConfig => ({
  id,
  name: id,
  displayName,
  description: `${displayName} 的描述`,
  category: 'tech',
  colors: baseColors,
  styles: baseStyles,
  ...extra,
});

const state = {
  currentTheme: themeWith('tech-blue', '科技蓝'),
  availableThemes: [themeWith('tech-blue', '科技蓝'), themeWith('dark-green', '暗夜绿')],
  switchTheme: vi.fn(),
  selectedCategory: 'all' as string,
  setSelectedCategory: vi.fn(),
  searchQuery: '',
  setSearchQuery: vi.fn(),
  getFilteredThemes: () => state.availableThemes,
  favorites: [] as string[],
  toggleFavorite: vi.fn(),
  startPreview: vi.fn(),
  isPreviewMode: false,
  previewTheme: null,
  customThemes: [] as ThemeConfig[],
  createCustomTheme: vi.fn(),
  updateCustomTheme: vi.fn(),
  deleteCustomTheme: vi.fn(),
  cloneTheme: vi.fn(),
  exportTheme: vi.fn(),
  importTheme: vi.fn(),
};

vi.mock('../../hooks/useTheme', () => ({
  useTheme: () => state,
}));

import ThemeSelector from './ThemeSelector';

let success: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  state.switchTheme = vi.fn();
  state.setSelectedCategory = vi.fn();
  state.setSearchQuery = vi.fn();
  state.toggleFavorite = vi.fn();
  state.startPreview = vi.fn();
  state.createCustomTheme = vi.fn();
  state.updateCustomTheme = vi.fn();
  state.deleteCustomTheme = vi.fn();
  state.cloneTheme = vi.fn();
  state.exportTheme = vi.fn();
  state.importTheme = vi.fn();
  state.customThemes = [];
  state.favorites = [];
  state.searchQuery = '';
  state.selectedCategory = 'all';
  state.getFilteredThemes = () => state.availableThemes;
  success = vi.spyOn(message, 'success');
  error = vi.spyOn(message, 'error');
  (URL as unknown as { createObjectURL: unknown }).createObjectURL = vi.fn(() => 'blob:x');
  (URL as unknown as { revokeObjectURL: unknown }).revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const firstCard = () => document.querySelector<HTMLElement>('.theme-option-card')!;
const customCard = () => document.querySelector<HTMLElement>('.theme-option-card.custom-theme')!;

describe('ThemeSelector action failure paths', () => {
  test('a failed clone reports the failure message', () => {
    state.cloneTheme.mockReturnValue(null);
    render(<ThemeSelector />);
    fireEvent.click(firstCard().querySelector('.clone-btn')!);
    expect(error).toHaveBeenCalledWith('主题克隆失败');
    expect(success).not.toHaveBeenCalled();
  });

  test('a failed export reports the failure message and creates no blob', () => {
    state.exportTheme.mockReturnValue(null);
    render(<ThemeSelector />);
    fireEvent.click(firstCard().querySelector('.export-btn')!);
    expect(error).toHaveBeenCalledWith('导出失败');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  test('a failed delete reports the failure message', async () => {
    state.customThemes = [themeWith('custom-1', '自定义一', { isCustom: true })];
    state.deleteCustomTheme.mockReturnValue(false);
    render(<ThemeSelector />);

    fireEvent.click(customCard().querySelector('.delete-btn')!);
    await waitFor(() => expect(document.querySelectorAll('.ant-modal-confirm-btns button')).toHaveLength(2));
    fireEvent.click(document.querySelectorAll('.ant-modal-confirm-btns button')[1]);

    expect(error).toHaveBeenCalledWith('删除失败');
  });

  test('a successful delete reports success', async () => {
    state.customThemes = [themeWith('custom-1', '自定义一', { isCustom: true })];
    state.deleteCustomTheme.mockReturnValue(true);
    render(<ThemeSelector />);

    fireEvent.click(customCard().querySelector('.delete-btn')!);
    await waitFor(() => expect(document.querySelectorAll('.ant-modal-confirm-btns button')).toHaveLength(2));
    fireEvent.click(document.querySelectorAll('.ant-modal-confirm-btns button')[1]);

    expect(success).toHaveBeenCalledWith('主题已删除');
  });

  test('a custom theme edit that fails to update reports the failure', async () => {
    state.customThemes = [themeWith('custom-1', '自定义一', { isCustom: true })];
    state.updateCustomTheme.mockReturnValue(false);
    render(<ThemeSelector />);

    fireEvent.click(customCard().querySelector('.edit-btn')!);
    await waitFor(() => expect(screen.getByText('Edit Theme')).toBeInTheDocument());
    fireEvent.click(screen.getByText('保存'));

    await waitFor(() => expect(error).toHaveBeenCalledWith('更新失败'));
  });

  test('a custom theme edit that succeeds reports success and closes the editor', async () => {
    state.customThemes = [themeWith('custom-1', '自定义一', { isCustom: true })];
    state.updateCustomTheme.mockReturnValue(true);
    render(<ThemeSelector />);

    fireEvent.click(customCard().querySelector('.edit-btn')!);
    await waitFor(() => expect(screen.getByText('Edit Theme')).toBeInTheDocument());
    fireEvent.change(screen.getByDisplayValue('自定义一'), { target: { value: '改名后' } });
    fireEvent.click(screen.getByText('保存'));

    await waitFor(() => expect(success).toHaveBeenCalledWith('主题更新成功'));
  });

  test('creating a theme that the provider rejects reports the failure', async () => {
    state.createCustomTheme.mockReturnValue(null);
    render(<ThemeSelector />);
    fireEvent.click(screen.getByText('创建主题'));

    await waitFor(() => expect(document.querySelector('.theme-editor')).not.toBeNull());
    fireEvent.click(screen.getByText('保存'));

    fireEvent.change(document.querySelector('.theme-editor-field input[type="text"]')!, { target: { value: '新主题' } });
    fireEvent.click(screen.getByText('保存'));

    expect(state.createCustomTheme).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith('创建失败');
  });

  test('an import failure without a provider error falls back to the generic message', async () => {
    state.importTheme.mockReturnValue({ success: false });
    render(<ThemeSelector />);
    fireEvent.click(screen.getByText('导入'));
    await waitFor(() => expect(document.querySelector('.import-modal-content textarea')).not.toBeNull());

    fireEvent.change(document.querySelector('.import-modal-content textarea')!, { target: { value: 'x' } });
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);
    expect(error).toHaveBeenCalledWith('导入失败');
  });

  test('the search box forwards typed text to the provider', () => {
    render(<ThemeSelector />);
    fireEvent.change(screen.getByPlaceholderText('搜索主题名称或描述...'), { target: { value: '暗夜' } });
    expect(state.setSearchQuery).toHaveBeenCalledWith('暗夜');
  });

  test('category tabs forward the selected key', () => {
    render(<ThemeSelector />);
    const tabs = document.querySelectorAll('.ant-tabs-tab');
    fireEvent.click(tabs[1]);
    expect(state.setSelectedCategory).toHaveBeenCalledWith('tech');
  });

  test('with favorites the favorites section renders cards without preview buttons', () => {
    state.favorites = ['dark-green'];
    render(<ThemeSelector style={undefined} />);
    expect(screen.getByText('我的收藏')).toBeInTheDocument();
    // 收藏区的卡片不显示预览按钮。
    expect(document.querySelectorAll('.favorites-section .preview-btn')).toHaveLength(0);
  });

  test('the english clone failure message is translated', async () => {
    await i18n.changeLanguage('en-US');
    state.cloneTheme.mockReturnValue(null);
    render(<ThemeSelector />);
    fireEvent.click(firstCard().querySelector('.clone-btn')!);
    expect(error).toHaveBeenCalledWith('Failed to clone theme');
    await i18n.changeLanguage('zh-CN');
  });
});
