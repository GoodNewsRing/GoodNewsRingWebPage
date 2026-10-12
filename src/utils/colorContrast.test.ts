import { describe, expect, test, vi } from 'vitest';
import {
  calculateColorDifference,
  calculateContrastRatio,
  calculateThemeSimilarity,
  findSimilarThemes,
  getHue,
  getLightness,
  getLuminance,
  getSaturation,
  hasDistinctStatusColors,
  hexToRgb,
  isCoolColor,
  isWarmColor,
  meetsWcagAA,
  meetsWcagAAA,
  validateThemeContrast,
} from './colorContrast';

describe('hexToRgb', () => {
  test('parses 6-digit and 3-digit hex, with or without a hash', () => {
    expect(hexToRgb('#ff8800')).toEqual({ r: 255, g: 136, b: 0 });
    expect(hexToRgb('abc')).toEqual({ r: 170, g: 187, b: 204 });
    expect(hexToRgb('#ABC')).toEqual({ r: 170, g: 187, b: 204 });
  });

  test('rejects lengths and characters that are not hex colors', () => {
    expect(hexToRgb('#ffff')).toBeNull();
    expect(hexToRgb('#gg0000')).toBeNull();
    expect(hexToRgb('')).toBeNull();
    expect(hexToRgb('#11223344')).toBeNull();
  });
});

describe('getLuminance', () => {
  test('black is 0 and white is 1', () => {
    expect(getLuminance(0, 0, 0)).toBe(0);
    expect(getLuminance(255, 255, 255)).toBeCloseTo(1, 5);
  });

  test('uses the WCAG linearization threshold rather than a flat scale', () => {
    // 10/255 = 0.0392 sits just under the 0.03928 sRGB breakpoint.
    const below = getLuminance(10, 0, 0);
    expect(below).toBeCloseTo(0.2126 * (10 / 255) / 12.92, 6);
    expect(getLuminance(11, 0, 0)).toBeGreaterThan(below);
  });
});

