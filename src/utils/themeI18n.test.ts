import { describe, expect, test } from 'vitest';
import {
  getLocalizedThemeCategory,
  getLocalizedThemeDescription,
  getLocalizedThemeName,
} from './themeI18n';

describe('getLocalizedThemeCategory', () => {
  test('returns the english label only for en-US', () => {
    expect(getLocalizedThemeCategory('tech', 'en-US')).toBe('Tech');
    expect(getLocalizedThemeCategory('nature', 'en-US')).toBe('Nature');
    expect(getLocalizedThemeCategory('minimal', 'en-US')).toBe('Minimal');
    expect(getLocalizedThemeCategory('vibrant', 'en-US')).toBe('Vibrant');
  });

  test('every other language, including zh-CN, gets the chinese label', () => {
    expect(getLocalizedThemeCategory('tech', 'zh-CN')).toBe('科技风');
    expect(getLocalizedThemeCategory('vibrant', 'ja-JP')).toBe('炫彩风');
  });

  test('an unknown category is returned unchanged', () => {
    expect(getLocalizedThemeCategory('custom', 'en-US')).toBe('custom');
    expect(getLocalizedThemeCategory('', 'zh-CN')).toBe('');
  });
});

describe('theme name and description', () => {
  test('known ids resolve both languages', () => {
    expect(getLocalizedThemeName('tech-blue', 'fallback', 'zh-CN')).toBe('科技蓝');
    expect(getLocalizedThemeName('tech-blue', 'fallback', 'en-US')).toBe('Tech Blue');
    expect(getLocalizedThemeDescription('pure-white', 'fallback', 'zh-CN')).toBe(
      '纯净的白色背景，清爽简洁，适合日间使用',
    );
    expect(getLocalizedThemeDescription('pure-white', 'fallback', 'en-US')).toContain('daytime');
  });

  test('a missing id returns the caller fallback for both functions', () => {
    expect(getLocalizedThemeName('does-not-exist', '原名', 'en-US')).toBe('原名');
    expect(getLocalizedThemeDescription('does-not-exist', '原描述', 'zh-CN')).toBe('原描述');
  });

  test('only the exact en-US tag selects english', () => {
    expect(getLocalizedThemeName('amber', 'x', 'en')).toBe('琥珀');
    expect(getLocalizedThemeName('amber', 'x', 'EN-US')).toBe('琥珀');
  });
});
