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
      // 科技蓝主题 - 深蓝色科技风格，专业且现代
      {
        id: 'tech-blue',
        name: 'tech-blue',
        displayName: '科技蓝',
        description: '深蓝色科技风格，专业大屏监控首选，具有强烈的科技感和未来感',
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


    ];
  };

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
