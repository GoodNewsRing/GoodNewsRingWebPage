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
      // 科技蓝主题 - 深蓝色科技风格
      {
        id: 'tech-blue',
        name: 'tech-blue',
        displayName: '科技蓝',
        description: '深蓝色科技风格，专业大屏监控首选',
        colors: {
          primary: '#0066ff',
          secondary: '#003d99',
          accent: '#3399ff',
          backgroundGradient: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)',
          cardGradient: 'linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.85)',
          textAccent: '#3399ff',
          borderPrimary: 'rgba(51, 153, 255, 0.3)',
          bgSecondary: 'rgba(30, 58, 138, 0.15)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(30, 58, 138, 0.9) 0%, rgba(30, 64, 175, 0.9) 100%)',
            border: 'rgba(51, 153, 255, 0.4)',
            shadow: '0 4px 20px rgba(0, 102, 255, 0.2)'
          },
          chart: {
            primary: '#3399ff',
            secondary: '#00ccff',
            success: '#00ff88',
            warning: '#ffaa00',
            error: '#ff4444',
            info: '#66ccff'
          },
          status: {
            connected: '#00ff88',
            disconnected: '#ff4444',
            increase: '#00ff88',
            decrease: '#ff4444'
          },
          button: {
            primary: '#0066ff',
            primaryHover: '#3399ff',
            secondary: 'rgba(51, 153, 255, 0.15)',
            secondaryHover: 'rgba(51, 153, 255, 0.25)'
          }
        },
        styles: {
          borderRadius: '2px',
          cardShadow: '0 4px 20px rgba(0, 102, 255, 0.15)',
          cardShadowHover: '0 8px 30px rgba(0, 102, 255, 0.25)',
          backdropFilter: 'blur(12px)',
          cardOpacity: 0.05
        }
      },

      // 暗夜绿主题 - 深绿色科技风格
      {
        id: 'dark-green',
        name: 'dark-green',
        displayName: '暗夜绿',
        description: '深绿色科技风格，护眼且具有科技感',
        colors: {
          primary: '#00cc66',
          secondary: '#009944',
          accent: '#33ff88',
          backgroundGradient: 'linear-gradient(135deg, #0a0a0a 0%, #0d1b0d 50%, #1a2e1a 100%)',
          cardGradient: 'linear-gradient(135deg, #1a4d3a 0%, #2d5a4d 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.85)',
          textAccent: '#33ff88',
          borderPrimary: 'rgba(51, 255, 136, 0.3)',
          bgSecondary: 'rgba(26, 77, 58, 0.15)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(26, 77, 58, 0.9) 0%, rgba(45, 90, 77, 0.9) 100%)',
            border: 'rgba(51, 255, 136, 0.4)',
            shadow: '0 4px 20px rgba(0, 204, 102, 0.2)'
          },
          chart: {
            primary: '#33ff88',
            secondary: '#00ffcc',
            success: '#00ff66',
            warning: '#ffcc00',
            error: '#ff4444',
            info: '#66ffcc'
          },
          status: {
            connected: '#00ff66',
            disconnected: '#ff4444',
            increase: '#00ff66',
            decrease: '#ff4444'
          },
          button: {
            primary: '#00cc66',
            primaryHover: '#33ff88',
            secondary: 'rgba(51, 255, 136, 0.15)',
            secondaryHover: 'rgba(51, 255, 136, 0.25)'
          }
        },
        styles: {
          borderRadius: '2px',
          cardShadow: '0 4px 20px rgba(0, 204, 102, 0.15)',
          cardShadowHover: '0 8px 30px rgba(0, 204, 102, 0.25)',
          backdropFilter: 'blur(12px)',
          cardOpacity: 0.05
        }
      },

      // 赛博朋克主题 - 紫红色科技风格
      {
        id: 'cyberpunk',
        name: 'cyberpunk',
        displayName: '赛博朋克',
        description: '紫红色赛博朋克风格，未来科技感十足',
        colors: {
          primary: '#ff0080',
          secondary: '#cc0066',
          accent: '#ff33aa',
          backgroundGradient: 'linear-gradient(135deg, #0a0a0a 0%, #1a0a1a 50%, #2e1a2e 100%)',
          cardGradient: 'linear-gradient(135deg, #4d1a4d 0%, #661a66 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.85)',
          textAccent: '#ff33aa',
          borderPrimary: 'rgba(255, 51, 170, 0.3)',
          bgSecondary: 'rgba(77, 26, 77, 0.15)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(77, 26, 77, 0.9) 0%, rgba(102, 26, 102, 0.9) 100%)',
            border: 'rgba(255, 51, 170, 0.4)',
            shadow: '0 4px 20px rgba(255, 0, 128, 0.2)'
          },
          chart: {
            primary: '#ff33aa',
            secondary: '#cc00ff',
            success: '#00ff99',
            warning: '#ffaa00',
            error: '#ff4444',
            info: '#aa33ff'
          },
          status: {
            connected: '#00ff99',
            disconnected: '#ff4444',
            increase: '#00ff99',
            decrease: '#ff4444'
          },
          button: {
            primary: '#ff0080',
            primaryHover: '#ff33aa',
            secondary: 'rgba(255, 51, 170, 0.15)',
            secondaryHover: 'rgba(255, 51, 170, 0.25)'
          }
        },
        styles: {
          borderRadius: '2px',
          cardShadow: '0 4px 20px rgba(255, 0, 128, 0.15)',
          cardShadowHover: '0 8px 30px rgba(255, 0, 128, 0.25)',
          backdropFilter: 'blur(12px)',
          cardOpacity: 0.05
        }
      },

      // 极简黑主题 - 黑白极简科技风格
      {
        id: 'minimal-black',
        name: 'minimal-black',
        displayName: '极简黑',
        description: '黑白极简科技风格，专业且现代',
        colors: {
          primary: '#ffffff',
          secondary: '#cccccc',
          accent: '#666666',
          backgroundGradient: 'linear-gradient(135deg, #000000 0%, #1a1a1a 50%, #333333 100%)',
          cardGradient: 'linear-gradient(135deg, #2a2a2a 0%, #3a3a3a 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.85)',
          textAccent: '#ffffff',
          borderPrimary: 'rgba(255, 255, 255, 0.2)',
          bgSecondary: 'rgba(255, 255, 255, 0.05)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(42, 42, 42, 0.9) 0%, rgba(58, 58, 58, 0.9) 100%)',
            border: 'rgba(255, 255, 255, 0.3)',
            shadow: '0 4px 20px rgba(0, 0, 0, 0.4)'
          },
          chart: {
            primary: '#ffffff',
            secondary: '#cccccc',
            success: '#00ff00',
            warning: '#ffaa00',
            error: '#ff4444',
            info: '#66ccff'
          },
          status: {
            connected: '#00ff00',
            disconnected: '#ff4444',
            increase: '#00ff00',
            decrease: '#ff4444'
          },
          button: {
            primary: '#ffffff',
            primaryHover: '#cccccc',
            secondary: 'rgba(255, 255, 255, 0.1)',
            secondaryHover: 'rgba(255, 255, 255, 0.2)'
          }
        },
        styles: {
          borderRadius: '0px',
          cardShadow: '0 4px 20px rgba(0, 0, 0, 0.3)',
          cardShadowHover: '0 8px 30px rgba(0, 0, 0, 0.4)',
          backdropFilter: 'blur(12px)',
          cardOpacity: 0.05
        }
      },

      // 量子橙主题 - 橙色科技风格
      {
        id: 'quantum-orange',
        name: 'quantum-orange',
        displayName: '量子橙',
        description: '橙色科技风格，充满活力和创新感',
        colors: {
          primary: '#ff6600',
          secondary: '#cc5200',
          accent: '#ff9933',
          backgroundGradient: 'linear-gradient(135deg, #0a0a0a 0%, #1a0f0a 50%, #2e1a0a 100%)',
          cardGradient: 'linear-gradient(135deg, #4d2a1a 0%, #662a1a 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.85)',
          textAccent: '#ff9933',
          borderPrimary: 'rgba(255, 153, 51, 0.3)',
          bgSecondary: 'rgba(77, 42, 26, 0.15)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(77, 42, 26, 0.9) 0%, rgba(102, 42, 26, 0.9) 100%)',
            border: 'rgba(255, 153, 51, 0.4)',
            shadow: '0 4px 20px rgba(255, 102, 0, 0.2)'
          },
          chart: {
            primary: '#ff9933',
            secondary: '#ffcc00',
            success: '#00ff99',
            warning: '#ffaa00',
            error: '#ff4444',
            info: '#ff6600'
          },
          status: {
            connected: '#00ff99',
            disconnected: '#ff4444',
            increase: '#00ff99',
            decrease: '#ff4444'
          },
          button: {
            primary: '#ff6600',
            primaryHover: '#ff9933',
            secondary: 'rgba(255, 153, 51, 0.15)',
            secondaryHover: 'rgba(255, 153, 51, 0.25)'
          }
        },
        styles: {
          borderRadius: '2px',
          cardShadow: '0 4px 20px rgba(255, 102, 0, 0.15)',
          cardShadowHover: '0 8px 30px rgba(255, 102, 0, 0.25)',
          backdropFilter: 'blur(12px)',
          cardOpacity: 0.05
        }
      },

      // 霓虹科技主题 - 炫酷的霓虹科技风格
      {
        id: 'neon-tech',
        name: 'neon-tech',
        displayName: '霓虹科技',
        description: '炫酷的霓虹科技风格，极具未来感的大屏展示',
        colors: {
          primary: '#00ffff',
          secondary: '#0099cc',
          accent: '#66ffff',
          backgroundGradient: 'linear-gradient(135deg, #000011 0%, #001122 25%, #002244 50%, #001133 75%, #000022 100%)',
          cardGradient: 'linear-gradient(135deg, #003366 0%, #004477 100%)',
          textPrimary: '#ffffff',
          textSecondary: 'rgba(255, 255, 255, 0.9)',
          textAccent: '#00ffff',
          borderPrimary: 'rgba(0, 255, 255, 0.5)',
          bgSecondary: 'rgba(0, 51, 102, 0.2)',
          metricCard: {
            background: 'linear-gradient(135deg, rgba(0, 51, 102, 0.95) 0%, rgba(0, 68, 119, 0.95) 100%)',
            border: 'rgba(0, 255, 255, 0.6)',
            shadow: '0 0 30px rgba(0, 255, 255, 0.3), 0 4px 20px rgba(0, 153, 204, 0.2)'
          },
          chart: {
            primary: '#00ffff',
            secondary: '#0099ff',
            success: '#00ff99',
            warning: '#ffcc00',
            error: '#ff3366',
            info: '#66ccff'
          },
          status: {
            connected: '#00ff99',
            disconnected: '#ff3366',
            increase: '#00ff99',
            decrease: '#ff3366'
          },
          button: {
            primary: '#00ffff',
            primaryHover: '#66ffff',
            secondary: 'rgba(0, 255, 255, 0.2)',
            secondaryHover: 'rgba(0, 255, 255, 0.3)'
          }
        },
        styles: {
          borderRadius: '4px',
          cardShadow: '0 0 25px rgba(0, 255, 255, 0.2), 0 4px 20px rgba(0, 153, 204, 0.15)',
          cardShadowHover: '0 0 40px rgba(0, 255, 255, 0.4), 0 8px 30px rgba(0, 153, 204, 0.25)',
          backdropFilter: 'blur(15px)',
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
