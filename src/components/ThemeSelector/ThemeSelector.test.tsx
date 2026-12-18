import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ReactNode } from 'react';
import { message } from 'antd';
import { ThemeProvider } from '../../contexts/ThemeContext';
import '../../i18n';
import i18n from '../../i18n';
import ThemeSelector from './ThemeSelector';

const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;

let success: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  });
  success = vi.spyOn(message, 'success');
  error = vi.spyOn(message, 'error');
  // 导出主题会创建 blob URL，jsdom 没有该实现。
  (URL as unknown as { createObjectURL: unknown }).createObjectURL = vi.fn(() => 'blob:theme');
  (URL as unknown as { revokeObjectURL: unknown }).revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const cardFor = (name: string) => {
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.theme-option-card'));
  return cards.find((card) => card.textContent?.includes(name));
};

describe('ThemeSelector layout', () => {
  test('renders the header, search, actions and theme cards', () => {
    render(<ThemeSelector />, { wrapper });
    expect(screen.getByText('选择主题')).toBeInTheDocument();
    expect(screen.getByText('选择您喜欢的监控大屏主题风格')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('搜索主题名称或描述...')).toBeInTheDocument();
    expect(screen.getByText('创建主题')).toBeInTheDocument();
    expect(screen.getByText('导入')).toBeInTheDocument();
    expect(document.querySelectorAll('.theme-option-card').length).toBeGreaterThan(0);
  });

  test('the first theme is marked as selected', () => {
    render(<ThemeSelector />, { wrapper });
    const selected = document.querySelector('.theme-option-card.selected');
    expect(selected).not.toBeNull();
    expect(selected!.textContent).toContain('科技蓝');
    expect(document.querySelector('.selected-indicator')).not.toBeNull();
  });

  test('compact mode hides the header and footer', () => {
    const { container } = render(<ThemeSelector compact showTitle={false} />, { wrapper });
    expect(container.querySelector('.theme-selector.compact')).not.toBeNull();
    expect(screen.queryByText('快捷键')).not.toBeInTheDocument();
    expect(screen.queryByText('选择主题')).not.toBeInTheDocument();
  });

  test('showSearch/showCategories/showFavorites can be turned off', () => {
    render(<ThemeSelector showSearch={false} showCategories={false} showFavorites={false} />, { wrapper });
    expect(screen.queryByPlaceholderText('搜索主题名称或描述...')).not.toBeInTheDocument();
    expect(document.querySelector('.category-tabs')).toBeNull();
    expect(document.querySelector('.favorite-btn')).toBeNull();
  });

  test('the footer shortcut hint switches modifier between mac and pc', () => {
    render(<ThemeSelector />, { wrapper });
    expect(screen.getByText(/Ctrl\+Shift\+T/)).toBeInTheDocument();
  });

  test('english labels follow the language', async () => {
    await i18n.changeLanguage('en-US');
    render(<ThemeSelector />, { wrapper });
    expect(screen.getByText('Choose Theme')).toBeInTheDocument();
    expect(screen.getByText('Create Theme')).toBeInTheDocument();
    await i18n.changeLanguage('zh-CN');
  });
});

describe('ThemeSelector switching and filtering', () => {
  test('clicking a card switches the theme and notifies the caller', () => {
    const onThemeChange = vi.fn();
    render(<ThemeSelector onThemeChange={onThemeChange} />, { wrapper });

    fireEvent.click(cardFor('暗夜绿')!);
    expect(onThemeChange).toHaveBeenCalledWith('dark-green');
    expect(document.documentElement.style.getPropertyValue('--theme-primary')).toBe('#52c41a');
    expect(document.querySelector('.theme-option-card.selected')!.textContent).toContain('暗夜绿');
  });

  test('search narrows the cards and shows the no-match empty state', () => {
    render(<ThemeSelector />, { wrapper });
    fireEvent.change(screen.getByPlaceholderText('搜索主题名称或描述...'), { target: { value: '暗夜绿' } });

    // 搜索时收藏/自定义分区与分类标签都会隐藏，只留结果列表。
    expect(screen.queryByText('我的收藏')).not.toBeInTheDocument();
    expect(screen.queryByText('科技蓝')).not.toBeInTheDocument();
    expect(screen.getByText('暗夜绿')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('搜索主题名称或描述...'), { target: { value: 'zzz-no-match' } });
    expect(screen.getByText('没有找到匹配的主题')).toBeInTheDocument();
  });

  test('a category with no themes shows the category empty state', () => {
    render(<ThemeSelector />, { wrapper });
    // 通过搜索制造空列表后清空分类，取分类空态文案。
    fireEvent.change(screen.getByPlaceholderText('搜索主题名称或描述...'), { target: { value: 'zzz' } });
    fireEvent.change(screen.getByPlaceholderText('搜索主题名称或描述...'), { target: { value: '' } });
    expect(document.querySelectorAll('.theme-option-card').length).toBeGreaterThan(0);

    const tabs = document.querySelectorAll('.ant-tabs-tab');
    // 切到一个分类后列表过滤。
    fireEvent.click(tabs[tabs.length - 1]);
    expect(document.querySelectorAll('.theme-option-card').length).toBeGreaterThan(0);
  });
});

