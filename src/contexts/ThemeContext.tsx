import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { findSimilarThemes, isWarmColor, isCoolColor } from '../utils/colorContrast';
import i18n from '../i18n';
import { getLocalizedThemeCategory, getLocalizedThemeName } from '../utils/themeI18n';

// 主题分类类型
export type ThemeCategory = 'tech' | 'nature' | 'minimal' | 'vibrant';

// 主题分类信息
export interface ThemeCategoryInfo {
  id: ThemeCategory;
  name: string;
  displayName: string;
  icon: string;
}

// 主题分类定义
export const THEME_CATEGORIES: ThemeCategoryInfo[] = [
  { id: 'tech', name: 'tech', displayName: '科技风', icon: 'RocketOutlined' },
  { id: 'nature', name: 'nature', displayName: '自然风', icon: 'CloudOutlined' },
  { id: 'minimal', name: 'minimal', displayName: '极简风', icon: 'BorderOutlined' },
  { id: 'vibrant', name: 'vibrant', displayName: '炫彩风', icon: 'StarOutlined' },
];

// 主题特效类型
export type ParticleType = 'dots' | 'lines' | 'stars' | 'snow';

// 主题特效配置接口
export interface ThemeEffects {
  particleEnabled: boolean;     // 是否启用粒子效果
  particleDensity: number;      // 粒子密度 (1-100)
  particleSpeed: number;        // 粒子速度 (1-100)
  particleType: ParticleType;   // 粒子类型
  gradientAnimation: boolean;   // 是否启用渐变动画
  animationSpeed: number;       // 动画速度 (1-100)
}

// 默认特效配置
export const DEFAULT_THEME_EFFECTS: ThemeEffects = {
  particleEnabled: false,
  particleDensity: 30,
  particleSpeed: 50,
  particleType: 'dots',
  gradientAnimation: false,
  animationSpeed: 50,
};

// 主题调度接口
export interface ThemeSchedule {
  id: string;
  name: string;
  themeId: string;
  startTime: string;            // HH:mm 格式
  endTime: string;              // HH:mm 格式
  enabled: boolean;
  createdAt: string;
  type: 'custom' | 'daynight';  // 自定义时间或日夜模式
  daylightThemeId?: string;     // 日间主题（日夜模式）
  nightThemeId?: string;        // 夜间主题（日夜模式）
}

// 主题使用统计接口
export interface ThemeUsageStats {
  themeId: string;
  totalDuration: number;        // 总使用时长（毫秒）
  lastUsed: string;             // 最后使用时间
  usageCount: number;           // 使用次数
}

// 主题配置接口
export interface ThemeConfig {
  id: string;
  name: string;
  displayName: string;
  description: string;
  category: ThemeCategory; // 主题分类
  // 新增字段 - 自定义主题支持
  isCustom?: boolean;           // 是否为自定义主题
  basedOn?: string;             // 基于哪个主题创建（克隆时）
  createdAt?: string;           // 创建时间
  effects?: ThemeEffects;       // 主题特效配置
  colors: {
    // 背景色
    primary: string;
    secondary: string;
    accent: string;
    
    // 渐变背景
    backgroundGradient: string;
    cardGradient: string;
    
    // 文字颜色
    textPrimary: string;
    textSecondary: string;
    textAccent: string;

    // 边框和背景颜色
    borderPrimary: string;
    bgSecondary: string;

    // 指标卡片颜色
    metricCard: {
      background: string;
      border: string;
      shadow: string;
    };
    
    // 图表颜色
    chart: {
      primary: string;
      secondary: string;
      success: string;
      warning: string;
      error: string;
      info: string;
    };
    
    // 状态颜色
    status: {
      connected: string;
      disconnected: string;
      increase: string;
      decrease: string;
    };
    
    // 按钮颜色
    button: {
      primary: string;
      primaryHover: string;
      secondary: string;
      secondaryHover: string;
    };
  };
  
  // 样式配置
  styles: {
    borderRadius: string;
    cardShadow: string;
    cardShadowHover: string;
    backdropFilter: string;
    cardOpacity: number;
  };
}

// 主题上下文接口
interface ThemeContextType {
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
}

// 创建主题上下文
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/** 把 HH:mm 换成一天中的分钟数。非法输入得到 NaN，调用方的比较自然为 false。 */
export const parseTimeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

/**
 * 当前时刻生效的调度：只看启用的，窗口含当前分钟（跨午夜的窗口反向判断），
 * 多个同时命中时取最近创建的那个。
 */
export const selectActiveSchedule = (schedules: ThemeSchedule[], now: Date): ThemeSchedule | null => {
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const matching = schedules.filter((schedule) => {
    if (!schedule.enabled) return false;
    const startMinutes = parseTimeToMinutes(schedule.startTime);
    const endMinutes = parseTimeToMinutes(schedule.endTime);
    // 非法时间得到 NaN，NaN 比较恒为 false，会把坏数据误判成跨午夜窗口。
    if (!Number.isFinite(startMinutes) || !Number.isFinite(endMinutes)) return false;
    if (startMinutes <= endMinutes) {
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    }
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  });

  if (matching.length === 0) return null;
  return matching.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
};

/**
 * 调度要求当前使用的主题：日夜模式按 6 点到 18 点算白天，其余用调度自身的主题。
 * 没有生效调度时返回 null。
 */
export type ThemeTone = 'warm' | 'cool' | 'neutral';

/** 只看主色：暖、冷，两者都不是时为中性。 */
export const themeTone = (theme: ThemeConfig): ThemeTone => {
  if (isWarmColor(theme.colors.primary)) return 'warm';
  if (isCoolColor(theme.colors.primary)) return 'cool';
  return 'neutral';
};

/** 与收藏主题颜色相近的推荐理由。 */
export const favoriteSimilarityReason = (favorite: ThemeConfig, language: string): string => {
  const name = getLocalizedThemeName(favorite.id, favorite.displayName, language);
  return language === 'en-US'
    ? `Similar style to your favorite "${name}"`
    : `与您收藏的「${name}」风格相似`;
};

/** 与当前主题冷暖色调一致的推荐理由。中性色调没有对应文案。 */
export const toneMatchReason = (tone: Exclude<ThemeTone, 'neutral'>, language: string): string => {
  if (language === 'en-US') {
    return tone === 'warm'
      ? 'Warm-toned theme close to your current style'
      : 'Cool-toned theme close to your current style';
  }
  return tone === 'warm' ? '暖色调主题，与当前风格相近' : '冷色调主题，与当前风格相近';
};

/** 与常用主题同分类的推荐理由。 */
export const frequentCategoryReason = (category: string, language: string): string => {
  const label = getLocalizedThemeCategory(category, language);
  return language === 'en-US'
    ? `Theme from your frequently used "${label}" category`
    : `您常用的「${label}」分类主题`;
};

export interface ThemeRecommendationInput {
  themes: ThemeConfig[];
  favorites: string[];
  currentTheme: ThemeConfig | null;
  mostUsed: ThemeUsageStats[];
  language: string;
  limit?: number;
  /** 每个收藏主题的相似主题，默认取颜色相似度最高的三个。 */
  similarTo?: (favorite: ThemeConfig) => Array<{ theme: ThemeConfig; similarity: number }>;
}

/**
 * 推荐排序：与收藏主题颜色相似（按相似度计分）优先，其次同冷暖色调（50 分），
 * 最后是常用主题所在分类的其他主题（30 分）。收藏、当前主题和已推荐过的都跳过。
 */
export const recommendThemes = ({
  themes,
  favorites,
  currentTheme,
  mostUsed,
  language,
  limit = 5,
  similarTo = (favorite) => findSimilarThemes(favorite, themes, 3),
}: ThemeRecommendationInput): Array<{ theme: ThemeConfig; reason: string }> => {
  const recommendations: Array<{ theme: ThemeConfig; reason: string; score: number }> = [];
  const already = (id: string) => recommendations.some((item) => item.theme.id === id);

  themes
    .filter((theme) => favorites.includes(theme.id))
    .forEach((favorite) => {
      similarTo(favorite).forEach(({ theme, similarity }) => {
        if (favorites.includes(theme.id) || theme.id === currentTheme?.id || already(theme.id)) return;
        recommendations.push({ theme, reason: favoriteSimilarityReason(favorite, language), score: similarity });
      });
    });

  if (currentTheme) {
    const currentTone = themeTone(currentTheme);
    themes.forEach((theme) => {
      if (theme.id === currentTheme.id || favorites.includes(theme.id) || already(theme.id)) return;
      const tone = themeTone(theme);
      if (currentTone !== 'neutral' && tone === currentTone) {
        recommendations.push({ theme, reason: toneMatchReason(tone, language), score: 50 });
      }
    });
  }

  if (mostUsed.length > 0) {
    const usedCategories = new Set(
      mostUsed
        .map((stat) => themes.find((theme) => theme.id === stat.themeId)?.category)
        .filter((category): category is ThemeCategory => category !== undefined),
    );
    themes.forEach((theme) => {
      if (theme.id === currentTheme?.id || favorites.includes(theme.id) || already(theme.id)) return;
      if (mostUsed.some((stat) => stat.themeId === theme.id)) return;
      if (!usedCategories.has(theme.category)) return;
      recommendations.push({ theme, reason: frequentCategoryReason(theme.category, language), score: 30 });
    });
  }

  return recommendations
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ theme, reason }) => ({ theme, reason }));
};

export const scheduledThemeId = (schedule: ThemeSchedule | null, now: Date): string | null => {
  if (!schedule) return null;
  if (schedule.type !== 'daynight') return schedule.themeId;
  const isDaytime = now.getHours() >= 6 && now.getHours() < 18;
  return (isDaytime ? schedule.daylightThemeId : schedule.nightThemeId) ?? null;
};

