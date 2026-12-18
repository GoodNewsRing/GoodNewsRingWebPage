import { renderHook } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

const hoisted = vi.hoisted(() => {
  const theme = {
    id: 'dark-night',
    colors: { primary: '#111111', secondary: '#222222', accent: '#333333', textPrimary: '#ffffff', textSecondary: '#eeeeee' },
  };
  return { theme };
});

vi.mock('../contexts/ThemeContext', async () => {
  const actual = await vi.importActual<typeof import('../contexts/ThemeContext')>('../contexts/ThemeContext');
  const { createContext } = await import('react');
  const noop = () => {};
  const contextValue = {
    currentTheme: { ...hoisted.theme, name: 'dark-night', displayName: '暗夜', description: '', category: 'minimal' },
    availableThemes: [],
    switchTheme: noop,
    isThemeLoading: false,
    selectedCategory: 'all',
    setSelectedCategory: noop,
    getFilteredThemes: () => [],
    searchQuery: '',
    setSearchQuery: noop,
    previewTheme: null,
    isPreviewMode: false,
    startPreview: noop,
    confirmPreview: noop,
    cancelPreview: noop,
    favorites: [],
    toggleFavorite: noop,
    customThemes: [],
    createCustomTheme: () => null,
    updateCustomTheme: () => false,
    deleteCustomTheme: () => false,
    cloneTheme: () => null,
    exportTheme: () => null,
    importTheme: () => ({ success: false }),
    schedules: [],
    createSchedule: noop,
    updateSchedule: () => false,
    deleteSchedule: () => false,
    getActiveSchedule: () => null,
    effectSettings: { particleEnabled: false, particleDensity: 30, particleSpeed: 50, particleType: 'dots', gradientAnimation: false, animationSpeed: 50 },
    updateEffectSettings: noop,
    disableAllEffects: noop,
    usageStats: [],
    getMostUsedThemes: () => [],
    getRecentlyUsedThemes: () => [],
    getRecommendedThemes: () => [],
  };
  return { ...actual, default: createContext(contextValue) };
});

import { useTheme } from './useTheme';

describe('useTheme with a dark theme', () => {
  test('isDarkTheme reports true for dark-night', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.isDarkTheme).toBe(true);
    expect(result.current.currentTheme.id).toBe('dark-night');
  });

  test('applyThemeStyles writes the dark theme colors', () => {
    const { result } = renderHook(() => useTheme());
    const element = document.createElement('div');
    result.current.applyThemeStyles(element);
    expect(element.style.getPropertyValue('--local-primary')).toBe('#111111');
  });
});
