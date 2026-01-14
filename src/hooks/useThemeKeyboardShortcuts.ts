import { useEffect, useCallback, useState } from 'react';
import { useTheme } from './useTheme';

interface UseThemeKeyboardShortcutsOptions {
  enabled?: boolean;
  onOpenSelector?: () => void;
  onCloseSelector?: () => void;
}

interface UseThemeKeyboardShortcutsReturn {
  isShortcutsEnabled: boolean;
  setShortcutsEnabled: (enabled: boolean) => void;
  shortcuts: ShortcutInfo[];
}

interface ShortcutInfo {
  key: string;
  description: string;
  action: string;
}

/**
 * 主题键盘快捷键 Hook
 * 支持以下快捷键：
 * - Ctrl/Cmd + Shift + T: 打开/关闭主题选择器
 * - 1-9: 快速切换到对应位置的主题
 * - ←/→: 在主题列表中导航
 * - Escape: 关闭主题选择器
 */
export const useThemeKeyboardShortcuts = (
  options: UseThemeKeyboardShortcutsOptions = {}
): UseThemeKeyboardShortcutsReturn => {
  const { enabled = true, onOpenSelector, onCloseSelector } = options;
  const { availableThemes, customThemes, switchTheme, currentTheme } = useTheme();
  const [isShortcutsEnabled, setShortcutsEnabled] = useState(enabled);

  const allThemes = [...availableThemes, ...customThemes];

  // 快捷键信息
  const shortcuts: ShortcutInfo[] = [
    { key: 'Ctrl/Cmd + Shift + T', description: '打开/关闭主题选择器', action: 'toggle' },
    { key: '1-9', description: '快速切换到对应位置的主题', action: 'quickSwitch' },
    { key: '← / →', description: '切换到上一个/下一个主题', action: 'navigate' },
    { key: 'Escape', description: '关闭主题选择器', action: 'close' },
  ];

  // 获取当前主题索引
  const getCurrentThemeIndex = useCallback(() => {
    return allThemes.findIndex(t => t.id === currentTheme.id);
  }, [allThemes, currentTheme]);

  // 切换到指定索引的主题
  const switchToThemeByIndex = useCallback((index: number) => {
    if (index >= 0 && index < allThemes.length) {
      switchTheme(allThemes[index].id);
    }
  }, [allThemes, switchTheme]);

  // 切换到上一个主题
  const switchToPreviousTheme = useCallback(() => {
    const currentIndex = getCurrentThemeIndex();
    const newIndex = currentIndex <= 0 ? allThemes.length - 1 : currentIndex - 1;
    switchToThemeByIndex(newIndex);
  }, [getCurrentThemeIndex, allThemes.length, switchToThemeByIndex]);

  // 切换到下一个主题
  const switchToNextTheme = useCallback(() => {
    const currentIndex = getCurrentThemeIndex();
    const newIndex = currentIndex >= allThemes.length - 1 ? 0 : currentIndex + 1;
    switchToThemeByIndex(newIndex);
  }, [getCurrentThemeIndex, allThemes.length, switchToThemeByIndex]);

  // 键盘事件处理
  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (!isShortcutsEnabled) return;

    // 忽略输入框中的按键
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }

    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const modKey = isMac ? event.metaKey : event.ctrlKey;

    // Ctrl/Cmd + Shift + T: 打开/关闭主题选择器
    if (modKey && event.shiftKey && event.key.toLowerCase() === 't') {
      event.preventDefault();
      onOpenSelector?.();
      return;
    }

    // Escape: 关闭主题选择器
    if (event.key === 'Escape') {
      onCloseSelector?.();
      return;
    }

    // 数字键 1-9: 快速切换主题
    if (!modKey && !event.shiftKey && !event.altKey) {
      const num = parseInt(event.key, 10);
      if (num >= 1 && num <= 9) {
        event.preventDefault();
        switchToThemeByIndex(num - 1);
        return;
      }
    }

    // 方向键导航
    if (!modKey && !event.shiftKey && !event.altKey) {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        switchToPreviousTheme();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        switchToNextTheme();
        return;
      }
    }
  }, [
    isShortcutsEnabled,
    onOpenSelector,
    onCloseSelector,
    switchToThemeByIndex,
    switchToPreviousTheme,
    switchToNextTheme
  ]);

  // 注册键盘事件监听
  useEffect(() => {
    if (isShortcutsEnabled) {
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isShortcutsEnabled, handleKeyDown]);

  return {
    isShortcutsEnabled,
    setShortcutsEnabled,
    shortcuts
  };
};

export default useThemeKeyboardShortcuts;
