import { useContext } from 'react';
import ThemeContext, { ThemeConfig, ThemeCategory, ThemeSchedule, ThemeEffects, ThemeUsageStats } from '../contexts/ThemeContext';

// 主题Hook的返回类型
interface UseThemeReturn {
  currentTheme: ThemeConfig;
  availableThemes: ThemeConfig[];
  switchTheme: (themeId: string) => void;
  isThemeLoading: boolean;
  
  // 分类过滤
  selectedCategory: ThemeCategory | 'all';
  setSelectedCategory: (category: ThemeCategory | 'all') => void;
  getFilteredThemes: () => ThemeConfig[];
  
  // 搜索功能
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  
  // 预览功能
  previewTheme: ThemeConfig | null;
  isPreviewMode: boolean;
  startPreview: (themeId: string) => void;
  confirmPreview: () => void;
  cancelPreview: () => void;
  
  // 收藏功能
  favorites: string[];
  toggleFavorite: (themeId: string) => void;
  
  // 自定义主题管理
  customThemes: ThemeConfig[];
  createCustomTheme: (theme: Partial<ThemeConfig>) => ThemeConfig | null;
  updateCustomTheme: (themeId: string, updates: Partial<ThemeConfig>) => boolean;
  deleteCustomTheme: (themeId: string) => boolean;
  cloneTheme: (themeId: string, newName?: string) => ThemeConfig | null;
  
  // 导入导出
  exportTheme: (themeId: string) => string | null;
  importTheme: (json: string) => { success: boolean; theme?: ThemeConfig; error?: string };
  
  // 主题调度
  schedules: ThemeSchedule[];
  createSchedule: (schedule: Omit<ThemeSchedule, 'id' | 'createdAt'>) => ThemeSchedule;
  updateSchedule: (scheduleId: string, updates: Partial<ThemeSchedule>) => boolean;
  deleteSchedule: (scheduleId: string) => boolean;
  getActiveSchedule: () => ThemeSchedule | null;
  
  // 主题特效
  effectSettings: ThemeEffects;
  updateEffectSettings: (updates: Partial<ThemeEffects>) => void;
  disableAllEffects: () => void;
  
  // 使用统计
  usageStats: ThemeUsageStats[];
  getMostUsedThemes: (limit?: number) => ThemeUsageStats[];
  getRecentlyUsedThemes: (limit?: number) => ThemeUsageStats[];
  
  // 主题推荐
  getRecommendedThemes: (limit?: number) => Array<{ theme: ThemeConfig; reason: string }>;
  
  // 便捷方法
  isDarkTheme: boolean;
  getThemeColor: (colorPath: string) => string;
  applyThemeStyles: (element: HTMLElement) => void;
}

/**
 * 自定义Hook用于主题管理
 */
export const useTheme = (): UseThemeReturn => {
  const context = useContext(ThemeContext);
  
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }

  const { 
    currentTheme, 
    availableThemes, 
    switchTheme, 
    isThemeLoading,
    selectedCategory,
    setSelectedCategory,
    getFilteredThemes,
    searchQuery,
    setSearchQuery,
    previewTheme,
    isPreviewMode,
    startPreview,
    confirmPreview,
    cancelPreview,
    favorites,
    toggleFavorite,
    customThemes,
    createCustomTheme,
    updateCustomTheme,
    deleteCustomTheme,
    cloneTheme,
    exportTheme,
    importTheme,
    schedules,
    createSchedule,
    updateSchedule,
    deleteSchedule,
    getActiveSchedule,
    effectSettings,
    updateEffectSettings,
    disableAllEffects,
    usageStats,
    getMostUsedThemes,
    getRecentlyUsedThemes,
    getRecommendedThemes
  } = context;

  // 判断是否为深色主题
  const isDarkTheme = currentTheme.id === 'dark-night';

  // 获取主题颜色的便捷方法
  const getThemeColor = (colorPath: string): string => {
    const paths = colorPath.split('.');
    let color: any = currentTheme.colors;
    
    for (const path of paths) {
      if (color && typeof color === 'object' && path in color) {
        color = color[path];
      } else {
        console.warn(`Theme color path "${colorPath}" not found`);
        return currentTheme.colors.primary; // 返回默认颜色
      }
    }
    
    return typeof color === 'string' ? color : currentTheme.colors.primary;
  };

  // 应用主题样式到特定元素
  const applyThemeStyles = (element: HTMLElement): void => {
    if (!element) return;

    // 应用主题相关的样式
    element.style.setProperty('--local-primary', currentTheme.colors.primary);
    element.style.setProperty('--local-secondary', currentTheme.colors.secondary);
    element.style.setProperty('--local-accent', currentTheme.colors.accent);
    element.style.setProperty('--local-text-primary', currentTheme.colors.textPrimary);
    element.style.setProperty('--local-text-secondary', currentTheme.colors.textSecondary);
  };

  return {
    currentTheme,
    availableThemes,
    switchTheme,
    isThemeLoading,
    selectedCategory,
    setSelectedCategory,
    getFilteredThemes,
    searchQuery,
    setSearchQuery,
    previewTheme,
    isPreviewMode,
    startPreview,
    confirmPreview,
    cancelPreview,
    favorites,
    toggleFavorite,
    customThemes,
    createCustomTheme,
    updateCustomTheme,
    deleteCustomTheme,
    cloneTheme,
    exportTheme,
    importTheme,
    schedules,
    createSchedule,
    updateSchedule,
    deleteSchedule,
    getActiveSchedule,
    effectSettings,
    updateEffectSettings,
    disableAllEffects,
    usageStats,
    getMostUsedThemes,
    getRecentlyUsedThemes,
    getRecommendedThemes,
    isDarkTheme,
    getThemeColor,
    applyThemeStyles
  };
};

export default useTheme;