// 主题提供者组件
interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  // 首帧用默认主题占位，挂载 effect 再按本地存储覆盖，所以对外始终有当前主题。
  const [currentTheme, setCurrentTheme] = useState<ThemeConfig>(() => BUILTIN_THEMES[0]);
  const [isThemeLoading, setIsThemeLoading] = useState(true);
  // 分类过滤状态
  const [selectedCategory, setSelectedCategory] = useState<ThemeCategory | 'all'>('all');
  // 搜索状态
  const [searchQuery, setSearchQuery] = useState('');
  // 预览状态
  const [previewTheme, setPreviewTheme] = useState<ThemeConfig | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previousTheme, setPreviousTheme] = useState<ThemeConfig | null>(null);
  // 收藏状态
  const [favorites, setFavorites] = useState<string[]>([]);
  // 自定义主题状态
  const [customThemes, setCustomThemes] = useState<ThemeConfig[]>([]);
  // 主题调度状态
  const [schedules, setSchedules] = useState<ThemeSchedule[]>([]);
  // 主题特效状态
  const [effectSettings, setEffectSettings] = useState<ThemeEffects>(DEFAULT_THEME_EFFECTS);
  // 使用统计状态
  const [usageStats, setUsageStats] = useState<ThemeUsageStats[]>([]);
  const [themeStartTime, setThemeStartTime] = useState<number>(Date.now());

  // 获取所有可用主题（内置主题在模块级常量里，自定义主题追加在后）
  const getAvailableThemes = (): ThemeConfig[] => [...BUILTIN_THEMES, ...customThemes];

  const availableThemes = getAvailableThemes();

  // 从本地存储加载主题
  const loadThemeFromStorage = (): string => {
    try {
      return localStorage.getItem('dashboard-theme') || 'tech-blue';
    } catch (error) {
      console.warn('Failed to load theme from localStorage:', error);
      return 'tech-blue';
    }
  };

  // 保存主题到本地存储
  const saveThemeToStorage = (themeId: string): void => {
    try {
      localStorage.setItem('dashboard-theme', themeId);
    } catch (error) {
      console.warn('Failed to save theme to localStorage:', error);
    }
  };

  // 切换主题
  const switchTheme = (themeId: string): void => {
    const allThemes = [...availableThemes, ...customThemes];
    const theme = allThemes.find(t => t.id === themeId);
    if (theme) {
      const duration = Date.now() - themeStartTime;
      updateUsageStats(currentTheme.id, duration);

      setCurrentTheme(theme);
      setThemeStartTime(Date.now());
      saveThemeToStorage(themeId);
      applyThemeToDOM(theme);
      // 退出预览模式
      setIsPreviewMode(false);
      setPreviewTheme(null);
      setPreviousTheme(null);
    }
  };

  // 获取过滤后的主题列表
  const getFilteredThemes = (): ThemeConfig[] => {
    // 合并内置主题和自定义主题
    let filtered = [...availableThemes, ...customThemes];
    
    // 按分类过滤
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(theme => theme.category === selectedCategory);
    }
    
    // 按搜索词过滤
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(theme => 
        theme.displayName.toLowerCase().includes(query) ||
        theme.description.toLowerCase().includes(query)
      );
    }
    
    return filtered;
  };

  // 开始预览主题
  const startPreview = (themeId: string): void => {
    const allThemes = [...availableThemes, ...customThemes];
    const theme = allThemes.find(t => t.id === themeId);
    if (theme) {
      if (!isPreviewMode) {
        setPreviousTheme(currentTheme);
      }
      setPreviewTheme(theme);
      setIsPreviewMode(true);
      applyThemeToDOM(theme);
    }
  };

  // 确认预览，应用主题
  const confirmPreview = (): void => {
    if (previewTheme) {
      setCurrentTheme(previewTheme);
      saveThemeToStorage(previewTheme.id);
      setIsPreviewMode(false);
      setPreviewTheme(null);
      setPreviousTheme(null);
    }
  };

  // 取消预览，恢复之前的主题
  const cancelPreview = (): void => {
    if (previousTheme) {
      setCurrentTheme(previousTheme);
      applyThemeToDOM(previousTheme);
    }
    setIsPreviewMode(false);
    setPreviewTheme(null);
    setPreviousTheme(null);
  };

  // 切换收藏状态
  const toggleFavorite = (themeId: string): void => {
    setFavorites(prev => {
      const newFavorites = prev.includes(themeId)
        ? prev.filter(id => id !== themeId)
        : [...prev, themeId];
      // 保存到本地存储
      try {
        localStorage.setItem('dashboard-theme-favorites', JSON.stringify(newFavorites));
      } catch (error) {
        console.warn('Failed to save favorites to localStorage:', error);
      }
      return newFavorites;
    });
  };

  // 从本地存储加载收藏
  const loadFavoritesFromStorage = (): string[] => {
    try {
      const saved = localStorage.getItem('dashboard-theme-favorites');
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.warn('Failed to load favorites from localStorage:', error);
      return [];
    }
  };

  // 从本地存储加载自定义主题
  const loadCustomThemesFromStorage = (): ThemeConfig[] => {
    try {
      const saved = localStorage.getItem('dashboard-custom-themes');
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.warn('Failed to load custom themes from localStorage:', error);
      return [];
    }
  };

  // 保存自定义主题到本地存储
  const saveCustomThemesToStorage = (themes: ThemeConfig[]): void => {
    try {
      localStorage.setItem('dashboard-custom-themes', JSON.stringify(themes));
    } catch (error) {
      console.warn('Failed to save custom themes to localStorage:', error);
    }
  };

  // 生成唯一ID
  const generateThemeId = (): string => {
    return `custom-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  };

  // 创建自定义主题
  const createCustomTheme = (theme: Partial<ThemeConfig>): ThemeConfig | null => {
    if (!theme.displayName || !theme.colors || !theme.styles || !theme.category) {
      console.warn('Invalid theme configuration');
      return null;
    }

    const newTheme: ThemeConfig = {
      id: generateThemeId(),
      name: theme.name || `custom-${Date.now()}`,
      displayName: theme.displayName,
      description: theme.description || '',
      category: theme.category,
      colors: theme.colors,
      styles: theme.styles,
      isCustom: true,
      createdAt: new Date().toISOString(),
      effects: theme.effects,
    };

    setCustomThemes(prev => {
      const updated = [...prev, newTheme];
      saveCustomThemesToStorage(updated);
      return updated;
    });

    return newTheme;
  };

  // 更新自定义主题
  const updateCustomTheme = (themeId: string, updates: Partial<ThemeConfig>): boolean => {
    const themeIndex = customThemes.findIndex(t => t.id === themeId);
    if (themeIndex === -1) {
      console.warn('Theme not found:', themeId);
      return false;
    }

    setCustomThemes(prev => {
      const updated = [...prev];
      updated[themeIndex] = { ...updated[themeIndex], ...updates };
      saveCustomThemesToStorage(updated);
      return updated;
    });

    return true;
  };

  // 删除自定义主题
  const deleteCustomTheme = (themeId: string): boolean => {
    const themeIndex = customThemes.findIndex(t => t.id === themeId);
    if (themeIndex === -1) {
      console.warn('Theme not found:', themeId);
      return false;
    }

    setCustomThemes(prev => {
      const updated = prev.filter(t => t.id !== themeId);
      saveCustomThemesToStorage(updated);
      return updated;
    });

    // 如果当前主题被删除，切换到默认主题
    if (currentTheme.id === themeId) {
      switchTheme('tech-blue');
    }

    return true;
  };

  // 克隆主题
  const cloneTheme = (themeId: string, newName?: string): ThemeConfig | null => {
    const allThemes = [...availableThemes, ...customThemes];
    const sourceTheme = allThemes.find(t => t.id === themeId);
    if (!sourceTheme) {
      console.warn('Source theme not found:', themeId);
      return null;
    }

    const isEn = i18n.language === 'en-US';
    const clonedTheme: ThemeConfig = {
      ...sourceTheme,
      id: generateThemeId(),
      name: `${sourceTheme.name}-clone-${Date.now()}`,
      displayName: newName || `${sourceTheme.displayName} ${isEn ? '(Copy)' : '(副本)'}`,
      description: isEn ? `Based on ${sourceTheme.displayName}` : `基于 ${sourceTheme.displayName} 创建`,
      isCustom: true,
      basedOn: sourceTheme.id,
      createdAt: new Date().toISOString(),
    };

    setCustomThemes(prev => {
      const updated = [...prev, clonedTheme];
      saveCustomThemesToStorage(updated);
      return updated;
    });

    return clonedTheme;
  };

  // 导出主题为 JSON
  const exportTheme = (themeId: string): string | null => {
    const allThemes = [...availableThemes, ...customThemes];
    const theme = allThemes.find(t => t.id === themeId);
    if (!theme) {
      console.warn('Theme not found:', themeId);
      return null;
    }

    const exportData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      theme: {
        name: theme.name,
        displayName: theme.displayName,
        description: theme.description,
        category: theme.category,
        colors: theme.colors,
        styles: theme.styles,
        effects: theme.effects,
      },
    };

    return JSON.stringify(exportData, null, 2);
  };

  // 导入主题
  const importTheme = (json: string): { success: boolean; theme?: ThemeConfig; error?: string } => {
    try {
      const isEn = i18n.language === 'en-US';
      const data = JSON.parse(json);
      
      // 验证版本
      if (!data.version || !data.theme) {
        return {
          success: false,
          error: i18n.language === 'en-US' ? 'Invalid theme file format' : '无效的主题文件格式'
        };
      }

      const { theme } = data;
      
      // 验证必填字段
      if (!theme.displayName || !theme.colors || !theme.styles || !theme.category) {
        return {
          success: false,
          error: i18n.language === 'en-US' ? 'Incomplete theme configuration' : '主题配置不完整'
        };
      }

      // 创建新主题
      // 必填字段已在上面校验过，createCustomTheme 这里不会返回 null。
      const newTheme = createCustomTheme({
        name: theme.name || `imported-${Date.now()}`,
        displayName: `${theme.displayName} ${isEn ? '(Imported)' : '(导入)'}`,
        description: theme.description || '',
        category: theme.category,
        colors: theme.colors,
        styles: theme.styles,
        effects: theme.effects,
      }) as ThemeConfig;

      return { success: true, theme: newTheme };
    } catch (error) {
      return {
        success: false,
        error: i18n.language === 'en-US' ? 'Invalid JSON format' : '无效的 JSON 格式'
      };
    }
  };

  // ========== 主题调度功能 ==========

  // 从本地存储加载调度
  const loadSchedulesFromStorage = (): ThemeSchedule[] => {
    try {
      const saved = localStorage.getItem('dashboard-theme-schedules');
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.warn('Failed to load schedules from localStorage:', error);
      return [];
    }
  };

  // 保存调度到本地存储
  const saveSchedulesToStorage = (scheduleList: ThemeSchedule[]): void => {
    try {
      localStorage.setItem('dashboard-theme-schedules', JSON.stringify(scheduleList));
    } catch (error) {
      console.warn('Failed to save schedules to localStorage:', error);
    }
  };

  // 生成调度ID
  const generateScheduleId = (): string => {
    return `schedule-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  };

  // 创建调度
  const createSchedule = (schedule: Omit<ThemeSchedule, 'id' | 'createdAt'>): ThemeSchedule => {
    const newSchedule: ThemeSchedule = {
      ...schedule,
      id: generateScheduleId(),
      createdAt: new Date().toISOString(),
    };

    setSchedules(prev => {
      const updated = [...prev, newSchedule];
      saveSchedulesToStorage(updated);
      return updated;
    });

    return newSchedule;
  };

  // 更新调度
  const updateSchedule = (scheduleId: string, updates: Partial<ThemeSchedule>): boolean => {
    const scheduleIndex = schedules.findIndex(s => s.id === scheduleId);
    if (scheduleIndex === -1) {
      console.warn('Schedule not found:', scheduleId);
      return false;
    }

    setSchedules(prev => {
      const updated = [...prev];
      updated[scheduleIndex] = { ...updated[scheduleIndex], ...updates };
      saveSchedulesToStorage(updated);
      return updated;
    });

    return true;
  };

  // 删除调度
  const deleteSchedule = (scheduleId: string): boolean => {
    const scheduleIndex = schedules.findIndex(s => s.id === scheduleId);
    if (scheduleIndex === -1) {
      console.warn('Schedule not found:', scheduleId);
      return false;
    }

    setSchedules(prev => {
      const updated = prev.filter(s => s.id !== scheduleId);
      saveSchedulesToStorage(updated);
      return updated;
    });

    return true;
  };

  // 获取当前活动的调度
  const getActiveSchedule = (): ThemeSchedule | null => {
    return selectActiveSchedule(schedules, new Date());
  };

  // ========== 主题特效功能 ==========

  // 从本地存储加载特效设置
  const loadEffectSettingsFromStorage = (): ThemeEffects => {
    try {
      const saved = localStorage.getItem('dashboard-theme-effects');
      return saved ? JSON.parse(saved) : DEFAULT_THEME_EFFECTS;
    } catch (error) {
      console.warn('Failed to load effect settings from localStorage:', error);
      return DEFAULT_THEME_EFFECTS;
    }
  };

  // 保存特效设置到本地存储
  const saveEffectSettingsToStorage = (settings: ThemeEffects): void => {
    try {
      localStorage.setItem('dashboard-theme-effects', JSON.stringify(settings));
    } catch (error) {
      console.warn('Failed to save effect settings to localStorage:', error);
    }
  };

  // 更新特效设置
  const updateEffectSettings = (updates: Partial<ThemeEffects>): void => {
    setEffectSettings(prev => {
      const updated = { ...prev, ...updates };
      saveEffectSettingsToStorage(updated);
      return updated;
    });
  };

  // 禁用所有特效
  const disableAllEffects = (): void => {
    const disabled: ThemeEffects = {
      ...DEFAULT_THEME_EFFECTS,
      particleEnabled: false,
      gradientAnimation: false,
    };
    setEffectSettings(disabled);
    saveEffectSettingsToStorage(disabled);
  };

  // ========== 使用统计功能 ==========

  // 从本地存储加载使用统计
  const loadUsageStatsFromStorage = (): ThemeUsageStats[] => {
    try {
      const saved = localStorage.getItem('dashboard-theme-usage-stats');
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.warn('Failed to load usage stats from localStorage:', error);
      return [];
    }
  };

  // 保存使用统计到本地存储
  const saveUsageStatsToStorage = (stats: ThemeUsageStats[]): void => {
    try {
      localStorage.setItem('dashboard-theme-usage-stats', JSON.stringify(stats));
    } catch (error) {
      console.warn('Failed to save usage stats to localStorage:', error);
    }
  };

  // 更新主题使用统计
  const updateUsageStats = (themeId: string, duration: number): void => {
    setUsageStats(prev => {
      const existingIndex = prev.findIndex(s => s.themeId === themeId);
      let updated: ThemeUsageStats[];
      
      if (existingIndex >= 0) {
        updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          totalDuration: updated[existingIndex].totalDuration + duration,
          lastUsed: new Date().toISOString(),
          usageCount: updated[existingIndex].usageCount + 1,
        };
      } else {
        updated = [...prev, {
          themeId,
          totalDuration: duration,
          lastUsed: new Date().toISOString(),
          usageCount: 1,
        }];
      }
      
      saveUsageStatsToStorage(updated);
      return updated;
    });
  };

  // 获取最常使用的主题
  const getMostUsedThemes = (limit: number = 5): ThemeUsageStats[] => {
    return [...usageStats]
      .sort((a, b) => b.totalDuration - a.totalDuration)
      .slice(0, limit);
  };

  // 获取最近使用的主题
  const getRecentlyUsedThemes = (limit: number = 5): ThemeUsageStats[] => {
    return [...usageStats]
      .sort((a, b) => new Date(b.lastUsed).getTime() - new Date(a.lastUsed).getTime())
      .slice(0, limit);
  };

  // ========== 主题推荐功能 ==========

  // 获取推荐主题
  const getRecommendedThemes = (limit: number = 5): Array<{ theme: ThemeConfig; reason: string }> => {
    return recommendThemes({
      themes: [...availableThemes, ...customThemes],
      favorites,
      currentTheme,
      mostUsed: getMostUsedThemes(3),
      language: i18n.language,
      limit,
    });
  };

  // 应用主题到DOM
  const applyThemeToDOM = (theme: ThemeConfig): void => {
    const root = document.documentElement;
    
    // 设置CSS变量
    root.style.setProperty('--theme-primary', theme.colors.primary);
    root.style.setProperty('--theme-secondary', theme.colors.secondary);
    root.style.setProperty('--theme-accent', theme.colors.accent);
    root.style.setProperty('--theme-background-gradient', theme.colors.backgroundGradient);
    root.style.setProperty('--theme-card-gradient', theme.colors.cardGradient);
    root.style.setProperty('--theme-text-primary', theme.colors.textPrimary);
    root.style.setProperty('--theme-text-secondary', theme.colors.textSecondary);
    root.style.setProperty('--theme-text-accent', theme.colors.textAccent);

    // 边框和背景颜色
    root.style.setProperty('--theme-border-primary', theme.colors.borderPrimary);
    root.style.setProperty('--theme-bg-secondary', theme.colors.bgSecondary);

    // 指标卡片样式
    root.style.setProperty('--theme-metric-card-bg', theme.colors.metricCard.background);
    root.style.setProperty('--theme-metric-card-border', theme.colors.metricCard.border);
    root.style.setProperty('--theme-metric-card-shadow', theme.colors.metricCard.shadow);
    
    // 图表颜色
    root.style.setProperty('--theme-chart-primary', theme.colors.chart.primary);
    root.style.setProperty('--theme-chart-secondary', theme.colors.chart.secondary);
    root.style.setProperty('--theme-chart-success', theme.colors.chart.success);
    root.style.setProperty('--theme-chart-warning', theme.colors.chart.warning);
    root.style.setProperty('--theme-chart-error', theme.colors.chart.error);
    root.style.setProperty('--theme-chart-info', theme.colors.chart.info);
    
    // 状态颜色
    root.style.setProperty('--theme-status-connected', theme.colors.status.connected);
    root.style.setProperty('--theme-status-disconnected', theme.colors.status.disconnected);
    root.style.setProperty('--theme-status-increase', theme.colors.status.increase);
    root.style.setProperty('--theme-status-decrease', theme.colors.status.decrease);
    
    // 按钮颜色
    root.style.setProperty('--theme-button-primary', theme.colors.button.primary);
    root.style.setProperty('--theme-button-primary-hover', theme.colors.button.primaryHover);
    root.style.setProperty('--theme-button-secondary', theme.colors.button.secondary);
    root.style.setProperty('--theme-button-secondary-hover', theme.colors.button.secondaryHover);
    
    // 样式配置
    root.style.setProperty('--theme-border-radius', theme.styles.borderRadius);
    root.style.setProperty('--theme-card-shadow', theme.styles.cardShadow);
    root.style.setProperty('--theme-card-shadow-hover', theme.styles.cardShadowHover);
    root.style.setProperty('--theme-backdrop-filter', theme.styles.backdropFilter);
    root.style.setProperty('--theme-card-opacity', theme.styles.cardOpacity.toString());
  };

  // 初始化主题和收藏
  useEffect(() => {
    const savedThemeId = loadThemeFromStorage();
    const savedCustomThemes = loadCustomThemesFromStorage();
    const savedSchedules = loadSchedulesFromStorage();
    const savedEffects = loadEffectSettingsFromStorage();
    const savedUsageStats = loadUsageStatsFromStorage();
    const allThemes = [...availableThemes, ...savedCustomThemes];
    const theme = allThemes.find(t => t.id === savedThemeId) || availableThemes[0];
    const savedFavorites = loadFavoritesFromStorage();
    
    setCurrentTheme(theme);
    setCustomThemes(savedCustomThemes);
    setSchedules(savedSchedules);
    setEffectSettings(savedEffects);
    setUsageStats(savedUsageStats);
    setThemeStartTime(Date.now());
    setFavorites(savedFavorites);
    applyThemeToDOM(theme);
    setIsThemeLoading(false);
  }, []);

  // 主题调度定时检查
  useEffect(() => {
    const checkSchedule = () => {
      const targetThemeId = scheduledThemeId(selectActiveSchedule(schedules, new Date()), new Date());
      if (targetThemeId && currentTheme.id !== targetThemeId) {
        switchTheme(targetThemeId);
      }
    };

    // 每分钟检查一次
    const interval = setInterval(checkSchedule, 60000);
    // 初始检查
    checkSchedule();

    return () => clearInterval(interval);
  }, [schedules, currentTheme]);

  const contextValue: ThemeContextType = {
    currentTheme,
    availableThemes,
    switchTheme,
    isThemeLoading,
    // 分类过滤
    selectedCategory,
    setSelectedCategory,
    getFilteredThemes,
    // 搜索功能
    searchQuery,
    setSearchQuery,
    // 预览功能
    previewTheme,
    isPreviewMode,
    startPreview,
    confirmPreview,
    cancelPreview,
    // 收藏功能
    favorites,
    toggleFavorite,
    // 自定义主题管理
    customThemes,
    createCustomTheme,
    updateCustomTheme,
    deleteCustomTheme,
    cloneTheme,
    // 导入导出
    exportTheme,
    importTheme,
    // 主题调度
    schedules,
    createSchedule,
    updateSchedule,
    deleteSchedule,
    getActiveSchedule,
    // 主题特效
    effectSettings,
    updateEffectSettings,
    disableAllEffects,
    // 使用统计
    usageStats,
    getMostUsedThemes,
    getRecentlyUsedThemes,
    // 主题推荐
    getRecommendedThemes,
  };

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