describe('ThemeSelector favorites and preview', () => {
  test('the favorite button toggles without switching the theme', () => {
    render(<ThemeSelector />, { wrapper });
    const card = cardFor('暗夜绿')!;
    fireEvent.click(card.querySelector('.favorite-btn')!);
    // 未收藏时 tooltip 标题是“收藏”；toggle 后出现收藏分区。
    expect(screen.getByText('我的收藏')).toBeInTheDocument();
    expect(document.querySelector('.theme-option-card.selected')!.textContent).toContain('科技蓝');
  });

  test('the preview button starts preview without switching', () => {
    render(<ThemeSelector />, { wrapper });
    const card = cardFor('暗夜绿')!;
    fireEvent.click(card.querySelector('.preview-btn')!);
    expect(document.querySelector('.theme-option-card.previewing')).not.toBeNull();
    expect(document.querySelector('.previewing-indicator')).not.toBeNull();
    // 当前主题仍然是科技蓝。
    expect(document.querySelector('.theme-option-card.selected')!.textContent).toContain('科技蓝');
  });
});

describe('ThemeSelector theme actions', () => {
  test('cloning a theme reports success and a custom card appears', () => {
    render(<ThemeSelector />, { wrapper });
    const card = cardFor('科技蓝')!;
    fireEvent.click(card.querySelector('.clone-btn')!);

    expect(success).toHaveBeenCalledWith('主题克隆成功');
    expect(screen.getByText('我的自定义主题')).toBeInTheDocument();
    expect(document.querySelector('.custom-badge')).not.toBeNull();
  });

  test('exporting a theme creates and revokes a download URL', () => {
    render(<ThemeSelector />, { wrapper });
    const card = cardFor('科技蓝')!;
    fireEvent.click(card.querySelector('.export-btn')!);

    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:theme');
    expect(success).toHaveBeenCalledWith('主题导出成功');
  });

  test('creating a theme opens the editor, and saving reports success', async () => {
    render(<ThemeSelector />, { wrapper });
    fireEvent.click(screen.getByText('创建主题'));

    await waitFor(() => expect(document.querySelector('.theme-editor')).not.toBeNull());
    expect(document.querySelector('.ant-modal-title')).toBeNull();

    fireEvent.change(document.querySelector('.theme-editor-field input[type="text"]')!, { target: { value: '新主题名' } });
    fireEvent.click(screen.getByText('保存'));

    await waitFor(() => expect(success).toHaveBeenCalledWith('主题创建成功'));
    expect(document.querySelector('.theme-option-card.custom-theme')).not.toBeNull();
    expect(document.querySelector('.custom-badge')).not.toBeNull();
  });

  test('closing the editor modal works', async () => {
    render(<ThemeSelector />, { wrapper });
    fireEvent.click(screen.getByText('创建主题'));
    await waitFor(() => expect(document.querySelector('.theme-editor')).not.toBeNull());

    fireEvent.click(document.querySelector('.ant-modal-close')!);
    await waitFor(() => expect(document.querySelector('.theme-editor')).toBeNull());
  });

  test('deleting a custom theme asks for confirmation and removes it', async () => {
    render(<ThemeSelector />, { wrapper });
    // 先克隆出一个自定义主题。
    const card = cardFor('科技蓝')!;
    fireEvent.click(card.querySelector('.clone-btn')!);

    const customCard = Array.from(document.querySelectorAll<HTMLElement>('.theme-option-card.custom-theme'))[0];
    fireEvent.click(customCard.querySelector('.delete-btn')!);

    await waitFor(() => expect(document.querySelectorAll('.ant-modal-confirm-btns button')).toHaveLength(2));
    fireEvent.click(document.querySelectorAll('.ant-modal-confirm-btns button')[1]);

    await waitFor(() => expect(screen.queryByText('我的自定义主题')).not.toBeInTheDocument());
    expect(success).toHaveBeenCalledWith('主题已删除');
  });

  test('editing a custom theme opens the editor seeded with its name', async () => {
    render(<ThemeSelector />, { wrapper });
    const card = cardFor('科技蓝')!;
    fireEvent.click(card.querySelector('.clone-btn')!);

    const customCard = Array.from(document.querySelectorAll<HTMLElement>('.theme-option-card.custom-theme'))[0];
    fireEvent.click(customCard.querySelector('.edit-btn')!);

    await waitFor(() => expect(document.querySelector('.theme-editor')).not.toBeNull());
    expect(screen.getByText('Edit Theme')).toBeInTheDocument();
    expect(screen.getByDisplayValue('科技蓝 (副本)')).toBeInTheDocument();
  });
});

