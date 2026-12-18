import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ReactNode } from 'react';
import { ThemeProvider } from '../contexts/ThemeContext';
import i18n from '../i18n';
import { useTheme } from './useTheme';

const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useTheme', () => {
  test('throws outside a provider', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useTheme())).toThrow('useTheme must be used within a ThemeProvider');
    error.mockRestore();
  });

  test('exposes the provider state and helpers', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.currentTheme.id).toBe('tech-blue');
    expect(result.current.availableThemes.length).toBeGreaterThan(0);
    expect(result.current.isThemeLoading).toBe(false);
    expect(typeof result.current.switchTheme).toBe('function');
    expect(typeof result.current.cloneTheme).toBe('function');
  });

  test('isDarkTheme is false for the built-in themes', () => {
    // 内置主题列表里没有 dark-night；true 分支见 useTheme.dark.test.tsx。
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.isDarkTheme).toBe(false);
    act(() => { result.current.switchTheme('minimal-black'); });
    expect(result.current.isDarkTheme).toBe(false);
  });

  test('getThemeColor resolves nested string paths', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.getThemeColor('primary')).toBe('#1890ff');
    expect(result.current.getThemeColor('chart.success')).toBe('#52c41a');
    expect(result.current.getThemeColor('status.connected')).toBe('#52c41a');
    expect(result.current.getThemeColor('metricCard.border')).toBeTruthy();
  });

  test('a missing path warns and falls back to the primary color', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.getThemeColor('nope.missing')).toBe('#1890ff');
    expect(warn).toHaveBeenCalledWith('Theme color path "nope.missing" not found');

    expect(result.current.getThemeColor('chart')).toBe('#1890ff');
    warn.mockRestore();
  });

  test('applyThemeStyles writes the local CSS variables on an element', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    const element = document.createElement('div');

    act(() => { result.current.applyThemeStyles(element); });

    expect(element.style.getPropertyValue('--local-primary')).toBe('#1890ff');
    expect(element.style.getPropertyValue('--local-secondary')).toBe('#0050b3');
    expect(element.style.getPropertyValue('--local-accent')).toBe('#40a9ff');
    expect(element.style.getPropertyValue('--local-text-primary')).toBe('#ffffff');
    expect(element.style.getPropertyValue('--local-text-secondary')).toBeTruthy();
  });

  test('applyThemeStyles tolerates a null element', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(() => result.current.applyThemeStyles(null as unknown as HTMLElement)).not.toThrow();
  });

  test('switching the theme changes the local CSS variables', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    const element = document.createElement('div');

    act(() => { result.current.switchTheme('cyberpunk'); });
    act(() => { result.current.applyThemeStyles(element); });

    const primary = result.current.currentTheme.colors.primary;
    expect(element.style.getPropertyValue('--local-primary')).toBe(primary);
  });

  test('the full hook surface is forwarded from the context', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    const keys: Array<keyof typeof result.current> = [
      'selectedCategory', 'setSelectedCategory', 'getFilteredThemes',
      'searchQuery', 'setSearchQuery', 'previewTheme', 'isPreviewMode',
      'startPreview', 'confirmPreview', 'cancelPreview', 'favorites',
      'toggleFavorite', 'customThemes', 'createCustomTheme', 'updateCustomTheme',
      'deleteCustomTheme', 'cloneTheme', 'exportTheme', 'importTheme',
      'schedules', 'createSchedule', 'updateSchedule', 'deleteSchedule',
      'getActiveSchedule', 'effectSettings', 'updateEffectSettings',
      'disableAllEffects', 'usageStats', 'getMostUsedThemes',
      'getRecentlyUsedThemes', 'getRecommendedThemes',
    ];
    keys.forEach((key) => expect(result.current[key]).toBeDefined());
  });
});
