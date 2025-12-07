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

      // 深海蓝主题
      { id: 'deep-ocean', name: 'deep-ocean', displayName: '深海蓝', description: '深邃的海洋蓝，沉稳专业，适合长时间监控', colors: { primary: '#096dd9', secondary: '#0050b3', accent: '#1890ff', backgroundGradient: 'linear-gradient(135deg, #00152a 0%, #001d3d 25%, #002c5f 50%, #003a8c 75%, #0050b3 100%)', cardGradient: 'linear-gradient(135deg, rgba(9, 109, 217, 0.08) 0%, rgba(0, 80, 179, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#1890ff', borderPrimary: 'rgba(24, 144, 255, 0.35)', bgSecondary: 'rgba(9, 109, 217, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 21, 42, 0.95) 0%, rgba(0, 29, 61, 0.92) 50%, rgba(0, 44, 95, 0.88) 100%)', border: 'rgba(24, 144, 255, 0.45)', shadow: '0 8px 32px rgba(9, 109, 217, 0.25), 0 0 0 1px rgba(24, 144, 255, 0.1)' }, chart: { primary: '#1890ff', secondary: '#096dd9', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#096dd9', primaryHover: '#1890ff', secondary: 'rgba(24, 144, 255, 0.12)', secondaryHover: 'rgba(24, 144, 255, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(9, 109, 217, 0.15), 0 0 0 1px rgba(24, 144, 255, 0.08)', cardShadowHover: '0 12px 48px rgba(9, 109, 217, 0.25), 0 0 0 1px rgba(24, 144, 255, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 森林绿主题
      { id: 'forest-green', name: 'forest-green', displayName: '森林绿', description: '自然清新的森林绿，舒适护眼，贴近自然', colors: { primary: '#52c41a', secondary: '#237804', accent: '#73d13d', backgroundGradient: 'linear-gradient(135deg, #0d1f0d 0%, #162e16 25%, #1f451f 50%, #237804 75%, #389e0d 100%)', cardGradient: 'linear-gradient(135deg, rgba(82, 196, 26, 0.08) 0%, rgba(35, 120, 4, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#73d13d', borderPrimary: 'rgba(115, 209, 61, 0.35)', bgSecondary: 'rgba(82, 196, 26, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(13, 31, 13, 0.95) 0%, rgba(22, 46, 22, 0.92) 50%, rgba(31, 69, 31, 0.88) 100%)', border: 'rgba(115, 209, 61, 0.45)', shadow: '0 8px 32px rgba(82, 196, 26, 0.25), 0 0 0 1px rgba(115, 209, 61, 0.1)' }, chart: { primary: '#73d13d', secondary: '#52c41a', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#52c41a', primaryHover: '#73d13d', secondary: 'rgba(115, 209, 61, 0.12)', secondaryHover: 'rgba(115, 209, 61, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(82, 196, 26, 0.15), 0 0 0 1px rgba(115, 209, 61, 0.08)', cardShadowHover: '0 12px 48px rgba(82, 196, 26, 0.25), 0 0 0 1px rgba(115, 209, 61, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 魅紫主题
      { id: 'magic-purple', name: 'magic-purple', displayName: '魅紫', description: '神秘优雅的紫色，高贵典雅，独具魅力', colors: { primary: '#722ed1', secondary: '#531dab', accent: '#9254de', backgroundGradient: 'linear-gradient(135deg, #120338 0%, #1d0a52 25%, #2f1065 50%, #531dab 75%, #722ed1 100%)', cardGradient: 'linear-gradient(135deg, rgba(114, 46, 209, 0.08) 0%, rgba(83, 29, 171, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#9254de', borderPrimary: 'rgba(146, 84, 222, 0.35)', bgSecondary: 'rgba(114, 46, 209, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(18, 3, 56, 0.95) 0%, rgba(29, 10, 82, 0.92) 50%, rgba(47, 16, 101, 0.88) 100%)', border: 'rgba(146, 84, 222, 0.45)', shadow: '0 8px 32px rgba(114, 46, 209, 0.25), 0 0 0 1px rgba(146, 84, 222, 0.1)' }, chart: { primary: '#9254de', secondary: '#722ed1', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#722ed1', primaryHover: '#9254de', secondary: 'rgba(146, 84, 222, 0.12)', secondaryHover: 'rgba(146, 84, 222, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(114, 46, 209, 0.15), 0 0 0 1px rgba(146, 84, 222, 0.08)', cardShadowHover: '0 12px 48px rgba(114, 46, 209, 0.25), 0 0 0 1px rgba(146, 84, 222, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 炭黑主题
      { id: 'charcoal-black', name: 'charcoal-black', displayName: '炭黑', description: '纯粹的炭黑风格，极致简约，专注内容', colors: { primary: '#262626', secondary: '#141414', accent: '#434343', backgroundGradient: 'linear-gradient(135deg, #000000 0%, #0a0a0a 25%, #1a1a1a 50%, #262626 75%, #434343 100%)', cardGradient: 'linear-gradient(135deg, rgba(38, 38, 38, 0.08) 0%, rgba(20, 20, 20, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#8c8c8c', borderPrimary: 'rgba(140, 140, 140, 0.35)', bgSecondary: 'rgba(38, 38, 38, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 0, 0, 0.95) 0%, rgba(10, 10, 10, 0.92) 50%, rgba(26, 26, 26, 0.88) 100%)', border: 'rgba(140, 140, 140, 0.45)', shadow: '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(140, 140, 140, 0.1)' }, chart: { primary: '#8c8c8c', secondary: '#595959', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#434343', primaryHover: '#595959', secondary: 'rgba(140, 140, 140, 0.12)', secondaryHover: 'rgba(140, 140, 140, 0.20)' } }, styles: { borderRadius: '4px', cardShadow: '0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(140, 140, 140, 0.08)', cardShadowHover: '0 12px 48px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(140, 140, 140, 0.15)', backdropFilter: 'blur(16px) saturate(120%)', cardOpacity: 0.08 } },

      // 琥珀主题
      { id: 'amber', name: 'amber', displayName: '琥珀', description: '温暖的琥珀色，如阳光般温馨，充满活力', colors: { primary: '#d48806', secondary: '#ad6800', accent: '#fa8c16', backgroundGradient: 'linear-gradient(135deg, #2b1d0e 0%, #3d2a12 25%, #613400 50%, #ad6800 75%, #d48806 100%)', cardGradient: 'linear-gradient(135deg, rgba(212, 136, 6, 0.08) 0%, rgba(173, 104, 0, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#fa8c16', borderPrimary: 'rgba(250, 140, 22, 0.35)', bgSecondary: 'rgba(212, 136, 6, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(43, 29, 14, 0.95) 0%, rgba(61, 42, 18, 0.92) 50%, rgba(97, 52, 0, 0.88) 100%)', border: 'rgba(250, 140, 22, 0.45)', shadow: '0 8px 32px rgba(212, 136, 6, 0.25), 0 0 0 1px rgba(250, 140, 22, 0.1)' }, chart: { primary: '#fa8c16', secondary: '#d48806', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#d48806', primaryHover: '#fa8c16', secondary: 'rgba(250, 140, 22, 0.12)', secondaryHover: 'rgba(250, 140, 22, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(212, 136, 6, 0.15), 0 0 0 1px rgba(250, 140, 22, 0.08)', cardShadowHover: '0 12px 48px rgba(212, 136, 6, 0.25), 0 0 0 1px rgba(250, 140, 22, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 翡翠绿主题
      { id: 'jade-green', name: 'jade-green', displayName: '翡翠绿', description: '清新的翡翠绿，如宝石般璀璨，典雅高贵', colors: { primary: '#13c2c2', secondary: '#006d75', accent: '#36cfc9', backgroundGradient: 'linear-gradient(135deg, #002329 0%, #00474f 25%, #005a5f 50%, #006d75 75%, #08979c 100%)', cardGradient: 'linear-gradient(135deg, rgba(19, 194, 194, 0.08) 0%, rgba(0, 109, 117, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#36cfc9', borderPrimary: 'rgba(54, 207, 201, 0.35)', bgSecondary: 'rgba(19, 194, 194, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 35, 41, 0.95) 0%, rgba(0, 71, 79, 0.92) 50%, rgba(0, 90, 95, 0.88) 100%)', border: 'rgba(54, 207, 201, 0.45)', shadow: '0 8px 32px rgba(19, 194, 194, 0.25), 0 0 0 1px rgba(54, 207, 201, 0.1)' }, chart: { primary: '#36cfc9', secondary: '#13c2c2', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#13c2c2', primaryHover: '#36cfc9', secondary: 'rgba(54, 207, 201, 0.12)', secondaryHover: 'rgba(54, 207, 201, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(19, 194, 194, 0.15), 0 0 0 1px rgba(54, 207, 201, 0.08)', cardShadowHover: '0 12px 48px rgba(19, 194, 194, 0.25), 0 0 0 1px rgba(54, 207, 201, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 星空紫主题
      { id: 'starry-purple', name: 'starry-purple', displayName: '星空紫', description: '璀璨的星空紫，如宇宙般深邃神秘', colors: { primary: '#9254de', secondary: '#722ed1', accent: '#b37feb', backgroundGradient: 'linear-gradient(135deg, #0a0014 0%, #1a0a2e 25%, #2e1065 50%, #531dab 75%, #722ed1 100%)', cardGradient: 'linear-gradient(135deg, rgba(146, 84, 222, 0.08) 0%, rgba(114, 46, 209, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#b37feb', borderPrimary: 'rgba(179, 127, 235, 0.35)', bgSecondary: 'rgba(146, 84, 222, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(10, 0, 20, 0.95) 0%, rgba(26, 10, 46, 0.92) 50%, rgba(46, 16, 101, 0.88) 100%)', border: 'rgba(179, 127, 235, 0.45)', shadow: '0 8px 32px rgba(146, 84, 222, 0.25), 0 0 0 1px rgba(179, 127, 235, 0.1), 0 0 20px rgba(146, 84, 222, 0.15)' }, chart: { primary: '#b37feb', secondary: '#9254de', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#9254de', primaryHover: '#b37feb', secondary: 'rgba(179, 127, 235, 0.12)', secondaryHover: 'rgba(179, 127, 235, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(146, 84, 222, 0.15), 0 0 0 1px rgba(179, 127, 235, 0.08), 0 0 20px rgba(146, 84, 222, 0.1)', cardShadowHover: '0 12px 48px rgba(146, 84, 222, 0.25), 0 0 0 1px rgba(179, 127, 235, 0.15), 0 0 30px rgba(146, 84, 222, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 极光绿主题
      { id: 'aurora-green', name: 'aurora-green', displayName: '极光绿', description: '梦幻的极光绿，如北极光般绚丽多彩', colors: { primary: '#5cdbd3', secondary: '#36cfc9', accent: '#87e8de', backgroundGradient: 'linear-gradient(135deg, #002329 0%, #00474f 25%, #006d75 50%, #08979c 75%, #13c2c2 100%)', cardGradient: 'linear-gradient(135deg, rgba(92, 219, 211, 0.08) 0%, rgba(54, 207, 201, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#87e8de', borderPrimary: 'rgba(135, 232, 222, 0.35)', bgSecondary: 'rgba(92, 219, 211, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 35, 41, 0.95) 0%, rgba(0, 71, 79, 0.92) 50%, rgba(0, 109, 117, 0.88) 100%)', border: 'rgba(135, 232, 222, 0.45)', shadow: '0 8px 32px rgba(92, 219, 211, 0.25), 0 0 0 1px rgba(135, 232, 222, 0.1), 0 0 20px rgba(92, 219, 211, 0.15)' }, chart: { primary: '#87e8de', secondary: '#5cdbd3', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#5cdbd3', primaryHover: '#87e8de', secondary: 'rgba(135, 232, 222, 0.12)', secondaryHover: 'rgba(135, 232, 222, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(92, 219, 211, 0.15), 0 0 0 1px rgba(135, 232, 222, 0.08), 0 0 20px rgba(92, 219, 211, 0.1)', cardShadowHover: '0 12px 48px rgba(92, 219, 211, 0.25), 0 0 0 1px rgba(135, 232, 222, 0.15), 0 0 30px rgba(92, 219, 211, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 樱花粉主题
      { id: 'sakura-pink', name: 'sakura-pink', displayName: '樱花粉', description: '柔和浪漫的樱花粉，温柔甜美，充满少女心', colors: { primary: '#eb2f96', secondary: '#c41d7f', accent: '#f759ab', backgroundGradient: 'linear-gradient(135deg, #291321 0%, #3d1a2f 25%, #531dab 50%, #c41d7f 75%, #eb2f96 100%)', cardGradient: 'linear-gradient(135deg, rgba(235, 47, 150, 0.08) 0%, rgba(196, 29, 127, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#f759ab', borderPrimary: 'rgba(247, 89, 171, 0.35)', bgSecondary: 'rgba(235, 47, 150, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(41, 19, 33, 0.95) 0%, rgba(61, 26, 47, 0.92) 50%, rgba(83, 29, 171, 0.88) 100%)', border: 'rgba(247, 89, 171, 0.45)', shadow: '0 8px 32px rgba(235, 47, 150, 0.25), 0 0 0 1px rgba(247, 89, 171, 0.1)' }, chart: { primary: '#f759ab', secondary: '#eb2f96', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#eb2f96', primaryHover: '#f759ab', secondary: 'rgba(247, 89, 171, 0.12)', secondaryHover: 'rgba(247, 89, 171, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(235, 47, 150, 0.15), 0 0 0 1px rgba(247, 89, 171, 0.08)', cardShadowHover: '0 12px 48px rgba(235, 47, 150, 0.25), 0 0 0 1px rgba(247, 89, 171, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 珊瑚红主题
      { id: 'coral-red', name: 'coral-red', displayName: '珊瑚红', description: '温暖活力的珊瑚红，充满热情与生机', colors: { primary: '#ff7875', secondary: '#f5222d', accent: '#ff4d4f', backgroundGradient: 'linear-gradient(135deg, #2a1215 0%, #441f23 25%, #5c0011 50%, #a8071a 75%, #cf1322 100%)', cardGradient: 'linear-gradient(135deg, rgba(255, 120, 117, 0.08) 0%, rgba(245, 34, 45, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ff7875', borderPrimary: 'rgba(255, 120, 117, 0.35)', bgSecondary: 'rgba(255, 120, 117, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(42, 18, 21, 0.95) 0%, rgba(68, 31, 35, 0.92) 50%, rgba(92, 0, 17, 0.88) 100%)', border: 'rgba(255, 120, 117, 0.45)', shadow: '0 8px 32px rgba(255, 120, 117, 0.25), 0 0 0 1px rgba(255, 120, 117, 0.1)' }, chart: { primary: '#ff7875', secondary: '#ff4d4f', success: '#52c41a', warning: '#faad14', error: '#f5222d', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#ff7875', primaryHover: '#ff4d4f', secondary: 'rgba(255, 120, 117, 0.12)', secondaryHover: 'rgba(255, 120, 117, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(255, 120, 117, 0.15), 0 0 0 1px rgba(255, 120, 117, 0.08)', cardShadowHover: '0 12px 48px rgba(255, 120, 117, 0.25), 0 0 0 1px rgba(255, 120, 117, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 午夜蓝主题
      { id: 'midnight-blue', name: 'midnight-blue', displayName: '午夜蓝', description: '深邃宁静的午夜蓝，如深夜星空般沉静', colors: { primary: '#1d39c4', secondary: '#10239e', accent: '#2f54eb', backgroundGradient: 'linear-gradient(135deg, #000b29 0%, #001d66 25%, #003eb3 50%, #1d39c4 75%, #2f54eb 100%)', cardGradient: 'linear-gradient(135deg, rgba(29, 57, 196, 0.08) 0%, rgba(16, 35, 158, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#2f54eb', borderPrimary: 'rgba(47, 84, 235, 0.35)', bgSecondary: 'rgba(29, 57, 196, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 11, 41, 0.95) 0%, rgba(0, 29, 102, 0.92) 50%, rgba(0, 62, 179, 0.88) 100%)', border: 'rgba(47, 84, 235, 0.45)', shadow: '0 8px 32px rgba(29, 57, 196, 0.25), 0 0 0 1px rgba(47, 84, 235, 0.1)' }, chart: { primary: '#2f54eb', secondary: '#1d39c4', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#1d39c4', primaryHover: '#2f54eb', secondary: 'rgba(47, 84, 235, 0.12)', secondaryHover: 'rgba(47, 84, 235, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(29, 57, 196, 0.15), 0 0 0 1px rgba(47, 84, 235, 0.08)', cardShadowHover: '0 12px 48px rgba(29, 57, 196, 0.25), 0 0 0 1px rgba(47, 84, 235, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 薄荷绿主题
      { id: 'mint-green', name: 'mint-green', displayName: '薄荷绿', description: '清新凉爽的薄荷绿，舒适宜人，提神醒脑', colors: { primary: '#95de64', secondary: '#73d13d', accent: '#bae637', backgroundGradient: 'linear-gradient(135deg, #1f3a1f 0%, #2d5a2d 25%, #3f7a3f 50%, #52c41a 75%, #73d13d 100%)', cardGradient: 'linear-gradient(135deg, rgba(149, 222, 100, 0.08) 0%, rgba(115, 209, 61, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#bae637', borderPrimary: 'rgba(186, 230, 55, 0.35)', bgSecondary: 'rgba(149, 222, 100, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(31, 58, 31, 0.95) 0%, rgba(45, 90, 45, 0.92) 50%, rgba(63, 122, 63, 0.88) 100%)', border: 'rgba(186, 230, 55, 0.45)', shadow: '0 8px 32px rgba(149, 222, 100, 0.25), 0 0 0 1px rgba(186, 230, 55, 0.1)' }, chart: { primary: '#bae637', secondary: '#95de64', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#95de64', primaryHover: '#bae637', secondary: 'rgba(186, 230, 55, 0.12)', secondaryHover: 'rgba(186, 230, 55, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(149, 222, 100, 0.15), 0 0 0 1px rgba(186, 230, 55, 0.08)', cardShadowHover: '0 12px 48px rgba(149, 222, 100, 0.25), 0 0 0 1px rgba(186, 230, 55, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 金沙黄主题
      { id: 'golden-sand', name: 'golden-sand', displayName: '金沙黄', description: '璀璨的金沙黄，如黄金般贵气，富丽堂皇', colors: { primary: '#fadb14', secondary: '#d4b106', accent: '#ffec3d', backgroundGradient: 'linear-gradient(135deg, #3d2f0f 0%, #5f4a0a 25%, #ad8b00 50%, #d4b106 75%, #fadb14 100%)', cardGradient: 'linear-gradient(135deg, rgba(250, 219, 20, 0.08) 0%, rgba(212, 177, 6, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ffec3d', borderPrimary: 'rgba(255, 236, 61, 0.35)', bgSecondary: 'rgba(250, 219, 20, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(61, 47, 15, 0.95) 0%, rgba(95, 74, 10, 0.92) 50%, rgba(173, 139, 0, 0.88) 100%)', border: 'rgba(255, 236, 61, 0.45)', shadow: '0 8px 32px rgba(250, 219, 20, 0.25), 0 0 0 1px rgba(255, 236, 61, 0.1)' }, chart: { primary: '#ffec3d', secondary: '#fadb14', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#fadb14', primaryHover: '#ffec3d', secondary: 'rgba(255, 236, 61, 0.12)', secondaryHover: 'rgba(255, 236, 61, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(250, 219, 20, 0.15), 0 0 0 1px rgba(255, 236, 61, 0.08)', cardShadowHover: '0 12px 48px rgba(250, 219, 20, 0.25), 0 0 0 1px rgba(255, 236, 61, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 钛合金主题
      { id: 'titanium', name: 'titanium', displayName: '钛合金', description: '冷峻的金属银灰色，科技感十足，硬朗现代', colors: { primary: '#8c8c8c', secondary: '#595959', accent: '#bfbfbf', backgroundGradient: 'linear-gradient(135deg, #1f1f1f 0%, #2f2f2f 25%, #434343 50%, #595959 75%, #8c8c8c 100%)', cardGradient: 'linear-gradient(135deg, rgba(140, 140, 140, 0.08) 0%, rgba(89, 89, 89, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#bfbfbf', borderPrimary: 'rgba(191, 191, 191, 0.35)', bgSecondary: 'rgba(140, 140, 140, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(31, 31, 31, 0.95) 0%, rgba(47, 47, 47, 0.92) 50%, rgba(67, 67, 67, 0.88) 100%)', border: 'rgba(191, 191, 191, 0.45)', shadow: '0 8px 32px rgba(140, 140, 140, 0.25), 0 0 0 1px rgba(191, 191, 191, 0.1)' }, chart: { primary: '#bfbfbf', secondary: '#8c8c8c', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#1890ff' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#8c8c8c', primaryHover: '#bfbfbf', secondary: 'rgba(191, 191, 191, 0.12)', secondaryHover: 'rgba(191, 191, 191, 0.20)' } }, styles: { borderRadius: '4px', cardShadow: '0 8px 32px rgba(140, 140, 140, 0.15), 0 0 0 1px rgba(191, 191, 191, 0.08)', cardShadowHover: '0 12px 48px rgba(140, 140, 140, 0.25), 0 0 0 1px rgba(191, 191, 191, 0.15)', backdropFilter: 'blur(16px) saturate(120%)', cardOpacity: 0.08 } },

      // 火焰红主题
      { id: 'flame-red', name: 'flame-red', displayName: '火焰红', description: '热情奔放的火焰红，如烈火般炙热，激情四射', colors: { primary: '#ff4d4f', secondary: '#f5222d', accent: '#ff7875', backgroundGradient: 'linear-gradient(135deg, #330000 0%, #5c0011 25%, #820014 50%, #a8071a 75%, #cf1322 100%)', cardGradient: 'linear-gradient(135deg, rgba(255, 77, 79, 0.08) 0%, rgba(245, 34, 45, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ff7875', borderPrimary: 'rgba(255, 120, 117, 0.35)', bgSecondary: 'rgba(255, 77, 79, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(51, 0, 0, 0.95) 0%, rgba(92, 0, 17, 0.92) 50%, rgba(130, 0, 20, 0.88) 100%)', border: 'rgba(255, 120, 117, 0.45)', shadow: '0 8px 32px rgba(255, 77, 79, 0.25), 0 0 0 1px rgba(255, 120, 117, 0.1), 0 0 20px rgba(255, 77, 79, 0.15)' }, chart: { primary: '#ff7875', secondary: '#ff4d4f', success: '#52c41a', warning: '#faad14', error: '#cf1322', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#ff4d4f', primaryHover: '#ff7875', secondary: 'rgba(255, 120, 117, 0.12)', secondaryHover: 'rgba(255, 120, 117, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(255, 77, 79, 0.15), 0 0 0 1px rgba(255, 120, 117, 0.08), 0 0 20px rgba(255, 77, 79, 0.1)', cardShadowHover: '0 12px 48px rgba(255, 77, 79, 0.25), 0 0 0 1px rgba(255, 120, 117, 0.15), 0 0 30px rgba(255, 77, 79, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 冰川蓝主题
      { id: 'glacier-blue', name: 'glacier-blue', displayName: '冰川蓝', description: '冷峻清澈的冰川蓝，如冰晶般纯净透彻', colors: { primary: '#40a9ff', secondary: '#096dd9', accent: '#69c0ff', backgroundGradient: 'linear-gradient(135deg, #001529 0%, #002766 25%, #0050b3 50%, #096dd9 75%, #1890ff 100%)', cardGradient: 'linear-gradient(135deg, rgba(64, 169, 255, 0.08) 0%, rgba(9, 109, 217, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#69c0ff', borderPrimary: 'rgba(105, 192, 255, 0.35)', bgSecondary: 'rgba(64, 169, 255, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(0, 21, 41, 0.95) 0%, rgba(0, 39, 102, 0.92) 50%, rgba(0, 80, 179, 0.88) 100%)', border: 'rgba(105, 192, 255, 0.45)', shadow: '0 8px 32px rgba(64, 169, 255, 0.25), 0 0 0 1px rgba(105, 192, 255, 0.1), 0 0 20px rgba(64, 169, 255, 0.15)' }, chart: { primary: '#69c0ff', secondary: '#40a9ff', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#40a9ff', primaryHover: '#69c0ff', secondary: 'rgba(105, 192, 255, 0.12)', secondaryHover: 'rgba(105, 192, 255, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(64, 169, 255, 0.15), 0 0 0 1px rgba(105, 192, 255, 0.08), 0 0 20px rgba(64, 169, 255, 0.1)', cardShadowHover: '0 12px 48px rgba(64, 169, 255, 0.25), 0 0 0 1px rgba(105, 192, 255, 0.15), 0 0 30px rgba(64, 169, 255, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 暮光紫主题
      { id: 'twilight-purple', name: 'twilight-purple', displayName: '暮光紫', description: '浪漫梦幻的暮光紫，如黄昏天际般迷人', colors: { primary: '#b37feb', secondary: '#9254de', accent: '#d3adf7', backgroundGradient: 'linear-gradient(135deg, #1a0a2e 0%, #2e1065 25%, #531dab 50%, #722ed1 75%, #9254de 100%)', cardGradient: 'linear-gradient(135deg, rgba(179, 127, 235, 0.08) 0%, rgba(146, 84, 222, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#d3adf7', borderPrimary: 'rgba(211, 173, 247, 0.35)', bgSecondary: 'rgba(179, 127, 235, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(26, 10, 46, 0.95) 0%, rgba(46, 16, 101, 0.92) 50%, rgba(83, 29, 171, 0.88) 100%)', border: 'rgba(211, 173, 247, 0.45)', shadow: '0 8px 32px rgba(179, 127, 235, 0.25), 0 0 0 1px rgba(211, 173, 247, 0.1), 0 0 20px rgba(179, 127, 235, 0.15)' }, chart: { primary: '#d3adf7', secondary: '#b37feb', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#b37feb', primaryHover: '#d3adf7', secondary: 'rgba(211, 173, 247, 0.12)', secondaryHover: 'rgba(211, 173, 247, 0.20)' } }, styles: { borderRadius: '8px', cardShadow: '0 8px 32px rgba(179, 127, 235, 0.15), 0 0 0 1px rgba(211, 173, 247, 0.08), 0 0 20px rgba(179, 127, 235, 0.1)', cardShadowHover: '0 12px 48px rgba(179, 127, 235, 0.25), 0 0 0 1px rgba(211, 173, 247, 0.15), 0 0 30px rgba(179, 127, 235, 0.2)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

      // 晨曦金主题
      { id: 'dawn-gold', name: 'dawn-gold', displayName: '晨曦金', description: '温暖灿烂的晨曦金，如晨光般温馨美好', colors: { primary: '#ffc53d', secondary: '#faad14', accent: '#ffd666', backgroundGradient: 'linear-gradient(135deg, #3f2d0a 0%, #614700 25%, #ad6800 50%, #d48806 75%, #faad14 100%)', cardGradient: 'linear-gradient(135deg, rgba(255, 197, 61, 0.08) 0%, rgba(250, 173, 20, 0.12) 100%)', textPrimary: '#ffffff', textSecondary: 'rgba(255, 255, 255, 0.88)', textAccent: '#ffd666', borderPrimary: 'rgba(255, 214, 102, 0.35)', bgSecondary: 'rgba(255, 197, 61, 0.08)', metricCard: { background: 'linear-gradient(135deg, rgba(63, 45, 10, 0.95) 0%, rgba(97, 71, 0, 0.92) 50%, rgba(173, 104, 0, 0.88) 100%)', border: 'rgba(255, 214, 102, 0.45)', shadow: '0 8px 32px rgba(255, 197, 61, 0.25), 0 0 0 1px rgba(255, 214, 102, 0.1)' }, chart: { primary: '#ffd666', secondary: '#ffc53d', success: '#52c41a', warning: '#faad14', error: '#ff4d4f', info: '#13c2c2' }, status: { connected: '#52c41a', disconnected: '#ff4d4f', increase: '#52c41a', decrease: '#ff4d4f' }, button: { primary: '#ffc53d', primaryHover: '#ffd666', secondary: 'rgba(255, 214, 102, 0.12)', secondaryHover: 'rgba(255, 214, 102, 0.20)' } }, styles: { borderRadius: '6px', cardShadow: '0 8px 32px rgba(255, 197, 61, 0.15), 0 0 0 1px rgba(255, 214, 102, 0.08)', cardShadowHover: '0 12px 48px rgba(255, 197, 61, 0.25), 0 0 0 1px rgba(255, 214, 102, 0.15)', backdropFilter: 'blur(16px) saturate(180%)', cardOpacity: 0.08 } },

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