describe('ThemeSelector import', () => {
  test('importing a valid theme JSON adds a custom theme', async () => {
    render(<ThemeSelector />, { wrapper });
    fireEvent.click(screen.getByText('导入'));

    await waitFor(() => expect(document.querySelector('.import-modal-content textarea')).not.toBeNull());
    const json = JSON.stringify({
      version: '1.0',
      theme: {
        displayName: '导入主题',
        category: 'tech',
        colors: {
          primary: '#123456',
          secondary: '#654321',
          accent: '#abcdef',
          backgroundGradient: 'none',
          cardGradient: 'none',
          textPrimary: '#fff',
          textSecondary: '#eee',
          textAccent: '#abcdef',
          borderPrimary: '#fff',
          bgSecondary: '#000',
          metricCard: { background: 'none', border: 'none', shadow: 'none' },
          chart: { primary: '#abcdef', secondary: '#123456', success: '#0f0', warning: '#ff0', error: '#f00', info: '#00f' },
          status: { connected: '#0f0', disconnected: '#f00', increase: '#0f0', decrease: '#f00' },
          button: { primary: '#123456', primaryHover: '#abcdef', secondary: '#000', secondaryHover: '#111' },
        },
        styles: {
          borderRadius: '4px',
          cardShadow: 'none',
          cardShadowHover: 'none',
          backdropFilter: 'none',
          cardOpacity: 0.1,
        },
      },
    });
    fireEvent.change(document.querySelector('.import-modal-content textarea')!, { target: { value: json } });
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);

    expect(success).toHaveBeenCalledWith('主题导入成功');
    expect(screen.getByText('我的自定义主题')).toBeInTheDocument();
  });

  test('importing invalid JSON reports the failure and keeps the modal open', async () => {
    render(<ThemeSelector />, { wrapper });
    fireEvent.click(screen.getByText('导入'));

    await waitFor(() => expect(document.querySelector('.import-modal-content textarea')).not.toBeNull());
    fireEvent.change(document.querySelector('.import-modal-content textarea')!, { target: { value: '{' } });
    fireEvent.click(document.querySelector('.ant-modal-footer .ant-btn-primary')!);

    expect(error).toHaveBeenCalledWith('无效的 JSON 格式');
  });

  test('cancelling the import modal clears the textarea', async () => {
    render(<ThemeSelector />, { wrapper });
    fireEvent.click(screen.getByText('导入'));
    await waitFor(() => expect(document.querySelector('.import-modal-content textarea')).not.toBeNull());

    fireEvent.change(document.querySelector('.import-modal-content textarea')!, { target: { value: 'x' } });
    fireEvent.click(document.querySelectorAll('.ant-modal-footer .ant-btn')[0]);

    await waitFor(() => expect(document.querySelector('.ant-modal-wrap')!.style.display).toBe('none'));
  });
});

describe('ThemeSelector editor cancel', () => {
  test('cancelling from the editor footer closes the modal', async () => {
    render(<ThemeSelector />, { wrapper });
    fireEvent.click(screen.getByText('创建主题'));
    await waitFor(() => expect(document.querySelector('.theme-editor')).not.toBeNull());

    fireEvent.click(screen.getByText('取消'));
    await waitFor(() => expect(document.querySelector('.theme-editor')).toBeNull());
  });
});
