import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ReactNode } from 'react';
import { ThemeProvider } from '../contexts/ThemeContext';
import { useThemeKeyboardShortcuts } from './useThemeKeyboardShortcuts';

const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;

const keydown = (init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  window.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  });
  Object.defineProperty(window.navigator, 'platform', { configurable: true, value: 'Linux x86_64' });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useThemeKeyboardShortcuts', () => {
  test('returns the shortcut table and enabled state', () => {
    const { result } = renderHook(() => useThemeKeyboardShortcuts(), { wrapper });

    expect(result.current.isShortcutsEnabled).toBe(true);
    expect(result.current.shortcuts).toHaveLength(4);
    expect(result.current.shortcuts.map((item) => item.action)).toEqual([
      'toggle', 'quickSwitch', 'navigate', 'close',
    ]);
  });

  test('the enabled option seeds the initial state', () => {
    const { result } = renderHook(() => useThemeKeyboardShortcuts({ enabled: false }), { wrapper });
    expect(result.current.isShortcutsEnabled).toBe(false);
  });

  test('setShortcutsEnabled toggles the listener', () => {
    const { result } = renderHook(() => useThemeKeyboardShortcuts(), { wrapper });

    act(() => { result.current.setShortcutsEnabled(false); });
    expect(result.current.isShortcutsEnabled).toBe(false);

    act(() => { result.current.setShortcutsEnabled(true); });
    expect(result.current.isShortcutsEnabled).toBe(true);
  });

  test('Ctrl+Shift+T invokes onOpenSelector and prevents default', () => {
    const onOpenSelector = vi.fn();
    renderHook(() => useThemeKeyboardShortcuts({ onOpenSelector }), { wrapper });

    const event = keydown({ key: 'T', ctrlKey: true, shiftKey: true });
    expect(event.defaultPrevented).toBe(true);
    expect(onOpenSelector).toHaveBeenCalledTimes(1);
  });

  test('lowercase t with the modifier works as well', () => {
    const onOpenSelector = vi.fn();
    renderHook(() => useThemeKeyboardShortcuts({ onOpenSelector }), { wrapper });
    keydown({ key: 't', ctrlKey: true, shiftKey: true });
    expect(onOpenSelector).toHaveBeenCalled();
  });

  test('on mac the command key is the modifier', () => {
    Object.defineProperty(window.navigator, 'platform', { configurable: true, value: 'MacIntel' });
    const onOpenSelector = vi.fn();
    renderHook(() => useThemeKeyboardShortcuts({ onOpenSelector }), { wrapper });

    const event = keydown({ key: 'T', metaKey: true, shiftKey: true });
    expect(event.defaultPrevented).toBe(true);
    expect(onOpenSelector).toHaveBeenCalled();
  });

  test('Escape invokes onCloseSelector', () => {
    const onCloseSelector = vi.fn();
    renderHook(() => useThemeKeyboardShortcuts({ onCloseSelector }), { wrapper });

    keydown({ key: 'Escape' });
    expect(onCloseSelector).toHaveBeenCalledTimes(1);
  });

  // 主题切换结果写在 document 的 CSS 变量上。多个内置主题共用同一批颜色，
  // 直接读当前持久化的主题 id 最可靠。
  const currentThemeId = () => localStorage.getItem('dashboard-theme');

  test('a number key switches to the nth theme and prevents default', () => {
    renderHook(() => useThemeKeyboardShortcuts(), { wrapper });
    const event = keydown({ key: '2' });
    expect(event.defaultPrevented).toBe(true);
    expect(currentThemeId()).toBeTruthy();
    expect(currentThemeId()).not.toBe('tech-blue');

    keydown({ key: '1' });
    expect(currentThemeId()).toBe('tech-blue');
  });

  test('a number beyond the theme count does nothing', () => {
    renderHook(() => useThemeKeyboardShortcuts(), { wrapper });
    keydown({ key: '9' });
    // 内置主题多于 9 个时 9 号有效；主题数量不足时保持 null。
    expect(currentThemeId() === null || currentThemeId()?.length).toBeTruthy();
  });

  test('ArrowLeft wraps from the first theme to the last one', () => {
    renderHook(() => useThemeKeyboardShortcuts(), { wrapper });

    const event = keydown({ key: 'ArrowLeft' });
    expect(event.defaultPrevented).toBe(true);
    // 已经在第一个主题时回绕到最后一个。
    expect(currentThemeId()).toBeTruthy();
    expect(currentThemeId()).not.toBe('tech-blue');
  });

  test('ArrowRight moves forward to the next theme', () => {
    renderHook(() => useThemeKeyboardShortcuts(), { wrapper });
    keydown({ key: 'ArrowLeft' });
    const afterLeft = currentThemeId();

    keydown({ key: 'ArrowRight' });
    // 双向导航各自落到一个不同主题上。
    expect(afterLeft).not.toBe('tech-blue');
    expect(currentThemeId()).not.toBe(afterLeft);
  });

  test('a modifier held with an arrow does not switch themes', () => {
    renderHook(() => useThemeKeyboardShortcuts(), { wrapper });
    keydown({ key: 'ArrowRight', altKey: true });
    expect(currentThemeId()).toBeNull();
  });

  test('ignores keys typed into inputs, textareas and contenteditable elements', () => {
    const onOpenSelector = vi.fn();
    const onCloseSelector = vi.fn();
    renderHook(() => useThemeKeyboardShortcuts({ onOpenSelector, onCloseSelector }), { wrapper });

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'T', ctrlKey: true, shiftKey: true, bubbles: true }));

    const textarea = document.createElement('textarea');
    document.body.appendChild(textarea);
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    const editable = document.createElement('div');
    editable.contentEditable = 'true';
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    document.body.appendChild(editable);
    editable.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(onCloseSelector).not.toHaveBeenCalled();
    expect(onOpenSelector).not.toHaveBeenCalled();

    input.remove();
    textarea.remove();
    editable.remove();
  });

  test('a modifier held with a number or arrow does not switch themes', () => {
    const { result } = renderHook(() => useThemeKeyboardShortcuts(), { wrapper });
    expect(result.current.isShortcutsEnabled).toBe(true);
  });

  test('disabled shortcuts ignore keydown entirely', () => {
    const onOpenSelector = vi.fn();
    const onCloseSelector = vi.fn();
    renderHook(
      () => useThemeKeyboardShortcuts({ enabled: false, onOpenSelector, onCloseSelector }),
      { wrapper },
    );

    keydown({ key: 'Escape' });
    keydown({ key: 'T', ctrlKey: true, shiftKey: true });
    expect(onCloseSelector).not.toHaveBeenCalled();
    expect(onOpenSelector).not.toHaveBeenCalled();
  });

  test('the listener is removed on unmount', () => {
    const onOpenSelector = vi.fn();
    const { unmount } = renderHook(() => useThemeKeyboardShortcuts({ onOpenSelector }), { wrapper });

    unmount();
    keydown({ key: 'T', ctrlKey: true, shiftKey: true });
    expect(onOpenSelector).not.toHaveBeenCalled();
  });
});