// 自定义Hook用于使用主题
export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export default ThemeContext;

// 内置主题。模块级常量，便于首帧占位时直接取用，不必等组件内函数声明。
const BUILTIN_THEMES: ThemeConfig[] = [
      // 科技蓝主题 - 深蓝色科技风格，专业且现代
      {
        id: 'tech-blue',
        name: 'tech-blue',
        displayName: '科技蓝',
        description: '深蓝色科技风格，专业大屏监控首选，具有强烈的科技感和未来感',
        category: 'tech',
        colors: {
          primary: '#1890ff',
          secondary: '#0050b3',
          accent: '#40a9ff',
          backgroundGradient: 'linear-gradient(135deg, #001529 0%, #002766 25%, #003a8c 50%, #0050b3 75%, #1890ff 100%)',
          cardGradient: 'linear-gradient(135deg, rgba(24, 144, 255, 0.08) 0%, rgba(0, 80, 179, 0.12) 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.88)',
          textAccent: '#40a9ff',
          borderPrimary: 'rgba(64, 169, 255, 0.35)',
          bgSecondary: 'rgba(24, 144, 255, 0.08)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(0, 21, 41, 0.95) 0%, rgba(0, 39, 102, 0.92) 50%, rgba(0, 58, 140, 0.88) 100%)',
            border: 'rgba(64, 169, 255, 0.45)',
            shadow: '0 8px 32px rgba(24, 144, 255, 0.25), 0 0 0 1px rgba(64, 169, 255, 0.1)'
          },
          chart: {
            primary: '#40a9ff',
            secondary: '#1890ff',
            success: '#52c41a',
            warning: '#faad14',
            error: '#ff4d4f',
            info: '#13c2c2'
          },
          status: {
            connected: '#52c41a',
            disconnected: '#ff4d4f',
            increase: '#52c41a',
            decrease: '#ff4d4f'
          },
          button: {
            primary: '#1890ff',
            primaryHover: '#40a9ff',
            secondary: 'rgba(64, 169, 255, 0.12)',
            secondaryHover: 'rgba(64, 169, 255, 0.20)'
          }
        },
        styles: {
          borderRadius: '6px',
          cardShadow: '0 8px 32px rgba(24, 144, 255, 0.15), 0 0 0 1px rgba(64, 169, 255, 0.08)',
          cardShadowHover: '0 12px 48px rgba(24, 144, 255, 0.25), 0 0 0 1px rgba(64, 169, 255, 0.15)',
          backdropFilter: 'blur(16px) saturate(180%)',
          cardOpacity: 0.08
        }
      },

      // 暗夜绿主题 - 深绿色科技风格，护眼且专业
      {
        id: 'dark-green',
        name: 'dark-green',
        displayName: '暗夜绿',
        description: '深绿色科技风格，护眼且具有科技感，适合长时间监控使用',
        category: 'tech',
        colors: {
          primary: '#52c41a',
          secondary: '#389e0d',
          accent: '#73d13d',
          backgroundGradient: 'linear-gradient(135deg, #0f1419 0%, #162312 25%, #1f3a1f 50%, #2f5233 75%, #389e0d 100%)',
          cardGradient: 'linear-gradient(135deg, rgba(82, 196, 26, 0.08) 0%, rgba(56, 158, 13, 0.12) 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.88)',
          textAccent: '#73d13d',
          borderPrimary: 'rgba(115, 209, 61, 0.35)',
          bgSecondary: 'rgba(82, 196, 26, 0.08)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(15, 20, 25, 0.95) 0%, rgba(22, 35, 18, 0.92) 50%, rgba(31, 58, 31, 0.88) 100%)',
            border: 'rgba(115, 209, 61, 0.45)',
            shadow: '0 8px 32px rgba(82, 196, 26, 0.25), 0 0 0 1px rgba(115, 209, 61, 0.1)'
          },
          chart: {
            primary: '#73d13d',
            secondary: '#52c41a',
            success: '#52c41a',
            warning: '#faad14',
            error: '#ff4d4f',
            info: '#13c2c2'
          },
          status: {
            connected: '#52c41a',
            disconnected: '#ff4d4f',
            increase: '#52c41a',
            decrease: '#ff4d4f'
          },
          button: {
            primary: '#52c41a',
            primaryHover: '#73d13d',
            secondary: 'rgba(115, 209, 61, 0.12)',
            secondaryHover: 'rgba(115, 209, 61, 0.20)'
          }
        },
        styles: {
          borderRadius: '6px',
          cardShadow: '0 8px 32px rgba(82, 196, 26, 0.15), 0 0 0 1px rgba(115, 209, 61, 0.08)',
          cardShadowHover: '0 12px 48px rgba(82, 196, 26, 0.25), 0 0 0 1px rgba(115, 209, 61, 0.15)',
          backdropFilter: 'blur(16px) saturate(180%)',
          cardOpacity: 0.08
        }
      },

      // 赛博朋克主题 - 紫红色科技风格，极具未来感
      {
        id: 'cyberpunk',
        name: 'cyberpunk',
        displayName: '赛博朋克',
        description: '紫红色赛博朋克风格，未来科技感十足，充满霓虹灯的炫酷效果',
        category: 'vibrant',
        colors: {
          primary: '#eb2f96',
          secondary: '#c41d7f',
          accent: '#f759ab',
          backgroundGradient: 'linear-gradient(135deg, #0f0f23 0%, #1a0d2e 25%, #2e1065 50%, #531dab 75%, #722ed1 100%)',
          cardGradient: 'linear-gradient(135deg, rgba(235, 47, 150, 0.08) 0%, rgba(196, 29, 127, 0.12) 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.88)',
          textAccent: '#f759ab',
          borderPrimary: 'rgba(247, 89, 171, 0.35)',
          bgSecondary: 'rgba(235, 47, 150, 0.08)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(15, 15, 35, 0.95) 0%, rgba(26, 13, 46, 0.92) 50%, rgba(46, 16, 101, 0.88) 100%)',
            border: 'rgba(247, 89, 171, 0.45)',
            shadow: '0 8px 32px rgba(235, 47, 150, 0.25), 0 0 0 1px rgba(247, 89, 171, 0.1), 0 0 20px rgba(235, 47, 150, 0.15)'
          },
          chart: {
            primary: '#f759ab',
            secondary: '#eb2f96',
            success: '#52c41a',
            warning: '#faad14',
            error: '#ff4d4f',
            info: '#722ed1'
          },
          status: {
            connected: '#52c41a',
            disconnected: '#ff4d4f',
            increase: '#52c41a',
            decrease: '#ff4d4f'
          },
          button: {
            primary: '#eb2f96',
            primaryHover: '#f759ab',
            secondary: 'rgba(247, 89, 171, 0.12)',
            secondaryHover: 'rgba(247, 89, 171, 0.20)'
          }
        },
        styles: {
          borderRadius: '8px',
          cardShadow: '0 8px 32px rgba(235, 47, 150, 0.15), 0 0 0 1px rgba(247, 89, 171, 0.08), 0 0 20px rgba(235, 47, 150, 0.1)',
          cardShadowHover: '0 12px 48px rgba(235, 47, 150, 0.25), 0 0 0 1px rgba(247, 89, 171, 0.15), 0 0 30px rgba(235, 47, 150, 0.2)',
          backdropFilter: 'blur(16px) saturate(180%)',
          cardOpacity: 0.08
        }
      },

      // 极简黑主题 - 黑白极简科技风格，专业且现代
      {
        id: 'minimal-black',
        name: 'minimal-black',
        displayName: '极简黑',
        description: '黑白极简科技风格，专业且现代，追求纯粹的视觉体验',
        category: 'minimal',
        colors: {
          primary: '#ffffff',
          secondary: '#d9d9d9',
          accent: '#f0f0f0',
          backgroundGradient: 'linear-gradient(135deg, #000000 0%, #141414 25%, #262626 50%, #434343 75%, #595959 100%)',
          cardGradient: 'linear-gradient(135deg, rgba(255, 255, 255, 0.03) 0%, rgba(255, 255, 255, 0.06) 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.88)',
          textAccent: '#f0f0f0',
          borderPrimary: 'rgba(255, 255, 255, 0.25)',
          bgSecondary: 'rgba(255, 255, 255, 0.06)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(0, 0, 0, 0.95) 0%, rgba(20, 20, 20, 0.92) 50%, rgba(38, 38, 38, 0.88) 100%)',
            border: 'rgba(255, 255, 255, 0.35)',
            shadow: '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.1)'
          },
          chart: {
            primary: '#ffffff',
            secondary: '#d9d9d9',
            success: '#52c41a',
            warning: '#faad14',
            error: '#ff4d4f',
            info: '#1890ff'
          },
          status: {
            connected: '#52c41a',
            disconnected: '#ff4d4f',
            increase: '#52c41a',
            decrease: '#ff4d4f'
          },
          button: {
            primary: '#ffffff',
            primaryHover: '#f0f0f0',
            secondary: 'rgba(255, 255, 255, 0.08)',
            secondaryHover: 'rgba(255, 255, 255, 0.15)'
          }
        },
        styles: {
          borderRadius: '4px',
          cardShadow: '0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.08)',
          cardShadowHover: '0 12px 48px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.15)',
          backdropFilter: 'blur(16px) saturate(120%)',
          cardOpacity: 0.06
        }
      },

      // 量子橙主题 - 橙色科技风格，充满活力和创新感
      {
        id: 'quantum-orange',
        name: 'quantum-orange',
        displayName: '量子橙',
        description: '橙色科技风格，充满活力和创新感，温暖而富有能量',
        category: 'vibrant',
        colors: {
          primary: '#fa8c16',
          secondary: '#d46b08',
          accent: '#ffa940',
          backgroundGradient: 'linear-gradient(135deg, #1f1611 0%, #2f1b0c 25%, #613400 50%, #ad4e00 75%, #d46b08 100%)',
          cardGradient: 'linear-gradient(135deg, rgba(250, 140, 22, 0.08) 0%, rgba(212, 107, 8, 0.12) 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.88)',
          textAccent: '#ffa940',
          borderPrimary: 'rgba(255, 169, 64, 0.35)',
          bgSecondary: 'rgba(250, 140, 22, 0.08)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(31, 22, 17, 0.95) 0%, rgba(47, 27, 12, 0.92) 50%, rgba(97, 52, 0, 0.88) 100%)',
            border: 'rgba(255, 169, 64, 0.45)',
            shadow: '0 8px 32px rgba(250, 140, 22, 0.25), 0 0 0 1px rgba(255, 169, 64, 0.1)'
          },
          chart: {
            primary: '#ffa940',
            secondary: '#fa8c16',
            success: '#52c41a',
            warning: '#faad14',
            error: '#ff4d4f',
            info: '#13c2c2'
          },
          status: {
            connected: '#52c41a',
            disconnected: '#ff4d4f',
            increase: '#52c41a',
            decrease: '#ff4d4f'
          },
          button: {
            primary: '#fa8c16',
            primaryHover: '#ffa940',
            secondary: 'rgba(255, 169, 64, 0.12)',
            secondaryHover: 'rgba(255, 169, 64, 0.20)'
          }
        },
        styles: {
          borderRadius: '6px',
          cardShadow: '0 8px 32px rgba(250, 140, 22, 0.15), 0 0 0 1px rgba(255, 169, 64, 0.08)',
          cardShadowHover: '0 12px 48px rgba(250, 140, 22, 0.25), 0 0 0 1px rgba(255, 169, 64, 0.15)',
          backdropFilter: 'blur(16px) saturate(180%)',
          cardOpacity: 0.08
        }
      },

      // 霓虹科技主题 - 炫酷的霓虹科技风格，极具未来感
      {
        id: 'neon-tech',
        name: 'neon-tech',
        displayName: '霓虹科技',
        description: '炫酷的霓虹科技风格，极具未来感的大屏展示，如同置身科幻电影',
        category: 'tech',
        colors: {
          primary: '#13c2c2',
          secondary: '#08979c',
          accent: '#36cfc9',
          backgroundGradient: 'linear-gradient(135deg, #001529 0%, #002329 25%, #003a3a 50%, #08979c 75%, #13c2c2 100%)',
          cardGradient: 'linear-gradient(135deg, rgba(19, 194, 194, 0.08) 0%, rgba(8, 151, 156, 0.12) 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.88)',
          textAccent: '#36cfc9',
          borderPrimary: 'rgba(54, 207, 201, 0.35)',
          bgSecondary: 'rgba(19, 194, 194, 0.08)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(0, 21, 41, 0.95) 0%, rgba(0, 35, 41, 0.92) 50%, rgba(0, 58, 58, 0.88) 100%)',
            border: 'rgba(54, 207, 201, 0.45)',
            shadow: '0 8px 32px rgba(19, 194, 194, 0.25), 0 0 0 1px rgba(54, 207, 201, 0.1), 0 0 20px rgba(19, 194, 194, 0.15)'
          },
          chart: {
            primary: '#36cfc9',
            secondary: '#13c2c2',
            success: '#52c41a',
            warning: '#faad14',
            error: '#ff4d4f',
            info: '#1890ff'
          },
          status: {
            connected: '#52c41a',
            disconnected: '#ff4d4f',
            increase: '#52c41a',
            decrease: '#ff4d4f'
          },
          button: {
            primary: '#13c2c2',
            primaryHover: '#36cfc9',
            secondary: 'rgba(54, 207, 201, 0.12)',
            secondaryHover: 'rgba(54, 207, 201, 0.20)'
          }
        },
        styles: {
          borderRadius: '8px',
          cardShadow: '0 8px 32px rgba(19, 194, 194, 0.15), 0 0 0 1px rgba(54, 207, 201, 0.08), 0 0 20px rgba(19, 194, 194, 0.1)',
          cardShadowHover: '0 12px 48px rgba(19, 194, 194, 0.25), 0 0 0 1px rgba(54, 207, 201, 0.15), 0 0 30px rgba(19, 194, 194, 0.2)',
          backdropFilter: 'blur(16px) saturate(180%)',
          cardOpacity: 0.08
        }
      },

      // 深海蓝主题
      { id: 'deep-ocean', name: 'deep-ocean', displayName: '深海蓝', description: '深邃的海洋蓝，沉稳专业，适合长时间监控', category: 'nature', colors: { primary: '#096dd9', secondary: '#0050b3', accent: '#1890ff', backgroundGradient: 'linear-gradient(135deg, #00152a 0%, #001d3d 25%, #002c5f 50%, #003a8c 75%, #0050b3 100%)', cardGradient: 'linear-gradient(135deg, rgba(9, 109, 217, 0.08) 0%, rgba(0, 80, 179, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#1890ff', borderPrimary: 'rgba(24, 144, 255, 0.35)', bgSecondary: 'rgba(9, 109, 217, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 21, 42, 0.95) 0%, rgba(0, 29, 61, 0.92) 50%, rgba(0, 44, 95, 0.88) 100%)', border: 'rgba(24, 144, 255, 0.45)', shadow: '0 8px 32px rgba(9, 109, 217, 0.25), 0 0 0 1px rgba(24, 144, 255, 0.1)' }, chart: { primary: '#1890ff', secondary: '#096dd9', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#096dd9', primaryHover: '#1890ff', secondary: 'rgba(24, 144, 255, 0.12)', secondaryHover: 'rgba(24, 144, 255, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(9, 109, 217, 0.15), 0 0 0 1px rgba(24, 144, 255, 0.08)', cardShadowHover: '0 12px 48px rgba(9, 109, 217, 0.25), 0 0 0 1px rgba(24, 144, 255, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 森林绿主题
      { id: 'forest-green', name: 'forest-green', displayName: '森林绿', description: '自然清新的森林绿，舒适护眼，贴近自然', category: 'nature', colors: { primary: '#52c41a', secondary: '#237804', accent: '#73d13d', backgroundGradient: 'linear-gradient(135deg, #0d1f0d 0%, #162e16 25%, #1f451f 50%, #237804 75%, #389e0d 100%)', cardGradient: 'linear-gradient(135deg, rgba(82, 196, 26, 0.08) 0%, rgba(35, 120, 4, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#73d13d', borderPrimary: 'rgba(115, 209, 61, 0.35)', bgSecondary: 'rgba(82, 196, 26, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(13, 31, 13, 0.95) 0%, rgba(22, 46, 22, 0.92) 50%, rgba(31, 69, 31, 0.88) 100%)', border: 'rgba(115, 209, 61, 0.45)', shadow: '0 8px 32px rgba(82, 196, 26, 0.25), 0 0 0 1px rgba(115, 209, 61, 0.1)' }, chart: { primary: '#73d13d', secondary: '#52c41a', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#52c41a', primaryHover: '#73d13d', secondary: 'rgba(115, 209, 61, 0.12)', secondaryHover: 'rgba(115, 209, 61, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(82, 196, 26, 0.15), 0 0 0 1px rgba(115, 209, 61, 0.08)', cardShadowHover: '0 12px 48px rgba(82, 196, 26, 0.25), 0 0 0 1px rgba(115, 209, 61, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 魅紫主题
      { id: 'magic-purple', name: 'magic-purple', displayName: '魅紫', description: '神秘优雅的紫色，高贵典雅，独具魅力', category: 'vibrant', colors: { primary: '#722ed1', secondary: '#531dab', accent: '#9254de', backgroundGradient: 'linear-gradient(135deg, #120338 0%, #1d0a52 25%, #2f1065 50%, #531dab 75%, #722ed1 100%)', cardGradient: 'linear-gradient(135deg, rgba(114, 46, 209, 0.08) 0%, rgba(83, 29, 171, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#9254de', borderPrimary: 'rgba(146, 84, 222, 0.35)', bgSecondary: 'rgba(114, 46, 209, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(18, 3, 56, 0.95) 0%, rgba(29, 10, 82, 0.92) 50%, rgba(47, 16, 101, 0.88) 100%)', border: 'rgba(146, 84, 222, 0.45)', shadow: '0 8px 32px rgba(114, 46, 209, 0.25), 0 0 0 1px rgba(146, 84, 222, 0.1)' }, chart: { primary: '#9254de', secondary: '#722ed1', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#722ed1', primaryHover: '#9254de', secondary: 'rgba(146, 84, 222, 0.12)', secondaryHover: 'rgba(146, 84, 222, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(114, 46, 209, 0.15), 0 0 0 1px rgba(146, 84, 222, 0.08)', cardShadowHover: '0 12px 48px rgba(114, 46, 209, 0.25), 0 0 0 1px rgba(146, 84, 222, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 炭黑主题
      { id: 'charcoal-black', name: 'charcoal-black', displayName: '炭黑', description: '纯粹的炭黑风格，极致简约，专注内容', category: 'minimal', colors: { primary: '#262626', secondary: '#141414', accent: '#434343', backgroundGradient: 'linear-gradient(135deg, #000000 0%, #0a0a0a 25%, #1a1a1a 50%, #262626 75%, #434343 100%)', cardGradient: 'linear-gradient(135deg, rgba(38, 38, 38, 0.08) 0%, rgba(20, 20, 20, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#8c8c8c', borderPrimary: 'rgba(140, 140, 140, 0.35)', bgSecondary: 'rgba(38, 38, 38, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 0, 0, 0.95) 0%, rgba(10, 10, 10, 0.92) 50%, rgba(26, 26, 26, 0.88) 100%)', border: 'rgba(140, 140, 140, 0.45)', shadow: '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(140, 140, 140, 0.1)' }, chart: { primary: '#8c8c8c', secondary: '#595959', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#434343', primaryHover: '#595959', secondary: 'rgba(140, 140, 140, 0.12)', secondaryHover: 'rgba(140, 140, 140, 0.20)' } }, styles: { borderRadius: '4px', cardShadow: '0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(140, 140, 140, 0.08)', cardShadowHover: '0 12px 48px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(140, 140, 140, 0.15)', backdropFilter: 'blur(16px) saturate(120%)', cardOpacity: 0.08 } },

      // 琥珀主题
      { id: 'amber', name: 'amber', displayName: '琥珀', description: '温暖的琥珀色，如阳光般温馨，充满活力', category: 'nature', colors: { primary: '#d48806', secondary: '#ad6800', accent: '#fa8c16', backgroundGradient: 'linear-gradient(135deg, #2b1d0e 0%, #3d2a12 25%, #613400 50%, #ad6800 75%, #d48806 100%)', cardGradient: 'linear-gradient(135deg, rgba(212, 136, 6, 0.08) 0%, rgba(173, 104, 0, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#fa8c16', borderPrimary: 'rgba(250, 140, 22, 0.35)', bgSecondary: 'rgba(212, 136, 6, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(43, 29, 14, 0.95) 0%, rgba(61, 42, 18, 0.92) 50%, rgba(97, 52, 0, 0.88) 100%)', border: 'rgba(250, 140, 22, 0.45)', shadow: '0 8px 32px rgba(212, 136, 6, 0.25), 0 0 0 1px rgba(250, 140, 22, 0.1)' }, chart: { primary: '#fa8c16', secondary: '#d48806', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#d48806', primaryHover: '#fa8c16', secondary: 'rgba(250, 140, 22, 0.12)', secondaryHover: 'rgba(250, 140, 22, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(212, 136, 6, 0.15), 0 0 0 1px rgba(250, 140, 22, 0.08)', cardShadowHover: '0 12px 48px rgba(212, 136, 6, 0.25), 0 0 0 1px rgba(250, 140, 22, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 翡翠绿主题
      { id: 'jade-green', name: 'jade-green', displayName: '翡翠绿', description: '清新的翡翠绿，如宝石般璀璨，典雅高贵', category: 'nature', colors: { primary: '#13c2c2', secondary: '#006d75', accent: '#36cfc9', backgroundGradient: 'linear-gradient(135deg, #002329 0%, #00474f 25%, #005a5f 50%, #006d75 75%, #08979c 100%)', cardGradient: 'linear-gradient(135deg, rgba(19, 194, 194, 0.08) 0%, rgba(0, 109, 117, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#36cfc9', borderPrimary: 'rgba(54, 207, 201, 0.35)', bgSecondary: 'rgba(19, 194, 194, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 35, 41, 0.95) 0%, rgba(0, 71, 79, 0.92) 50%, rgba(0, 90, 95, 0.88) 100%)', border: 'rgba(54, 207, 201, 0.45)', shadow: '0 8px 32px rgba(19, 194, 194, 0.25), 0 0 0 1px rgba(54, 207, 201, 0.1)' }, chart: { primary: '#36cfc9', secondary: '#13c2c2', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#13c2c2', primaryHover: '#36cfc9', secondary: 'rgba(54, 207, 201, 0.12)', secondaryHover: 'rgba(54, 207, 201, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(19, 194, 194, 0.15), 0 0 0 1px rgba(54, 207, 201, 0.08)', cardShadowHover: '0 12px 48px rgba(19, 194, 194, 0.25), 0 0 0 1px rgba(54, 207, 201, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 星空紫主题
      { id: 'starry-purple', name: 'starry-purple', displayName: '星空紫', description: '璀璨的星空紫，如宇宙般深邃神秘', category: 'vibrant', colors: { primary: '#9254de', secondary: '#722ed1', accent: '#b37feb', backgroundGradient: 'linear-gradient(135deg, #0a0014 0%, #1a0a2e 25%, #2e1065 50%, #531dab 75%, #722ed1 100%)', cardGradient: 'linear-gradient(135deg, rgba(146, 84, 222, 0.08) 0%, rgba(114, 46, 209, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#b37feb', borderPrimary: 'rgba(179, 127, 235, 0.35)', bgSecondary: 'rgba(146, 84, 222, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(10, 0, 20, 0.95) 0%, rgba(26, 10, 46, 0.92) 50%, rgba(46, 16, 101, 0.88) 100%)', border: 'rgba(179, 127, 235, 0.45)', shadow: '0 8px 32px rgba(146, 84, 222, 0.25), 0 0 0 1px rgba(179, 127, 235, 0.1), 0 0 20px rgba(146, 84, 222, 0.15)' }, chart: { primary: '#b37feb', secondary: '#9254de', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#9254de', primaryHover: '#b37feb', secondary: 'rgba(179, 127, 235, 0.12)', secondaryHover: 'rgba(179, 127, 235, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(146, 84, 222, 0.15), 0 0 0 1px rgba(179, 127, 235, 0.08), 0 0 20px rgba(146, 84, 222, 0.1)', cardShadowHover: '0 12px 48px rgba(146, 84, 222, 0.25), 0 0 0 1px rgba(179, 127, 235, 0.15), 0 0 30px rgba(146, 84, 222, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 极光绿主题
      { id: 'aurora-green', name: 'aurora-green', displayName: '极光绿', description: '梦幻的极光绿，如北极光般绚丽多彩', category: 'nature', colors: { primary: '#5cdbd3', secondary: '#36cfc9', accent: '#87e8de', backgroundGradient: 'linear-gradient(135deg, #002329 0%, #00474f 25%, #006d75 50%, #08979c 75%, #13c2c2 100%)', cardGradient: 'linear-gradient(135deg, rgba(92, 219, 211, 0.08) 0%, rgba(54, 207, 201, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#87e8de', borderPrimary: 'rgba(135, 232, 222, 0.35)', bgSecondary: 'rgba(92, 219, 211, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 35, 41, 0.95) 0%, rgba(0, 71, 79, 0.92) 50%, rgba(0, 109, 117, 0.88) 100%)', border: 'rgba(135, 232, 222, 0.45)', shadow: '0 8px 32px rgba(92, 219, 211, 0.25), 0 0 0 1px rgba(135, 232, 222, 0.1), 0 0 20px rgba(92, 219, 211, 0.15)' }, chart: { primary: '#87e8de', secondary: '#5cdbd3', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#5cdbd3', primaryHover: '#87e8de', secondary: 'rgba(135, 232, 222, 0.12)', secondaryHover: 'rgba(135, 232, 222, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(92, 219, 211, 0.15), 0 0 0 1px rgba(135, 232, 222, 0.08), 0 0 20px rgba(92, 219, 211, 0.1)', cardShadowHover: '0 12px 48px rgba(92, 219, 211, 0.25), 0 0 0 1px rgba(135, 232, 222, 0.15), 0 0 30px rgba(92, 219, 211, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 樱花粉主题
      { id: 'sakura-pink', name: 'sakura-pink', displayName: '樱花粉', description: '柔和浪漫的樱花粉，温柔甜美，充满少女心', category: 'vibrant', colors: { primary: '#eb2f96', secondary: '#c41d7f', accent: '#f759ab', backgroundGradient: 'linear-gradient(135deg, #291321 0%, #3d1a2f 25%, #531dab 50%, #c41d7f 75%, #eb2f96 100%)', cardGradient: 'linear-gradient(135deg, rgba(235, 47, 150, 0.08) 0%, rgba(196, 29, 127, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#f759ab', borderPrimary: 'rgba(247, 89, 171, 0.35)', bgSecondary: 'rgba(235, 47, 150, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(41, 19, 33, 0.95) 0%, rgba(61, 26, 47, 0.92) 50%, rgba(83, 29, 171, 0.88) 100%)', border: 'rgba(247, 89, 171, 0.45)', shadow: '0 8px 32px rgba(235, 47, 150, 0.25), 0 0 0 1px rgba(247, 89, 171, 0.1)' }, chart: { primary: '#f759ab', secondary: '#eb2f96', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#eb2f96', primaryHover: '#f759ab', secondary: 'rgba(247, 89, 171, 0.12)', secondaryHover: 'rgba(247, 89, 171, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(235, 47, 150, 0.15), 0 0 0 1px rgba(247, 89, 171, 0.08)', cardShadowHover: '0 12px 48px rgba(235, 47, 150, 0.25), 0 0 0 1px rgba(247, 89, 171, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 珊瑚红主题
      { id: 'coral-red', name: 'coral-red', displayName: '珊瑚红', description: '温暖活力的珊瑚红，充满热情与生机', category: 'vibrant', colors: { primary: '#ff7875', secondary: '#f5222d', accent: '#ff4d4f', backgroundGradient: 'linear-gradient(135deg, #2a1215 0%, #441f23 25%, #5c0011 50%, #a8071a 75%, #cf1322 100%)', cardGradient: 'linear-gradient(135deg, rgba(255, 120, 117, 0.08) 0%, rgba(245, 34, 45, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ff7875', borderPrimary: 'rgba(255, 120, 117, 0.35)', bgSecondary: 'rgba(255, 120, 117, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(42, 18, 21, 0.95) 0%, rgba(68, 31, 35, 0.92) 50%, rgba(92, 0, 17, 0.88) 100%)', border: 'rgba(255, 120, 117, 0.45)', shadow: '0 8px 32px rgba(255, 120, 117, 0.25), 0 0 0 1px rgba(255, 120, 117, 0.1)' }, chart: { primary: '#ff7875', secondary: '#ff4d4f', success: '#52c41a', warning: '#faad14', error: '#f5222d', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#ff7875', primaryHover: '#ff4d4f', secondary: 'rgba(255, 120, 117, 0.12)', secondaryHover: 'rgba(255, 120, 117, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(255, 120, 117, 0.15), 0 0 0 1px rgba(255, 120, 117, 0.08)', cardShadowHover: '0 12px 48px rgba(255, 120, 117, 0.25), 0 0 0 1px rgba(255, 120, 117, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 午夜蓝主题
      { id: 'midnight-blue', name: 'midnight-blue', displayName: '午夜蓝', description: '深邃宁静的午夜蓝，如深夜星空般沉静', category: 'tech', colors: { primary: '#1d39c4', secondary: '#10239e', accent: '#2f54eb', backgroundGradient: 'linear-gradient(135deg, #000b29 0%, #001d66 25%, #003eb3 50%, #1d39c4 75%, #2f54eb 100%)', cardGradient: 'linear-gradient(135deg, rgba(29, 57, 196, 0.08) 0%, rgba(16, 35, 158, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#2f54eb', borderPrimary: 'rgba(47, 84, 235, 0.35)', bgSecondary: 'rgba(29, 57, 196, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 11, 41, 0.95) 0%, rgba(0, 29, 102, 0.92) 50%, rgba(0, 62, 179, 0.88) 100%)', border: 'rgba(47, 84, 235, 0.45)', shadow: '0 8px 32px rgba(29, 57, 196, 0.25), 0 0 0 1px rgba(47, 84, 235, 0.1)' }, chart: { primary: '#2f54eb', secondary: '#1d39c4', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#1d39c4', primaryHover: '#2f54eb', secondary: 'rgba(47, 84, 235, 0.12)', secondaryHover: 'rgba(47, 84, 235, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(29, 57, 196, 0.15), 0 0 0 1px rgba(47, 84, 235, 0.08)', cardShadowHover: '0 12px 48px rgba(29, 57, 196, 0.25), 0 0 0 1px rgba(47, 84, 235, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 薄荷绿主题
      { id: 'mint-green', name: 'mint-green', displayName: '薄荷绿', description: '清新凉爽的薄荷绿，舒适宜人，提神醒脑', category: 'nature', colors: { primary: '#95de64', secondary: '#73d13d', accent: '#bae637', backgroundGradient: 'linear-gradient(135deg, #1f3a1f 0%, #2d5a2d 25%, #3f7a3f 50%, #52c41a 75%, #73d13d 100%)', cardGradient: 'linear-gradient(135deg, rgba(149, 222, 100, 0.08) 0%, rgba(115, 209, 61, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#bae637', borderPrimary: 'rgba(186, 230, 55, 0.35)', bgSecondary: 'rgba(149, 222, 100, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(31, 58, 31, 0.95) 0%, rgba(45, 90, 45, 0.92) 50%, rgba(63, 122, 63, 0.88) 100%)', border: 'rgba(186, 230, 55, 0.45)', shadow: '0 8px 32px rgba(149, 222, 100, 0.25), 0 0 0 1px rgba(186, 230, 55, 0.1)' }, chart: { primary: '#bae637', secondary: '#95de64', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#95de64', primaryHover: '#bae637', secondary: 'rgba(186, 230, 55, 0.12)', secondaryHover: 'rgba(186, 230, 55, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(149, 222, 100, 0.15), 0 0 0 1px rgba(186, 230, 55, 0.08)', cardShadowHover: '0 12px 48px rgba(149, 222, 100, 0.25), 0 0 0 1px rgba(186, 230, 55, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 金沙黄主题
      { id: 'golden-sand', name: 'golden-sand', displayName: '金沙黄', description: '璀璨的金沙黄，如黄金般贵气，富丽堂皇', category: 'vibrant', colors: { primary: '#fadb14', secondary: '#d4b106', accent: '#ffec3d', backgroundGradient: 'linear-gradient(135deg, #3d2f0f 0%, #5f4a0a 25%, #ad8b00 50%, #d4b106 75%, #fadb14 100%)', cardGradient: 'linear-gradient(135deg, rgba(250, 219, 20, 0.08) 0%, rgba(212, 177, 6, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ffec3d', borderPrimary: 'rgba(255, 236, 61, 0.35)', bgSecondary: 'rgba(250, 219, 20, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(61, 47, 15, 0.95) 0%, rgba(95, 74, 10, 0.92) 50%, rgba(173, 139, 0, 0.88) 100%)', border: 'rgba(255, 236, 61, 0.45)', shadow: '0 8px 32px rgba(250, 219, 20, 0.25), 0 0 0 1px rgba(255, 236, 61, 0.1)' }, chart: { primary: '#ffec3d', secondary: '#fadb14', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#fadb14', primaryHover: '#ffec3d', secondary: 'rgba(255, 236, 61, 0.12)', secondaryHover: 'rgba(255, 236, 61, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(250, 219, 20, 0.15), 0 0 0 1px rgba(255, 236, 61, 0.08)', cardShadowHover: '0 12px 48px rgba(250, 219, 20, 0.25), 0 0 0 1px rgba(255, 236, 61, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 钛合金主题
      { id: 'titanium', name: 'titanium', displayName: '钛合金', description: '冷峻的金属银灰色，科技感十足，硬朗现代', category: 'minimal', colors: { primary: '#8c8c8c', secondary: '#595959', accent: '#bfbfbf', backgroundGradient: 'linear-gradient(135deg, #1f1f1f 0%, #2f2f2f 25%, #434343 50%, #595959 75%, #8c8c8c 100%)', cardGradient: 'linear-gradient(135deg, rgba(140, 140, 140, 0.08) 0%, rgba(89, 89, 89, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#bfbfbf', borderPrimary: 'rgba(191, 191, 191, 0.35)', bgSecondary: 'rgba(140, 140, 140, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(31, 31, 31, 0.95) 0%, rgba(47, 47, 47, 0.92) 50%, rgba(67, 67, 67, 0.88) 100%)', border: 'rgba(191, 191, 191, 0.45)', shadow: '0 8px 32px rgba(140, 140, 140, 0.25), 0 0 0 1px rgba(191, 191, 191, 0.1)' }, chart: { primary: '#bfbfbf', secondary: '#8c8c8c', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#8c8c8c', primaryHover: '#bfbfbf', secondary: 'rgba(191, 191, 191, 0.12)', secondaryHover: 'rgba(191, 191, 191, 0.20)' } }, styles: { borderRadius: '4px', cardShadow: '0 8px 32px rgba(140, 140, 140, 0.15), 0 0 0 1px rgba(191, 191, 191, 0.08)', cardShadowHover: '0 12px 48px rgba(140, 140, 140, 0.25), 0 0 0 1px rgba(191, 191, 191, 0.15)', backdropFilter: 'blur(16px) saturate(120%)', cardOpacity: 0.08 } },

      // 火焰红主题
      { id: 'flame-red', name: 'flame-red', displayName: '火焰红', description: '热情奔放的火焰红，如烈火般炙热，激情四射', category: 'vibrant', colors: { primary: '#ff4d4f', secondary: '#f5222d', accent: '#ff7875', backgroundGradient: 'linear-gradient(135deg, #330000 0%, #5c0011 25%, #820014 50%, #a8071a 75%, #cf1322 100%)', cardGradient: 'linear-gradient(135deg, rgba(255, 77, 79, 0.08) 0%, rgba(245, 34, 45, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ff7875', borderPrimary: 'rgba(255, 120, 117, 0.35)', bgSecondary: 'rgba(255, 77, 79, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(51, 0, 0, 0.95) 0%, rgba(92, 0, 17, 0.92) 50%, rgba(130, 0, 20, 0.88) 100%)', border: 'rgba(255, 120, 117, 0.45)', shadow: '0 8px 32px rgba(255, 77, 79, 0.25), 0 0 0 1px rgba(255, 120, 117, 0.1), 0 0 20px rgba(255, 77, 79, 0.15)' }, chart: { primary: '#ff7875', secondary: '#ff4d4f', success: '#52c41a', warning: '#faad14', error: '#cf1322', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#ff4d4f', primaryHover: '#ff7875', secondary: 'rgba(255, 120, 117, 0.12)', secondaryHover: 'rgba(255, 120, 117, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(255, 77, 79, 0.15), 0 0 0 1px rgba(255, 120, 117, 0.08), 0 0 20px rgba(255, 77, 79, 0.1)', cardShadowHover: '0 12px 48px rgba(255, 77, 79, 0.25), 0 0 0 1px rgba(255, 120, 117, 0.15), 0 0 30px rgba(255, 77, 79, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 冰川蓝主题
      { id: 'glacier-blue', name: 'glacier-blue', displayName: '冰川蓝', description: '冷峻清澈的冰川蓝，如冰晶般纯净透彻', category: 'nature', colors: { primary: '#40a9ff', secondary: '#096dd9', accent: '#69c0ff', backgroundGradient: 'linear-gradient(135deg, #001529 0%, #002766 25%, #0050b3 50%, #096dd9 75%, #1890ff 100%)', cardGradient: 'linear-gradient(135deg, rgba(64, 169, 255, 0.08) 0%, rgba(9, 109, 217, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#69c0ff', borderPrimary: 'rgba(105, 192, 255, 0.35)', bgSecondary: 'rgba(64, 169, 255, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 21, 41, 0.95) 0%, rgba(0, 39, 102, 0.92) 50%, rgba(0, 80, 179, 0.88) 100%)', border: 'rgba(105, 192, 255, 0.45)', shadow: '0 8px 32px rgba(64, 169, 255, 0.25), 0 0 0 1px rgba(105, 192, 255, 0.1), 0 0 20px rgba(64, 169, 255, 0.15)' }, chart: { primary: '#69c0ff', secondary: '#40a9ff', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#40a9ff', primaryHover: '#69c0ff', secondary: 'rgba(105, 192, 255, 0.12)', secondaryHover: 'rgba(105, 192, 255, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(64, 169, 255, 0.15), 0 0 0 1px rgba(105, 192, 255, 0.08), 0 0 20px rgba(64, 169, 255, 0.1)', cardShadowHover: '0 12px 48px rgba(64, 169, 255, 0.25), 0 0 0 1px rgba(105, 192, 255, 0.15), 0 0 30px rgba(64, 169, 255, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 暮光紫主题
      { id: 'twilight-purple', name: 'twilight-purple', displayName: '暮光紫', description: '浪漫梦幻的暮光紫，如黄昏天际般迷人', category: 'vibrant', colors: { primary: '#b37feb', secondary: '#9254de', accent: '#d3adf7', backgroundGradient: 'linear-gradient(135deg, #1a0a2e 0%, #2e1065 25%, #531dab 50%, #722ed1 75%, #9254de 100%)', cardGradient: 'linear-gradient(135deg, rgba(179, 127, 235, 0.08) 0%, rgba(146, 84, 222, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#d3adf7', borderPrimary: 'rgba(211, 173, 247, 0.35)', bgSecondary: 'rgba(179, 127, 235, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(26, 10, 46, 0.95) 0%, rgba(46, 16, 101, 0.92) 50%, rgba(83, 29, 171, 0.88) 100%)', border: 'rgba(211, 173, 247, 0.45)', shadow: '0 8px 32px rgba(179, 127, 235, 0.25), 0 0 0 1px rgba(211, 173, 247, 0.1), 0 0 20px rgba(179, 127, 235, 0.15)' }, chart: { primary: '#d3adf7', secondary: '#b37feb', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#b37feb', primaryHover: '#d3adf7', secondary: 'rgba(211, 173, 247, 0.12)', secondaryHover: 'rgba(211, 173, 247, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(179, 127, 235, 0.15), 0 0 0 1px rgba(211, 173, 247, 0.08), 0 0 20px rgba(179, 127, 235, 0.1)', cardShadowHover: '0 12px 48px rgba(179, 127, 235, 0.25), 0 0 0 1px rgba(211, 173, 247, 0.15), 0 0 30px rgba(179, 127, 235, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 晨曦金主题
      { id: 'dawn-gold', name: 'dawn-gold', displayName: '晨曦金', description: '温暖灿烂的晨曦金，如晨光般温馨美好', category: 'nature', colors: { primary: '#ffc53d', secondary: '#faad14', accent: '#ffd666', backgroundGradient: 'linear-gradient(135deg, #3f2d0a 0%, #614700 25%, #ad6800 50%, #d48806 75%, #faad14 100%)', cardGradient: 'linear-gradient(135deg, rgba(255, 197, 61, 0.08) 0%, rgba(250, 173, 20, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ffd666', borderPrimary: 'rgba(255, 214, 102, 0.35)', bgSecondary: 'rgba(255, 197, 61, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(63, 45, 10, 0.95) 0%, rgba(97, 71, 0, 0.92) 50%, rgba(173, 104, 0, 0.88) 100%)', border: 'rgba(255, 214, 102, 0.45)', shadow: '0 8px 32px rgba(255, 197, 61, 0.25), 0 0 0 1px rgba(255, 214, 102, 0.1)' }, chart: { primary: '#ffd666', secondary: '#ffc53d', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#ffc53d', primaryHover: '#ffd666', secondary: 'rgba(255, 214, 102, 0.12)', secondaryHover: 'rgba(255, 214, 102, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(255, 197, 61, 0.15), 0 0 0 1px rgba(255, 214, 102, 0.08)', cardShadowHover: '0 12px 48px rgba(255, 197, 61, 0.25), 0 0 0 1px rgba(255, 214, 102, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // ========== 新增主题 (设计文档要求) ==========

      // 日落橙主题
      { id: 'sunset-orange', name: 'sunset-orange', displayName: '日落橙', description: '温暖绚丽的日落橙，如黄昏天际般浪漫', category: 'nature', colors: { primary: '#ff7a45', secondary: '#fa541c', accent: '#ff9c6e', backgroundGradient: 'linear-gradient(135deg, #2a1508 0%, #4d2409 25%, #873800 50%, #d4380d 75%, #fa541c 100%)', cardGradient: 'linear-gradient(135deg, rgba(255, 122, 69, 0.08) 0%, rgba(250, 84, 28, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ff9c6e', borderPrimary: 'rgba(255, 156, 110, 0.35)', bgSecondary: 'rgba(255, 122, 69, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(42, 21, 8, 0.95) 0%, rgba(77, 36, 9, 0.92) 50%, rgba(135, 56, 0, 0.88) 100%)', border: 'rgba(255, 156, 110, 0.45)', shadow: '0 8px 32px rgba(255, 122, 69, 0.25), 0 0 0 1px rgba(255, 156, 110, 0.1)' }, chart: { primary: '#ff9c6e', secondary: '#ff7a45', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#ff7a45', primaryHover: '#ff9c6e', secondary: 'rgba(255, 156, 110, 0.12)', secondaryHover: 'rgba(255, 156, 110, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(255, 122, 69, 0.15), 0 0 0 1px rgba(255, 156, 110, 0.08)', cardShadowHover: '0 12px 48px rgba(255, 122, 69, 0.25), 0 0 0 1px rgba(255, 156, 110, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 薰衣草紫主题
      { id: 'lavender-purple', name: 'lavender-purple', displayName: '薰衣草紫', description: '柔和浪漫的薰衣草紫，如普罗旺斯花田般梦幻', category: 'nature', colors: { primary: '#9254de', secondary: '#722ed1', accent: '#b37feb', backgroundGradient: 'linear-gradient(135deg, #1a0a2e 0%, #2e1065 25%, #531dab 50%, #722ed1 75%, #9254de 100%)', cardGradient: 'linear-gradient(135deg, rgba(146, 84, 222, 0.08) 0%, rgba(114, 46, 209, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#b37feb', borderPrimary: 'rgba(179, 127, 235, 0.35)', bgSecondary: 'rgba(146, 84, 222, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(26, 10, 46, 0.95) 0%, rgba(46, 16, 101, 0.92) 50%, rgba(83, 29, 171, 0.88) 100%)', border: 'rgba(179, 127, 235, 0.45)', shadow: '0 8px 32px rgba(146, 84, 222, 0.25), 0 0 0 1px rgba(179, 127, 235, 0.1)' }, chart: { primary: '#b37feb', secondary: '#9254de', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#9254de', primaryHover: '#b37feb', secondary: 'rgba(179, 127, 235, 0.12)', secondaryHover: 'rgba(179, 127, 235, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(146, 84, 222, 0.15), 0 0 0 1px rgba(179, 127, 235, 0.08)', cardShadowHover: '0 12px 48px rgba(146, 84, 222, 0.25), 0 0 0 1px rgba(179, 127, 235, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 海洋深蓝主题
      { id: 'ocean-deep', name: 'ocean-deep', displayName: '海洋深蓝', description: '深邃神秘的海洋深蓝，如深海般宁静', category: 'nature', colors: { primary: '#1890ff', secondary: '#0050b3', accent: '#40a9ff', backgroundGradient: 'linear-gradient(135deg, #000a14 0%, #001529 25%, #002766 50%, #003a8c 75%, #0050b3 100%)', cardGradient: 'linear-gradient(135deg, rgba(24, 144, 255, 0.08) 0%, rgba(0, 80, 179, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#40a9ff', borderPrimary: 'rgba(64, 169, 255, 0.35)', bgSecondary: 'rgba(24, 144, 255, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 10, 20, 0.95) 0%, rgba(0, 21, 41, 0.92) 50%, rgba(0, 39, 102, 0.88) 100%)', border: 'rgba(64, 169, 255, 0.45)', shadow: '0 8px 32px rgba(24, 144, 255, 0.25), 0 0 0 1px rgba(64, 169, 255, 0.1)' }, chart: { primary: '#40a9ff', secondary: '#1890ff', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#1890ff', primaryHover: '#40a9ff', secondary: 'rgba(64, 169, 255, 0.12)', secondaryHover: 'rgba(64, 169, 255, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(24, 144, 255, 0.15), 0 0 0 1px rgba(64, 169, 255, 0.08)', cardShadowHover: '0 12px 48px rgba(24, 144, 255, 0.25), 0 0 0 1px rgba(64, 169, 255, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 金属银主题
      { id: 'metallic-silver', name: 'metallic-silver', displayName: '金属银', description: '冷峻现代的金属银，科技感与质感并存', category: 'minimal', colors: { primary: '#a6a6a6', secondary: '#737373', accent: '#d9d9d9', backgroundGradient: 'linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 25%, #404040 50%, #595959 75%, #737373 100%)', cardGradient: 'linear-gradient(135deg, rgba(166, 166, 166, 0.08) 0%, rgba(115, 115, 115, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#d9d9d9', borderPrimary: 'rgba(217, 217, 217, 0.35)', bgSecondary: 'rgba(166, 166, 166, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(26, 26, 26, 0.95) 0%, rgba(45, 45, 45, 0.92) 50%, rgba(64, 64, 64, 0.88) 100%)', border: 'rgba(217, 217, 217, 0.45)', shadow: '0 8px 32px rgba(166, 166, 166, 0.25), 0 0 0 1px rgba(217, 217, 217, 0.1)' }, chart: { primary: '#d9d9d9', secondary: '#a6a6a6', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#a6a6a6', primaryHover: '#d9d9d9', secondary: 'rgba(217, 217, 217, 0.12)', secondaryHover: 'rgba(217, 217, 217, 0.20)' } }, styles: { borderRadius: '4px', cardShadow: '0 8px 32px rgba(166, 166, 166, 0.15), 0 0 0 1px rgba(217, 217, 217, 0.08)', cardShadowHover: '0 12px 48px rgba(166, 166, 166, 0.25), 0 0 0 1px rgba(217, 217, 217, 0.15)', backdropFilter: 'blur(16px) saturate(120%)', cardOpacity: 0.08 } },

      // 玫瑰金主题
      { id: 'rose-gold', name: 'rose-gold', displayName: '玫瑰金', description: '优雅奢华的玫瑰金，温柔中透着高贵', category: 'vibrant', colors: { primary: '#eb84a0', secondary: '#d4637a', accent: '#f5a3b5', backgroundGradient: 'linear-gradient(135deg, #2a1a1f 0%, #4d2a35 25%, #7a3d4d 50%, #a85068 75%, #d4637a 100%)', cardGradient: 'linear-gradient(135deg, rgba(235, 132, 160, 0.08) 0%, rgba(212, 99, 122, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#f5a3b5', borderPrimary: 'rgba(245, 163, 181, 0.35)', bgSecondary: 'rgba(235, 132, 160, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(42, 26, 31, 0.95) 0%, rgba(77, 42, 53, 0.92) 50%, rgba(122, 61, 77, 0.88) 100%)', border: 'rgba(245, 163, 181, 0.45)', shadow: '0 8px 32px rgba(235, 132, 160, 0.25), 0 0 0 1px rgba(245, 163, 181, 0.1)' }, chart: { primary: '#f5a3b5', secondary: '#eb84a0', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#eb84a0', primaryHover: '#f5a3b5', secondary: 'rgba(245, 163, 181, 0.12)', secondaryHover: 'rgba(245, 163, 181, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(235, 132, 160, 0.15), 0 0 0 1px rgba(245, 163, 181, 0.08)', cardShadowHover: '0 12px 48px rgba(235, 132, 160, 0.25), 0 0 0 1px rgba(245, 163, 181, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 极夜黑主题
      { id: 'polar-night', name: 'polar-night', displayName: '极夜黑', description: '深邃纯粹的极夜黑，如极地长夜般静谧', category: 'minimal', colors: { primary: '#2d2d2d', secondary: '#1a1a1a', accent: '#404040', backgroundGradient: 'linear-gradient(135deg, #000000 0%, #0a0a0a 25%, #141414 50%, #1f1f1f 75%, #2d2d2d 100%)', cardGradient: 'linear-gradient(135deg, rgba(45, 45, 45, 0.08) 0%, rgba(26, 26, 26, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.75)', textAccent: '#8c8c8c', borderPrimary: 'rgba(140, 140, 140, 0.25)', bgSecondary: 'rgba(45, 45, 45, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 0, 0, 0.95) 0%, rgba(10, 10, 10, 0.92) 50%, rgba(20, 20, 20, 0.88) 100%)', border: 'rgba(140, 140, 140, 0.35)', shadow: '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(140, 140, 140, 0.1)' }, chart: { primary: '#8c8c8c', secondary: '#595959', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#404040', primaryHover: '#595959', secondary: 'rgba(140, 140, 140, 0.12)', secondaryHover: 'rgba(140, 140, 140, 0.20)' } }, styles: { borderRadius: '4px', cardShadow: '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(140, 140, 140, 0.08)', cardShadowHover: '0 12px 48px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(140, 140, 140, 0.15)', backdropFilter: 'blur(16px) saturate(100%)', cardOpacity: 0.06 } },

      // 晨曦白主题（深色背景白色调）
      { id: 'dawn-white', name: 'dawn-white', displayName: '晨曦白', description: '清新明亮的晨曦白，如破晓时分般清透', category: 'minimal', colors: { primary: '#f0f0f0', secondary: '#d9d9d9', accent: '#ffffff', backgroundGradient: 'linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 25%, #404040 50%, #595959 75%, #737373 100%)', cardGradient: 'linear-gradient(135deg, rgba(240, 240, 240, 0.08) 0%, rgba(217, 217, 217, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ffffff', borderPrimary: 'rgba(255, 255, 255, 0.35)', bgSecondary: 'rgba(240, 240, 240, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(26, 26, 26, 0.95) 0%, rgba(45, 45, 45, 0.92) 50%, rgba(64, 64, 64, 0.88) 100%)', border: 'rgba(255, 255, 255, 0.45)', shadow: '0 8px 32px rgba(240, 240, 240, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.1)' }, chart: { primary: '#ffffff', secondary: '#f0f0f0', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#f0f0f0', primaryHover: '#ffffff', secondary: 'rgba(255, 255, 255, 0.12)', secondaryHover: 'rgba(255, 255, 255, 0.20)' } }, styles: { borderRadius: '4px', cardShadow: '0 8px 32px rgba(240, 240, 240, 0.1), 0 0 0 1px rgba(255, 255, 255, 0.08)', cardShadowHover: '0 12px 48px rgba(240, 240, 240, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(16px) saturate(120%)', cardOpacity: 0.08 } },

      // 纯白主题 - 真正的白色背景浅色主题
      {
        id: 'pure-white',
        name: 'pure-white',
        displayName: '纯白',
        description: '纯净的白色背景，清爽简洁，适合日间使用',
        category: 'minimal',
        colors: {
          primary: '#1890ff',
          secondary: '#096dd9',
          accent: '#40a9ff',
          backgroundGradient: 'linear-gradient(135deg, #ffffff 0%, #f5f5f5 25%, #fafafa 50%, #f0f0f0 75%, #e8e8e8 100%)',
          cardGradient: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(250, 250, 250, 0.98) 100%)',
          textPrimary: '#262626',
          textSecondary: 'rgba(0, 0, 0, 0.65)',
          textAccent: '#1890ff',
          borderPrimary: 'rgba(0, 0, 0, 0.15)',
          bgSecondary: 'rgba(0, 0, 0, 0.02)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, rgba(250, 250, 250, 0.95) 50%, rgba(245, 245, 245, 0.92) 100%)',
            border: 'rgba(0, 0, 0, 0.1)',
            shadow: '0 2px 8px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.05)'
          },
          chart: {
            primary: '#1890ff',
            secondary: '#40a9ff',
            success: '#52c41a',
            warning: '#faad14',
            error: '#ff4d4f',
            info: '#13c2c2'
          },
          status: {
            connected: '#52c41a',
            disconnected: '#ff4d4f',
            increase: '#52c41a',
            decrease: '#ff4d4f'
          },
          button: {
            primary: '#1890ff',
            primaryHover: '#40a9ff',
            secondary: 'rgba(24, 144, 255, 0.1)',
            secondaryHover: 'rgba(24, 144, 255, 0.2)'
          }
        },
        styles: {
          borderRadius: '8px',
          cardShadow: '0 2px 8px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.05)',
          cardShadowHover: '0 4px 16px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.08)',
          backdropFilter: 'blur(8px)',
          cardOpacity: 0.98
        }
      },

    ];
