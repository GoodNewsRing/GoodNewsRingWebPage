import { describe, expect, test, vi } from 'vitest';
import { resolveDefaultLanguage, supportedLanguages } from './index';

describe('resolveDefaultLanguage', () => {
  test('已保存且受支持的偏好优先于浏览器语言', () => {
    expect(resolveDefaultLanguage({ saved: 'en-US', browserLanguage: 'zh-CN' })).toBe('en-US');
    expect(resolveDefaultLanguage({ saved: 'zh-CN', browserLanguage: 'en-US' })).toBe('zh-CN');
  });

  test('保存了不受支持的值时忽略它，改看浏览器语言', () => {
    expect(resolveDefaultLanguage({ saved: 'fr-FR', browserLanguage: 'en-US' })).toBe('en-US');
    expect(resolveDefaultLanguage({ saved: '', browserLanguage: 'zh-CN' })).toBe('zh-CN');
  });

  test('没有保存偏好时精确匹配浏览器语言', () => {
    for (const language of supportedLanguages) {
      expect(resolveDefaultLanguage({ saved: null, browserLanguage: language })).toBe(language);
    }
  });

  test('只给出语言前缀或地区变体时按前缀归类', () => {
    expect(resolveDefaultLanguage({ saved: null, browserLanguage: 'zh' })).toBe('zh-CN');
    expect(resolveDefaultLanguage({ saved: null, browserLanguage: 'zh-Hans' })).toBe('zh-CN');
    expect(resolveDefaultLanguage({ saved: null, browserLanguage: 'ZH-tw' })).toBe('zh-CN');
    expect(resolveDefaultLanguage({ saved: null, browserLanguage: 'en' })).toBe('en-US');
    expect(resolveDefaultLanguage({ saved: null, browserLanguage: 'en-GB' })).toBe('en-US');
  });

  test('浏览器语言无法识别或为空时回退中文', () => {
    expect(resolveDefaultLanguage({ saved: null, browserLanguage: 'fr-FR' })).toBe('zh-CN');
    expect(resolveDefaultLanguage({ saved: null, browserLanguage: '' })).toBe('zh-CN');
    expect(resolveDefaultLanguage({ saved: 'ja', browserLanguage: '' })).toBe('zh-CN');
  });
});

describe('模块初始化时的语言读取', () => {
  test('navigator.language 为空时回退到 userLanguage', async () => {
    vi.resetModules();
    vi.stubGlobal('navigator', { language: '', userLanguage: 'en-GB' });
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    });

    const { default: fresh } = await import('./index');

    expect(fresh.language).toBe('en-US');
    vi.unstubAllGlobals();
  });

  test('浏览器没有提供任何语言信息时回退中文', async () => {
    vi.resetModules();
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    });

    const { default: fresh } = await import('./index');

    expect(fresh.language).toBe('zh-CN');
    vi.unstubAllGlobals();
  });
});
