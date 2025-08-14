import { useContext } from 'react';
import ThemeContext, { ThemeConfig } from '../contexts/ThemeContext';

// 主题Hook的返回类型
interface UseThemeReturn {
  currentTheme: ThemeConfig;
  availableThemes: ThemeConfig[];
  switchTheme: (themeId: string) => void;
  isThemeLoading: boolean;
  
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

  const { currentTheme, availableThemes, switchTheme, isThemeLoading } = context;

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
    isDarkTheme,
    getThemeColor,
    applyThemeStyles
  };
};

export default useTheme;
