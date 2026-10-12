import { act, renderHook } from '@testing-library/react';
import { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { favoriteSimilarityReason, frequentCategoryReason, parseTimeToMinutes, recommendThemes, scheduledThemeId, selectActiveSchedule, ThemeConfig, ThemeProvider, ThemeSchedule, themeTone, toneMatchReason, useTheme } from './ThemeContext';
import i18n from '../i18n';

const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;

const schedule = (overrides: Partial<ThemeSchedule>): ThemeSchedule => ({
  id: 's',
  name: '调度',
  themeId: 'dark-green',
  startTime: '09:00',
  endTime: '17:00',
  enabled: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  type: 'custom',
  ...overrides,
});

describe('schedule selection', () => {
  const at = (hhmm: string) => new Date(`2026-10-12T${hhmm}:00`);

  test('parses HH:mm into minutes from midnight', () => {
    expect(parseTimeToMinutes('00:00')).toBe(0);
    expect(parseTimeToMinutes('09:05')).toBe(9 * 60 + 5);
    expect(parseTimeToMinutes('23:59')).toBe(23 * 60 + 59);
  });

  test('a window includes its start minute and excludes its end minute', () => {
    const windowed = [schedule({})];
    expect(selectActiveSchedule(windowed, at('09:00'))?.id).toBe('s');
    expect(selectActiveSchedule(windowed, at('16:59'))?.id).toBe('s');
    expect(selectActiveSchedule(windowed, at('17:00'))).toBeNull();
    expect(selectActiveSchedule(windowed, at('08:59'))).toBeNull();
  });

  test('a window crossing midnight matches both sides of midnight and nothing between', () => {
    const overnight = [schedule({ startTime: '22:00', endTime: '06:00' })];
    expect(selectActiveSchedule(overnight, at('22:00'))).not.toBeNull();
    expect(selectActiveSchedule(overnight, at('23:59'))).not.toBeNull();
    expect(selectActiveSchedule(overnight, at('00:00'))).not.toBeNull();
    expect(selectActiveSchedule(overnight, at('05:59'))).not.toBeNull();
    expect(selectActiveSchedule(overnight, at('06:00'))).toBeNull();
    expect(selectActiveSchedule(overnight, at('12:00'))).toBeNull();
  });

  test('disabled schedules never match and an empty list matches nothing', () => {
    expect(selectActiveSchedule([], at('12:00'))).toBeNull();
    expect(selectActiveSchedule([schedule({ enabled: false })], at('12:00'))).toBeNull();
  });

  test('when several windows match, the most recently created one wins', () => {
    const schedules = [
      schedule({ id: 'old', createdAt: '2026-09-01T00:00:00.000Z' }),
      schedule({ id: 'new', createdAt: '2026-10-11T00:00:00.000Z' }),
      schedule({ id: 'mid', createdAt: '2026-10-01T00:00:00.000Z' }),
    ];
    expect(selectActiveSchedule(schedules, at('12:00'))?.id).toBe('new');
  });

  test('a schedule with an unparseable time never matches', () => {
    expect(selectActiveSchedule([schedule({ startTime: 'noon' })], at('12:00'))).toBeNull();
  });

  test('scheduledThemeId picks by schedule type and the 6/18 hour boundary', () => {
    const daynight = schedule({
      type: 'daynight',
      daylightThemeId: 'cyberpunk',
      nightThemeId: 'minimal-black',
    });
    expect(scheduledThemeId(null, at('12:00'))).toBeNull();
    expect(scheduledThemeId(schedule({}), at('12:00'))).toBe('dark-green');
    expect(scheduledThemeId(daynight, at('06:00'))).toBe('cyberpunk');
    expect(scheduledThemeId(daynight, at('17:59'))).toBe('cyberpunk');
    expect(scheduledThemeId(daynight, at('18:00'))).toBe('minimal-black');
    expect(scheduledThemeId(daynight, at('05:59'))).toBe('minimal-black');
    expect(scheduledThemeId(schedule({ type: 'daynight' }), at('12:00'))).toBeNull();
  });
});

// 自定义主题会被原样写进 DOM，颜色结构必须完整，否则 applyThemeToDOM 读到 undefined。
const minimalTheme = {
  displayName: '自定义红',
  description: '测试用',
  category: 'vibrant' as const,
  colors: {
    primary: '#ff0000',
    secondary: '#cc0000',
    accent: '#ff6666',
    backgroundGradient: 'none',
    cardGradient: 'none',
    textPrimary: '#ffffff',
    textSecondary: '#eeeeee',
    textAccent: '#ff6666',
    borderPrimary: '#ff0000',
    bgSecondary: '#330000',
    metricCard: { background: 'none', border: '#ff0000', shadow: 'none' },
    chart: { primary: '#ff0000', secondary: '#cc0000', success: '#00ff00', warning: '#ffff00', error: '#ff0000', info: '#0000ff' },
    status: { connected: '#00ff00', disconnected: '#ff0000', increase: '#00ff00', decrease: '#ff0000' },
    button: { primary: '#ff0000', primaryHover: '#cc0000', secondary: '#330000', secondaryHover: '#550000' },
  },
  styles: {
    borderRadius: '4px',
    cardShadow: 'none',
    cardShadowHover: 'none',
    backdropFilter: 'none',
    cardOpacity: 0.9,
  },
};

const themeWith = (id: string, primary: string, category: ThemeConfig['category'] = 'tech'): ThemeConfig =>
  ({
    ...minimalTheme,
    id,
    name: id,
    displayName: id,
    category,
    // 三色都用主色，相似度才由主色决定；否则共享的默认 secondary/accent 会把所有主题都拉成"相似"。
    colors: { ...minimalTheme.colors, primary, secondary: primary, accent: primary },
  }) as ThemeConfig;

describe('recommendation reasons', () => {
  const favorite = themeWith('fav', '#ff0000');

  test('themeTone reads only the primary color', () => {
    expect(themeTone(themeWith('w', '#ff0000'))).toBe('warm');
    expect(themeTone(themeWith('c', '#0000ff'))).toBe('cool');
    expect(themeTone(themeWith('n', '#808080'))).toBe('neutral');
  });

  test('favorite similarity names the favorite in the active language', () => {
    expect(favoriteSimilarityReason(favorite, 'zh-CN')).toBe('与您收藏的「fav」风格相似');
    expect(favoriteSimilarityReason(favorite, 'en-US')).toBe('Similar style to your favorite "fav"');
  });

  test('tone reasons cover both tones and both languages', () => {
    expect(toneMatchReason('warm', 'zh-CN')).toBe('暖色调主题，与当前风格相近');
    expect(toneMatchReason('cool', 'zh-CN')).toBe('冷色调主题，与当前风格相近');
    expect(toneMatchReason('warm', 'en-US')).toBe('Warm-toned theme close to your current style');
    expect(toneMatchReason('cool', 'en-US')).toBe('Cool-toned theme close to your current style');
  });

  test('frequent category reasons use the localized category name', () => {
    expect(frequentCategoryReason('tech', 'zh-CN')).toBe('您常用的「科技风」分类主题');
    expect(frequentCategoryReason('nature', 'en-US')).toBe('Theme from your frequently used "Nature" category');
    expect(frequentCategoryReason('unknown', 'zh-CN')).toBe('您常用的「unknown」分类主题');
  });
});

describe('recommendThemes', () => {
  const red = themeWith('red', '#ff0000', 'vibrant');
  const orange = themeWith('orange', '#ff8800', 'vibrant');
  const blue = themeWith('blue', '#0000ff', 'tech');
  const cyan = themeWith('cyan', '#00ffff', 'tech');
  const green = themeWith('green', '#808080', 'nature');
  const themes = [red, orange, blue, cyan, green];
  const usage = (themeId: string) => [{ themeId, totalDuration: 1, lastUsed: '2026-10-01T00:00:00.000Z', usageCount: 1 }];

  test('ranks favorite similarity above tone matches and skips the favorite and current theme', () => {
    const result = recommendThemes({
      themes,
      favorites: ['red'],
      currentTheme: blue,
      mostUsed: [],
      language: 'zh-CN',
      limit: 10,
      similarTo: () => [{ theme: orange, similarity: 90 }, { theme: blue, similarity: 80 }, { theme: red, similarity: 70 }],
    });

    expect(result.map((item) => [item.theme.id, item.reason])).toEqual([
      ['orange', '与您收藏的「red」风格相似'],
      ['cyan', '冷色调主题，与当前风格相近'],
    ]);
  });

  test('a theme similar to two favorites is recommended only once, keeping the first score', () => {
    const alsoRed = themeWith('also-red', '#ff0000', 'vibrant');
    const result = recommendThemes({
      themes: [...themes, alsoRed],
      favorites: ['red', 'also-red'],
      currentTheme: null,
      mostUsed: [],
      language: 'zh-CN',
      similarTo: (favorite) => [{ theme: orange, similarity: favorite.id === 'red' ? 90 : 10 }],
    });
    expect(result.filter((item) => item.theme.id === 'orange')).toEqual([
      { theme: orange, reason: '与您收藏的「red」风格相似' },
    ]);
  });

  test('a neutral current theme produces no tone matches', () => {
    const neutral = themeWith('neutral', '#808080', 'nature');
    const result = recommendThemes({
      themes: [neutral, red],
      favorites: [],
      currentTheme: neutral,
      mostUsed: [],
      language: 'zh-CN',
      limit: 10,
    });
    expect(result).toEqual([]);
  });

  test('a warm current theme recommends other warm themes', () => {
    const result = recommendThemes({
      themes,
      favorites: [],
      currentTheme: red,
      mostUsed: [],
      language: 'en-US',
      limit: 10,
    });
    expect(result.map((item) => item.theme.id)).toEqual(['orange']);
    expect(result[0].reason).toBe('Warm-toned theme close to your current style');
  });

  test('usage history recommends other themes of the same category, excluding the used one', () => {
    const result = recommendThemes({
      themes,
      favorites: [],
      currentTheme: null,
      mostUsed: usage('blue'),
      language: 'en-US',
      limit: 10,
    });
    expect(result).toEqual([{ theme: cyan, reason: 'Theme from your frequently used "Tech" category' }]);
  });

  test('a usage record pointing at an unknown theme adds no category', () => {
    const result = recommendThemes({
      themes,
      favorites: [],
      currentTheme: null,
      mostUsed: usage('gone'),
      language: 'zh-CN',
      limit: 10,
    });
    expect(result).toEqual([]);
  });

  test('the highest score comes first and the result is cut at the limit', () => {
    const result = recommendThemes({
      themes,
      favorites: ['red'],
      currentTheme: null,
      mostUsed: usage('green'),
      language: 'zh-CN',
      limit: 1,
      similarTo: () => [{ theme: orange, similarity: 90 }, { theme: blue, similarity: 20 }],
    });
    expect(result.map((item) => item.theme.id)).toEqual(['orange']);
  });
});

describe('ThemeProvider', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    });
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-12T12:00:00'));
    i18n.changeLanguage('zh-CN');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test('mounts the default theme when storage is empty and reports loading done', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.isThemeLoading).toBe(false);
    expect(result.current.currentTheme.id).toBe('tech-blue');
    expect(result.current.favorites).toEqual([]);
    expect(result.current.customThemes).toEqual([]);
    expect(result.current.schedules).toEqual([]);
    expect(result.current.usageStats).toEqual([]);
    expect(document.documentElement.style.getPropertyValue('--theme-primary')).toBe('#1890ff');
  });

  test('useTheme throws outside a provider', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useTheme())).toThrow('useTheme must be used within a ThemeProvider');
    error.mockRestore();
  });

  test('a saved theme, favorites and stats are restored on mount', () => {
    localStorage.setItem('dashboard-theme', 'dark-green');
    localStorage.setItem('dashboard-theme-favorites', JSON.stringify(['tech-blue']));
    localStorage.setItem(
      'dashboard-theme-usage-stats',
      JSON.stringify([{ themeId: 'tech-blue', totalDuration: 5000, lastUsed: '2026-10-11T00:00:00.000Z', usageCount: 2 }]),
    );

    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.currentTheme.id).toBe('dark-green');
    expect(result.current.favorites).toEqual(['tech-blue']);
    expect(result.current.usageStats).toEqual([
      { themeId: 'tech-blue', totalDuration: 5000, lastUsed: '2026-10-11T00:00:00.000Z', usageCount: 2 },
    ]);
  });

  test('a throwing localStorage falls back to the defaults and still saves in memory', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const throwing = () => { throw new Error('quota'); };
    vi.stubGlobal('localStorage', { getItem: throwing, setItem: throwing, removeItem: throwing, clear: throwing });

    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.currentTheme.id).toBe('tech-blue');
    expect(result.current.favorites).toEqual([]);
    expect(result.current.customThemes).toEqual([]);
    expect(result.current.schedules).toEqual([]);
    expect(result.current.usageStats).toEqual([]);
    expect(result.current.effectSettings.particleDensity).toBe(30);

    // 写失败只记一条警告，内存里的状态照常更新。
    act(() => { result.current.toggleFavorite('dark-green'); });
    expect(result.current.favorites).toEqual(['dark-green']);
    act(() => { result.current.switchTheme('cyberpunk'); });
    expect(result.current.currentTheme.id).toBe('cyberpunk');
    act(() => { result.current.updateEffectSettings({ particleDensity: 10 }); });
    expect(result.current.effectSettings.particleDensity).toBe(10);
    act(() => { result.current.disableAllEffects(); });
    act(() => { result.current.createSchedule({ name: 'x', themeId: 'tech-blue', startTime: '00:00', endTime: '01:00', enabled: true, type: 'custom' }); });
    expect(result.current.schedules).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(1_000); });
    act(() => { result.current.switchTheme('tech-blue'); });
    expect(result.current.usageStats.length).toBeGreaterThan(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('corrupt storage falls back to the defaults instead of crashing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem('dashboard-theme-favorites', '{not json');
    localStorage.setItem('dashboard-custom-themes', '{not json');
    localStorage.setItem('dashboard-theme-schedules', '{not json');
    localStorage.setItem('dashboard-theme-effects', '{not json');
    localStorage.setItem('dashboard-theme-usage-stats', '{not json');

    const { result } = renderHook(() => useTheme(), { wrapper });

    expect(result.current.favorites).toEqual([]);
    expect(result.current.customThemes).toEqual([]);
    expect(result.current.schedules).toEqual([]);
    expect(result.current.usageStats).toEqual([]);
    expect(result.current.effectSettings.particleEnabled).toBe(false);
    expect(result.current.effectSettings.particleDensity).toBe(30);
    warn.mockRestore();
  });

  describe('switching and filtering', () => {
    test('switching records usage of the previous theme and persists the new one', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => { vi.advanceTimersByTime(10_000); });
      act(() => { result.current.switchTheme('dark-green'); });

      expect(result.current.currentTheme.id).toBe('dark-green');
      expect(localStorage.getItem('dashboard-theme')).toBe('dark-green');
      expect(result.current.usageStats).toEqual([
        expect.objectContaining({ themeId: 'tech-blue', totalDuration: 10_000, usageCount: 1 }),
      ]);
      expect(document.documentElement.style.getPropertyValue('--theme-primary')).toBe('#52c41a');
    });

    test('an unknown theme id changes nothing', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });
      act(() => { result.current.switchTheme('does-not-exist'); });
      expect(result.current.currentTheme.id).toBe('tech-blue');
      expect(localStorage.getItem('dashboard-theme')).toBeNull();
    });

    test('category and search filters narrow the list and keep order', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });
      const all = result.current.getFilteredThemes();

      act(() => { result.current.setSelectedCategory('tech'); });
      const tech = result.current.getFilteredThemes();
      expect(tech.length).toBeGreaterThan(0);
      expect(tech.every((theme) => theme.category === 'tech')).toBe(true);

      act(() => { result.current.setSearchQuery('  暗夜绿  '); });
      expect(result.current.getFilteredThemes().map((theme) => theme.id)).toEqual(['dark-green']);

      act(() => { result.current.setSearchQuery('zzz-no-match'); });
      expect(result.current.getFilteredThemes()).toEqual([]);

      act(() => {
        result.current.setSelectedCategory('all');
        result.current.setSearchQuery('');
      });
      expect(result.current.getFilteredThemes().map((theme) => theme.id)).toEqual(all.map((theme) => theme.id));
    });
  });

  describe('preview', () => {
    test('preview applies without persisting and confirm commits it', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => { result.current.startPreview('dark-green'); });
      expect(result.current.isPreviewMode).toBe(true);
      expect(result.current.previewTheme?.id).toBe('dark-green');
      expect(result.current.currentTheme.id).toBe('tech-blue');
      expect(document.documentElement.style.getPropertyValue('--theme-primary')).toBe('#52c41a');
      expect(localStorage.getItem('dashboard-theme')).toBeNull();

      act(() => { result.current.confirmPreview(); });
      expect(result.current.isPreviewMode).toBe(false);
      expect(result.current.currentTheme.id).toBe('dark-green');
      expect(localStorage.getItem('dashboard-theme')).toBe('dark-green');
    });

    test('cancel restores the theme that was active when preview started', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => { result.current.startPreview('dark-green'); });
      act(() => { result.current.startPreview('cyberpunk'); });
      act(() => { result.current.cancelPreview(); });

      expect(result.current.isPreviewMode).toBe(false);
      expect(result.current.previewTheme).toBeNull();
      expect(result.current.currentTheme.id).toBe('tech-blue');
      expect(document.documentElement.style.getPropertyValue('--theme-primary')).toBe('#1890ff');
    });

    test('confirm and cancel do nothing without an active preview, and an unknown id never starts one', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => { result.current.confirmPreview(); });
      act(() => { result.current.cancelPreview(); });
      act(() => { result.current.startPreview('nope'); });

      expect(result.current.isPreviewMode).toBe(false);
      expect(result.current.currentTheme.id).toBe('tech-blue');
    });
  });

  describe('favorites', () => {
    test('toggle adds, a second toggle removes, and the list is persisted', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => { result.current.toggleFavorite('dark-green'); });
      expect(result.current.favorites).toEqual(['dark-green']);
      expect(JSON.parse(localStorage.getItem('dashboard-theme-favorites') ?? 'null')).toEqual(['dark-green']);

      act(() => { result.current.toggleFavorite('dark-green'); });
      expect(result.current.favorites).toEqual([]);
    });
  });

  describe('custom themes', () => {
    test('a theme is still created in memory when persisting it fails', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { result } = renderHook(() => useTheme(), { wrapper });
      const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('quota'); });

      let created: ReturnType<typeof result.current.createCustomTheme> = null;
      act(() => { created = result.current.createCustomTheme(minimalTheme); });

      expect(created).not.toBeNull();
      expect(result.current.customThemes).toHaveLength(1);
      expect(warn).toHaveBeenCalledWith('Failed to save custom themes to localStorage:', expect.any(Error));
      setItem.mockRestore();
      warn.mockRestore();
    });

    test('rejects a theme missing a required field', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { result } = renderHook(() => useTheme(), { wrapper });

      let created: unknown;
      act(() => { created = result.current.createCustomTheme({ displayName: '只有名字' }); });

      expect(created).toBeNull();
      expect(result.current.customThemes).toEqual([]);
      warn.mockRestore();
    });

    test('creates, updates, clones and deletes, falling back to the default when the active theme is deleted', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      let created: ReturnType<typeof result.current.createCustomTheme> = null;
      act(() => { created = result.current.createCustomTheme(minimalTheme); });
      expect(created).not.toBeNull();
      const createdId = created!.id;
      expect(created!.isCustom).toBe(true);
      expect(created!.name).toMatch(/^custom-\d+$/);
      expect(result.current.customThemes.map((theme) => theme.id)).toEqual([createdId]);
      expect(JSON.parse(localStorage.getItem('dashboard-custom-themes') ?? '[]')).toHaveLength(1);

      let updated = false;
      act(() => { updated = result.current.updateCustomTheme(createdId, { displayName: '改名后' }); });
      expect(updated).toBe(true);
      expect(result.current.customThemes[0].displayName).toBe('改名后');

      let clone: ReturnType<typeof result.current.cloneTheme> = null;
      act(() => { clone = result.current.cloneTheme(createdId); });
      expect(clone!.displayName).toBe('改名后 (副本)');
      expect(clone!.description).toBe('基于 改名后 创建');
      expect(clone!.basedOn).toBe(createdId);
      expect(result.current.customThemes).toHaveLength(2);

      act(() => { result.current.switchTheme(createdId); });
      expect(result.current.currentTheme.id).toBe(createdId);

      let deleted = false;
      act(() => { deleted = result.current.deleteCustomTheme(createdId); });
      expect(deleted).toBe(true);
      expect(result.current.customThemes.map((theme) => theme.id)).toEqual([clone!.id]);
      expect(result.current.currentTheme.id).toBe('tech-blue');

      // 删掉的不是当前主题时，当前主题保持不变。
      act(() => { result.current.deleteCustomTheme(clone!.id); });
      expect(result.current.currentTheme.id).toBe('tech-blue');
      expect(result.current.customThemes).toEqual([]);
    });

    test('update and delete report false for an unknown id, and cloning a missing theme returns null', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { result } = renderHook(() => useTheme(), { wrapper });

      expect(result.current.updateCustomTheme('missing', { displayName: 'x' })).toBe(false);
      expect(result.current.deleteCustomTheme('missing')).toBe(false);
      expect(result.current.cloneTheme('missing')).toBeNull();
      warn.mockRestore();
    });

    test('an english clone uses the english suffix and a default name when none is given', () => {
      i18n.changeLanguage('en-US');
      const { result } = renderHook(() => useTheme(), { wrapper });

      let named: ReturnType<typeof result.current.cloneTheme> = null;
      act(() => { named = result.current.cloneTheme('tech-blue', 'My Copy'); });
      expect(named!.displayName).toBe('My Copy');

      let unnamed: ReturnType<typeof result.current.cloneTheme> = null;
      act(() => { unnamed = result.current.cloneTheme('tech-blue'); });
      expect(unnamed!.displayName).toBe('科技蓝 (Copy)');
      expect(unnamed!.description).toBe('Based on 科技蓝');
    });
  });

  describe('import and export', () => {
    test('export omits the runtime id and import round-trips into a custom theme', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      const json = result.current.exportTheme('tech-blue');
      const parsed = JSON.parse(json!);
      expect(parsed.version).toBe('1.0');
      expect(parsed.theme.id).toBeUndefined();
      expect(parsed.theme.displayName).toBe('科技蓝');

      let imported: ReturnType<typeof result.current.importTheme> = { success: false };
      act(() => { imported = result.current.importTheme(json!); });
      expect(imported.success).toBe(true);
      expect(imported.theme!.displayName).toBe('科技蓝 (导入)');
      expect(imported.theme!.isCustom).toBe(true);
      expect(result.current.customThemes).toHaveLength(1);
    });

    test('export of an unknown theme is null', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { result } = renderHook(() => useTheme(), { wrapper });
      expect(result.current.exportTheme('missing')).toBeNull();
      warn.mockRestore();
    });

    test.each([
      ['{', '无效的 JSON 格式'],
      [JSON.stringify({ version: '1.0' }), '无效的主题文件格式'],
      [JSON.stringify({ version: '1.0', theme: { displayName: 'x' } }), '主题配置不完整'],
    ])('rejects %j with %s', (json, message) => {
      const { result } = renderHook(() => useTheme(), { wrapper });
      expect(result.current.importTheme(json)).toEqual({ success: false, error: message });
    });

    test('an english import marks the theme as imported', () => {
      i18n.changeLanguage('en-US');
      const { result } = renderHook(() => useTheme(), { wrapper });
      const json = JSON.stringify({
        version: '1.0',
        theme: { displayName: 'Ocean', category: 'nature', colors: minimalTheme.colors, styles: minimalTheme.styles },
      });

      let imported: ReturnType<typeof result.current.importTheme> = { success: false };
      act(() => { imported = result.current.importTheme(json); });
      expect(imported.theme!.displayName).toBe('Ocean (Imported)');
    });

    test('english error messages follow the language', () => {
      i18n.changeLanguage('en-US');
      const { result } = renderHook(() => useTheme(), { wrapper });
      expect(result.current.importTheme('{').error).toBe('Invalid JSON format');
      expect(result.current.importTheme(JSON.stringify({ version: '1.0' })).error).toBe('Invalid theme file format');
      expect(result.current.importTheme(JSON.stringify({ version: '1.0', theme: { displayName: 'x' } })).error)
        .toBe('Incomplete theme configuration');
    });

    test('an import without a name or description fills both in', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });
      const json = JSON.stringify({
        version: '1.0',
        theme: { displayName: '无名', category: 'vibrant', colors: minimalTheme.colors, styles: minimalTheme.styles },
      });

      let imported: ReturnType<typeof result.current.importTheme> = { success: false };
      act(() => { imported = result.current.importTheme(json); });
      expect(imported.success).toBe(true);
      expect(imported.theme!.name).toMatch(/^imported-\d+$/);
      expect(imported.theme!.description).toBe('');
      expect(imported.theme!.displayName).toBe('无名 (导入)');
    });
  });

  describe('schedules', () => {
    const draft = (overrides: Partial<ThemeSchedule> = {}): Omit<ThemeSchedule, 'id' | 'createdAt'> => ({
      name: '午间',
      themeId: 'dark-green',
      startTime: '09:00',
      endTime: '17:00',
      enabled: true,
      type: 'custom',
      ...overrides,
    });

    test('create persists, update changes and delete removes', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      let created: ThemeSchedule | undefined;
      act(() => { created = result.current.createSchedule(draft()); });
      expect(created!.id).toMatch(/^schedule-/);
      expect(result.current.schedules).toHaveLength(1);
      expect(JSON.parse(localStorage.getItem('dashboard-theme-schedules') ?? '[]')).toHaveLength(1);

      act(() => { expect(result.current.updateSchedule(created!.id, { enabled: false })).toBe(true); });
      expect(result.current.schedules[0].enabled).toBe(false);

      act(() => { expect(result.current.deleteSchedule(created!.id)).toBe(true); });
      expect(result.current.schedules).toEqual([]);
    });

    test('update and delete report false for an unknown id', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { result } = renderHook(() => useTheme(), { wrapper });
      expect(result.current.updateSchedule('missing', { enabled: false })).toBe(false);
      expect(result.current.deleteSchedule('missing')).toBe(false);
      warn.mockRestore();
    });

    test('the active schedule is the newest one whose window contains the current minute', () => {
      vi.setSystemTime(new Date('2026-10-12T12:30:00'));
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => {
        result.current.createSchedule(draft({ name: '上午', startTime: '08:00', endTime: '12:00' }));
        result.current.createSchedule(draft({ name: '禁用', enabled: false }));
        result.current.createSchedule(draft({ name: '午间旧' }));
      });
      vi.setSystemTime(new Date('2026-10-12T12:31:00'));
      act(() => { result.current.createSchedule(draft({ name: '午间新' })); });

      expect(result.current.getActiveSchedule()?.name).toBe('午间新');
    });

    test('a window crossing midnight matches late evening and early morning but not midday', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });
      act(() => { result.current.createSchedule(draft({ startTime: '22:00', endTime: '06:00' })); });

      vi.setSystemTime(new Date('2026-10-12T23:15:00'));
      expect(result.current.getActiveSchedule()).not.toBeNull();

      vi.setSystemTime(new Date('2026-10-12T05:59:00'));
      expect(result.current.getActiveSchedule()).not.toBeNull();

      vi.setSystemTime(new Date('2026-10-12T06:00:00'));
      expect(result.current.getActiveSchedule()).toBeNull();

      vi.setSystemTime(new Date('2026-10-12T12:00:00'));
      expect(result.current.getActiveSchedule()).toBeNull();
    });

    test('no enabled schedule means nothing is active', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });
      expect(result.current.getActiveSchedule()).toBeNull();

      act(() => { result.current.createSchedule(draft({ enabled: false })); });
      expect(result.current.getActiveSchedule()).toBeNull();
    });

    test('the minute check applies the scheduled theme once the new schedule is committed', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => { result.current.createSchedule(draft()); });
      act(() => { vi.advanceTimersByTime(60_000); });
      expect(result.current.currentTheme.id).toBe('dark-green');
    });
  });

  describe('effects', () => {
    test('updates merge into the defaults and persist', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => { result.current.updateEffectSettings({ particleDensity: 80 }); });
      expect(result.current.effectSettings.particleDensity).toBe(80);
      expect(result.current.effectSettings.particleEnabled).toBe(false);
      expect(JSON.parse(localStorage.getItem('dashboard-theme-effects') ?? '{}').particleDensity).toBe(80);
    });

    test('disabling keeps the default tuning but turns both effects off', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => { result.current.updateEffectSettings({ particleDensity: 80 }); });
      act(() => { result.current.disableAllEffects(); });

      expect(result.current.effectSettings.particleEnabled).toBe(false);
      expect(result.current.effectSettings.gradientAnimation).toBe(false);
      expect(result.current.effectSettings.particleDensity).not.toBe(80);
    });
  });

  describe('usage stats', () => {
    test('most used ranks by duration and recently used ranks by lastUsed, both honoring the limit', () => {
      localStorage.setItem(
        'dashboard-theme-usage-stats',
        JSON.stringify([
          { themeId: 'a', totalDuration: 100, lastUsed: '2026-10-10T00:00:00.000Z', usageCount: 1 },
          { themeId: 'b', totalDuration: 300, lastUsed: '2026-10-12T00:00:00.000Z', usageCount: 1 },
          { themeId: 'c', totalDuration: 200, lastUsed: '2026-10-11T00:00:00.000Z', usageCount: 1 },
        ]),
      );
      const { result } = renderHook(() => useTheme(), { wrapper });

      expect(result.current.getMostUsedThemes(2).map((stat) => stat.themeId)).toEqual(['b', 'c']);
      expect(result.current.getRecentlyUsedThemes(2).map((stat) => stat.themeId)).toEqual(['b', 'c']);
      expect(result.current.getMostUsedThemes()).toHaveLength(3);
    });

    test('switching back to a theme accumulates duration and increments the count', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });

      act(() => { vi.advanceTimersByTime(4_000); });
      act(() => { result.current.switchTheme('dark-green'); });
      act(() => { vi.advanceTimersByTime(6_000); });
      act(() => { result.current.switchTheme('tech-blue'); });
      act(() => { vi.advanceTimersByTime(1_000); });
      act(() => { result.current.switchTheme('dark-green'); });

      const blue = result.current.usageStats.find((stat) => stat.themeId === 'tech-blue');
      expect(blue).toMatchObject({ totalDuration: 5_000, usageCount: 2 });
      expect(JSON.parse(localStorage.getItem('dashboard-theme-usage-stats') ?? '[]')).toHaveLength(2);
    });
  });

  describe('recommendations', () => {
    test('without favorites or history nothing is recommended beyond the tone match, capped by the limit', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });
      const recommended = result.current.getRecommendedThemes(2);

      expect(recommended).toHaveLength(2);
      expect(recommended.every((item) => item.theme.id !== 'tech-blue')).toBe(true);
      expect(recommended[0].reason).toBe('冷色调主题，与当前风格相近');
    });

    test('a favorite outranks the tone match and is never recommended itself', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });
      act(() => { result.current.toggleFavorite('dark-green'); });

      const recommended = result.current.getRecommendedThemes(10);
      expect(recommended.map((item) => item.theme.id)).not.toContain('dark-green');
      expect(recommended[0].reason).toContain('与您收藏的');
    });

    test('frequent use of a category recommends its other themes, behind favorites and tone', () => {
      localStorage.setItem(
        'dashboard-theme-usage-stats',
        JSON.stringify([{ themeId: 'tech-blue', totalDuration: 9_000, lastUsed: '2026-10-11T00:00:00.000Z', usageCount: 4 }]),
      );
      const { result } = renderHook(() => useTheme(), { wrapper });

      const recommended = result.current.getRecommendedThemes(20);
      const byCategory = recommended.filter((item) => item.reason.includes('您常用的'));
      expect(byCategory.length).toBeGreaterThan(0);
      expect(byCategory.every((item) => item.theme.category === 'tech')).toBe(true);
      expect(byCategory.map((item) => item.theme.id)).not.toContain('tech-blue');
    });

    test('a warm current theme recommends other warm themes', () => {
      const { result } = renderHook(() => useTheme(), { wrapper });
      act(() => { result.current.switchTheme('quantum-orange'); });

      const warm = result.current.getRecommendedThemes(20).filter((item) => item.reason === '暖色调主题，与当前风格相近');
      expect(warm.length).toBeGreaterThan(0);
      expect(warm.every((item) => item.theme.id !== 'quantum-orange')).toBe(true);
    });

    test('a saved theme id that no longer exists falls back to the first built-in theme', () => {
      localStorage.setItem('dashboard-theme', 'deleted-theme');
      const { result } = renderHook(() => useTheme(), { wrapper });
      expect(result.current.currentTheme.id).toBe('tech-blue');
    });
  });
});