describe('calculateContrastRatio', () => {
  test('black on white is 21:1 and a color against itself is 1:1', () => {
    expect(calculateContrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(calculateContrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(calculateContrastRatio('#336699', '#336699')).toBeCloseTo(1, 5);
  });

  test('returns 0 and warns when either color is unparsable', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(calculateContrastRatio('nope', '#ffffff')).toBe(0);
    expect(calculateContrastRatio('#ffffff', '#12')).toBe(0);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe('WCAG thresholds', () => {
  test('AA requires 4.5 for body text and 3 for large text, inclusive', () => {
    expect(meetsWcagAA(4.5)).toBe(true);
    expect(meetsWcagAA(4.49)).toBe(false);
    expect(meetsWcagAA(3, true)).toBe(true);
    expect(meetsWcagAA(2.99, true)).toBe(false);
  });

  test('AAA requires 7 for body text and 4.5 for large text', () => {
    expect(meetsWcagAAA(7)).toBe(true);
    expect(meetsWcagAAA(6.99)).toBe(false);
    expect(meetsWcagAAA(4.5, true)).toBe(true);
    expect(meetsWcagAAA(4.49, true)).toBe(false);
  });
});

describe('color difference and status colors', () => {
  test('identical colors have zero delta E and an unparsable color yields zero', () => {
    expect(calculateColorDifference('#112233', '#112233')).toBeCloseTo(0, 5);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // "bad" 是合法的三位缩写（#bbaadd），不能拿来代表非法颜色。
    expect(hexToRgb('bad')).toEqual({ r: 0xbb, g: 0xaa, b: 0xdd });
    expect(calculateColorDifference('not-a-color', '#ffffff')).toBe(0);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  test('red and green clear the distinct-status bar, two close reds do not', () => {
    expect(hasDistinctStatusColors('#ff0000', '#00ff00')).toBe(true);
    expect(calculateColorDifference('#ff0000', '#00ff00')).toBeGreaterThanOrEqual(30);
    expect(hasDistinctStatusColors('#ff0000', '#fe0000')).toBe(false);
  });
});

describe('HSL helpers', () => {
  test('pure primaries land on their hue', () => {
    expect(getHue('#ff0000')).toBeCloseTo(0, 5);
    expect(getHue('#00ff00')).toBeCloseTo(120, 5);
    expect(getHue('#0000ff')).toBeCloseTo(240, 5);
  });

  test('grey has no hue and no saturation, black and white are the lightness extremes', () => {
    expect(getHue('#808080')).toBe(0);
    expect(getHue('nope')).toBe(0);
    expect(getSaturation('#808080')).toBe(0);
    expect(getSaturation('#ff0000')).toBeCloseTo(100, 5);
    // 任一通道为 0 或 255 时饱和度恒为 100，#aabbcc 亮度约 73% 且没有这种通道，
    // 才会走进亮度高于 50% 的那条公式。
    expect(getSaturation('#aabbcc')).toBeCloseTo(25, 5);
    expect(getSaturation('nope')).toBe(0);
    expect(getLightness('#000000')).toBe(0);
    expect(getLightness('#ffffff')).toBeCloseTo(100, 5);
    expect(getLightness('#ff0000')).toBeCloseTo(50, 5);
    expect(getLightness('nope')).toBe(0);
  });

  test('warm and cool follow the documented hue ranges and are not complements', () => {
    expect(isWarmColor('#ff0000')).toBe(true); // 0
    expect(isWarmColor('#ffff00')).toBe(true); // 60, inclusive
    expect(isWarmColor('#ff00ff')).toBe(true); // 300
    expect(isCoolColor('#00ff00')).toBe(true); // 120, inclusive
    expect(isCoolColor('#0000ff')).toBe(true);
    expect(isCoolColor('#ff0000')).toBe(false);
    // #7fff00 的色相约 60.5°，落在暖色（≤60）和冷色（120–270）之间。
    expect(isWarmColor('#7fff00')).toBe(false);
    expect(isCoolColor('#7fff00')).toBe(false);
    // 无彩色的色相恒为 0，但不能因此算成暖色。
    expect(isWarmColor('#808080')).toBe(false);
    expect(isCoolColor('#808080')).toBe(false);
    expect(isWarmColor('#ffffff')).toBe(false);
    expect(isCoolColor('nope')).toBe(false);
  });
});

describe('theme similarity', () => {
  const red = { primary: '#ff0000', secondary: '#cc0000', accent: '#990000' };
  const alsoRed = { primary: '#ff0000', secondary: '#cc0000', accent: '#990000' };
  const blue = { primary: '#0000ff', secondary: '#0000cc', accent: '#000099' };

  test('an identical palette scores 100 and a distant one scores less', () => {
    expect(calculateThemeSimilarity(red, alsoRed)).toBeCloseTo(100, 5);
    expect(calculateThemeSimilarity(red, blue)).toBeLessThan(80);
  });

  test('findSimilarThemes excludes the target, ranks by similarity and honors the limit', () => {
    const themes = [
      { id: 'target', colors: red },
      { id: 'twin', colors: alsoRed },
      { id: 'far', colors: blue },
      { id: 'mid', colors: { primary: '#ff3300', secondary: '#cc2200', accent: '#991100' } },
    ];

    const found = findSimilarThemes(themes[0], themes, 2);
    expect(found.map((item) => item.theme.id)).toEqual(['twin', 'mid']);
    expect(found[0].similarity).toBeGreaterThan(found[1].similarity);
    expect(found).toHaveLength(2);
  });

  test('the default limit is five', () => {
    const target = { id: 't', colors: red };
    const others = Array.from({ length: 7 }, (_, i) => ({
      id: `t${i}`,
      colors: { primary: '#0000ff', secondary: '#0000cc', accent: `#0000${i}${i}` },
    }));
    expect(findSimilarThemes(target, [target, ...others])).toHaveLength(5);
  });
});

describe('validateThemeContrast', () => {
  const theme = (colors: { textPrimary: string; textSecondary: string; textAccent: string }) => ({
    id: 'demo',
    displayName: '演示',
    colors: {
      ...colors,
      metricCard: { background: '#111111' },
      status: { increase: '#00ff00', decrease: '#ff0000' },
    },
  });

  test('light text on the assumed dark background passes with no issues', () => {
    const result = validateThemeContrast(
      theme({ textPrimary: '#ffffff', textSecondary: '#dddddd', textAccent: '#66ccff' }),
    );
    expect(result.themeId).toBe('demo');
    expect(result.themeName).toBe('演示');
    expect(result.meetsWcagAA).toBe(true);
    expect(result.hasDistinctStatus).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.textPrimaryContrast).toBeGreaterThanOrEqual(4.5);
  });

  test('the hard-coded secondary fallback is used instead of an rgba value', () => {
    const withRgba = validateThemeContrast(
      theme({
        textPrimary: '#ffffff',
        textSecondary: 'rgba(255, 255, 255, 0.88)',
        textAccent: '#ffffff',
      }),
    );
    const withFallback = validateThemeContrast(
      theme({ textPrimary: '#ffffff', textSecondary: '#e0e0e0', textAccent: '#ffffff' }),
    );
    expect(withRgba.textSecondaryContrast).toBeCloseTo(withFallback.textSecondaryContrast, 5);
  });

  test('dark text and near-identical status colors each produce a specific issue', () => {
    const failing = {
      id: 'bad',
      displayName: '不合格',
      colors: {
        textPrimary: '#222222',
        textSecondary: '#333333',
        textAccent: '#444444',
        metricCard: { background: '#111111' },
        status: { increase: '#ff0000', decrease: '#fe0000' },
      },
    };
    const result = validateThemeContrast(failing);
    expect(result.meetsWcagAA).toBe(false);
    expect(result.hasDistinctStatus).toBe(false);
    expect(result.issues).toHaveLength(4);
    expect(result.issues[0]).toContain('主要文字对比度不足');
    expect(result.issues[1]).toContain('次要文字对比度不足');
    expect(result.issues[2]).toContain('强调文字对比度不足');
    expect(result.issues[3]).toContain('状态颜色差异不足');
  });
});
