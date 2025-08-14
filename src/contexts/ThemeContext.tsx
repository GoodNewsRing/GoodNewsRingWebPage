import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

// 主题配置接口
export interface ThemeConfig {
  id: string;
  name: string;
  displayName: string;
  description: string;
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
}

// 创建主题上下文
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// 主题提供者组件
interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const [currentTheme, setCurrentTheme] = useState<ThemeConfig | null>(null);
  const [isThemeLoading, setIsThemeLoading] = useState(true);

  // 获取所有可用主题
  const getAvailableThemes = (): ThemeConfig[] => {
    return [
      // 默认主题 - 绿色科技风
      {
        id: 'default',
        name: 'default',
        displayName: '科技绿',
        description: '清新的绿色科技风格，适合数据监控',
        colors: {
          primary: '#52c41a',
          secondary: '#389e0d',
          accent: '#73d13d',
          backgroundGradient: 'linear-gradient(135deg, #52c41a 0%, #389e0d 100%)',
          cardGradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.8)',
          textAccent: '#ffffff',
          borderPrimary: 'rgba(255, 255, 255, 0.2)',
          bgSecondary: 'rgba(255, 255, 255, 0.1)',
          metricCard: {
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            border: 'rgba(255, 255, 255, 0.2)',
            shadow: '0 8px 32px rgba(0, 0, 0, 0.1)'
          },
          chart: {
            primary: '#667eea',
            secondary: '#f39c12',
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
            primary: '#52c41a',
            primaryHover: '#73d13d',
            secondary: 'rgba(255, 255, 255, 0.1)',
            secondaryHover: 'rgba(255, 255, 255, 0.2)'
          }
        },
        styles: {
          borderRadius: '12px',
          cardShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
          cardShadowHover: '0 12px 48px rgba(0, 0, 0, 0.15)',
          backdropFilter: 'blur(10px)',
          cardOpacity: 0.1
        }
      },
      
      // 深蓝商务风
      {
        id: 'business-blue',
        name: 'business-blue',
        displayName: '商务蓝',
        description: '专业的深蓝色商务风格，稳重大气',
        colors: {
          primary: '#1890ff',
          secondary: '#0050b3',
          accent: '#40a9ff',
          backgroundGradient: 'linear-gradient(135deg, #1890ff 0%, #0050b3 100%)',
          cardGradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.8)',
          textAccent: '#ffffff',
          borderPrimary: 'rgba(255, 255, 255, 0.2)',
          bgSecondary: 'rgba(255, 255, 255, 0.1)',
          metricCard: {
            background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
            border: 'rgba(255, 255, 255, 0.2)',
            shadow: '0 8px 32px rgba(24, 144, 255, 0.2)'
          },
          chart: {
            primary: '#4facfe',
            secondary: '#40a9ff',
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
            primary: '#1890ff',
            primaryHover: '#40a9ff',
            secondary: 'rgba(255, 255, 255, 0.1)',
            secondaryHover: 'rgba(255, 255, 255, 0.2)'
          }
        },
        styles: {
          borderRadius: '12px',
          cardShadow: '0 8px 32px rgba(24, 144, 255, 0.2)',
          cardShadowHover: '0 12px 48px rgba(24, 144, 255, 0.3)',
          backdropFilter: 'blur(10px)',
          cardOpacity: 0.1
        }
      },
      
      // 暗夜模式
      {
        id: 'dark-night',
        name: 'dark-night',
        displayName: '暗夜模式',
        description: '深色主题，护眼且专业',
        colors: {
          primary: '#262626',
          secondary: '#141414',
          accent: '#434343',
          backgroundGradient: 'linear-gradient(135deg, #262626 0%, #141414 100%)',
          cardGradient: 'linear-gradient(135deg, #434343 0%, #262626 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.65)',
          textAccent: '#ffffff',
          borderPrimary: 'rgba(255, 255, 255, 0.15)',
          bgSecondary: 'rgba(255, 255, 255, 0.05)',
          metricCard: {
            background: 'linear-gradient(135deg, #434343 0%, #262626 100%)',
            border: 'rgba(255, 255, 255, 0.1)',
            shadow: '0 8px 32px rgba(0, 0, 0, 0.3)'
          },
          chart: {
            primary: '#722ed1',
            secondary: '#eb2f96',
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
            primary: '#722ed1',
            primaryHover: '#9254de',
            secondary: 'rgba(255, 255, 255, 0.1)',
            secondaryHover: 'rgba(255, 255, 255, 0.2)'
          }
        },
        styles: {
          borderRadius: '12px',
          cardShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
          cardShadowHover: '0 12px 48px rgba(0, 0, 0, 0.4)',
          backdropFilter: 'blur(10px)',
          cardOpacity: 0.1
        }
      },

      // 紫色梦幻风
      {
        id: 'purple-dream',
        name: 'purple-dream',
        displayName: '紫色梦幻',
        description: '神秘的紫色梦幻风格，充满科技感',
        colors: {
          primary: '#722ed1',
          secondary: '#531dab',
          accent: '#9254de',
          backgroundGradient: 'linear-gradient(135deg, #722ed1 0%, #531dab 100%)',
          cardGradient: 'linear-gradient(135deg, #b37feb 0%, #722ed1 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.8)',
          textAccent: '#ffffff',
          borderPrimary: 'rgba(255, 255, 255, 0.2)',
          bgSecondary: 'rgba(255, 255, 255, 0.1)',
          metricCard: {
            background: 'linear-gradient(135deg, #b37feb 0%, #722ed1 100%)',
            border: 'rgba(255, 255, 255, 0.2)',
            shadow: '0 8px 32px rgba(114, 46, 209, 0.2)'
          },
          chart: {
            primary: '#b37feb',
            secondary: '#eb2f96',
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
            primary: '#722ed1',
            primaryHover: '#9254de',
            secondary: 'rgba(255, 255, 255, 0.1)',
            secondaryHover: 'rgba(255, 255, 255, 0.2)'
          }
        },
        styles: {
          borderRadius: '12px',
          cardShadow: '0 8px 32px rgba(114, 46, 209, 0.2)',
          cardShadowHover: '0 12px 48px rgba(114, 46, 209, 0.3)',
          backdropFilter: 'blur(10px)',
          cardOpacity: 0.1
        }
      },

      // 橙色活力风
      {
        id: 'orange-energy',
        name: 'orange-energy',
        displayName: '橙色活力',
        description: '充满活力的橙色主题，温暖而富有激情',
        colors: {
          primary: '#fa8c16',
          secondary: '#d46b08',
          accent: '#ffa940',
          backgroundGradient: 'linear-gradient(135deg, #fa8c16 0%, #d46b08 100%)',
          cardGradient: 'linear-gradient(135deg, #ffc069 0%, #fa8c16 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.8)',
          textAccent: '#ffffff',
          borderPrimary: 'rgba(255, 255, 255, 0.2)',
          bgSecondary: 'rgba(255, 255, 255, 0.1)',
          metricCard: {
            background: 'linear-gradient(135deg, #ffc069 0%, #fa8c16 100%)',
            border: 'rgba(255, 255, 255, 0.2)',
            shadow: '0 8px 32px rgba(250, 140, 22, 0.2)'
          },
          chart: {
            primary: '#ffc069',
            secondary: '#faad14',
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
            primary: '#fa8c16',
            primaryHover: '#ffa940',
            secondary: 'rgba(255, 255, 255, 0.1)',
            secondaryHover: 'rgba(255, 255, 255, 0.2)'
          }
        },
        styles: {
          borderRadius: '12px',
          cardShadow: '0 8px 32px rgba(250, 140, 22, 0.2)',
          cardShadowHover: '0 12px 48px rgba(250, 140, 22, 0.3)',
          backdropFilter: 'blur(10px)',
          cardOpacity: 0.1
        }
      },

      // 红色喜庆风
      {
        id: 'festive-red',
        name: 'festive-red',
        displayName: '喜庆红',
        description: '红红火火的喜庆主题，寓意吉祥如意',
        colors: {
          primary: '#f5222d',
          secondary: '#cf1322',
          accent: '#ff4d4f',
          backgroundGradient: 'linear-gradient(135deg, #f5222d 0%, #cf1322 100%)',
          cardGradient: 'linear-gradient(135deg, #ff7875 0%, #f5222d 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.8)',
          textAccent: '#ffffff',
          borderPrimary: 'rgba(255, 255, 255, 0.2)',
          bgSecondary: 'rgba(255, 255, 255, 0.1)',
          metricCard: {
            background: 'linear-gradient(135deg, #ff7875 0%, #f5222d 100%)',
            border: 'rgba(255, 255, 255, 0.2)',
            shadow: '0 8px 32px rgba(245, 34, 45, 0.2)'
          },
          chart: {
            primary: '#ff7875',
            secondary: '#faad14',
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
            primary: '#f5222d',
            primaryHover: '#ff4d4f',
            secondary: 'rgba(255, 255, 255, 0.1)',
            secondaryHover: 'rgba(255, 255, 255, 0.2)'
          }
        },
        styles: {
          borderRadius: '12px',
          cardShadow: '0 8px 32px rgba(245, 34, 45, 0.2)',
          cardShadowHover: '0 12px 48px rgba(245, 34, 45, 0.3)',
          backdropFilter: 'blur(10px)',
          cardOpacity: 0.1
        }
      }
    ];
  };

  const availableThemes = getAvailableThemes();

  // 从本地存储加载主题
  const loadThemeFromStorage = (): string => {
    try {
      return localStorage.getItem('dashboard-theme') || 'default';
    } catch (error) {
      console.warn('Failed to load theme from localStorage:', error);
      return 'default';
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
    const theme = availableThemes.find(t => t.id === themeId);
    if (theme) {
      setCurrentTheme(theme);
      saveThemeToStorage(themeId);
      applyThemeToDOM(theme);
    }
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

  // 初始化主题
  useEffect(() => {
    const savedThemeId = loadThemeFromStorage();
    const theme = availableThemes.find(t => t.id === savedThemeId) || availableThemes[0];
    
    setCurrentTheme(theme);
    applyThemeToDOM(theme);
    setIsThemeLoading(false);
  }, []);

  // 如果主题还在加载中，返回加载状态
  if (!currentTheme) {
    return null;
  }

  const contextValue: ThemeContextType = {
    currentTheme,
    availableThemes,
    switchTheme,
    isThemeLoading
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
