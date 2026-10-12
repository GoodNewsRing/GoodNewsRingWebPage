import { describe, expect, test } from 'vitest';
import type { ThemeConfig, ThemeEffects } from '../contexts/ThemeContext';
import {
  getValidationErrorMessage,
  validateCategory,
  validateColor,
  validateDescription,
  validateDisplayName,
  validateEffects,
  validateThemeColors,
  validateThemeConfig,
  validateThemeName,
  validateThemeStyles,
} from './themeValidation';

const validEffects = (): ThemeEffects => ({
  particleEnabled: true,
  particleDensity: 30,
  particleSpeed: 50,
  particleType: 'dots',
  gradientAnimation: false,
  animationSpeed: 50,
});

const validColors = (): ThemeConfig['colors'] => ({
  primary: '#112233',
  secondary: '#abc',
  accent: 'rgba(1, 2, 3, 0.5)',
  backgroundGradient: 'linear-gradient(#000, #111)',
  cardGradient: 'linear-gradient(90deg, #000, #fff)',
  textPrimary: '#ffffff',
  textSecondary: '#eeeeee',
  textAccent: '#66ccff',
  borderPrimary: '#444444',
  bgSecondary: '#222222',
  metricCard: {
    background: 'linear-gradient(#111, #222)',
    border: '#333333',
    shadow: 'ignored',
  },
  chart: {
    primary: '#111111',
    secondary: '#222222',
    success: '#00aa00',
    warning: '#aaaa00',
    error: '#aa0000',
    info: '#0000aa',
  },
  status: {
    connected: '#00ff00',
    disconnected: '#ff0000',
    increase: '#00ff00',
    decrease: '#ff0000',
  },
  button: {
    primary: '#0066ff',
    primaryHover: '#0055ee',
    secondary: '#666666',
    secondaryHover: '#555555',
  },
});

const validStyles = (): ThemeConfig['styles'] => ({
  borderRadius: '8px',
  cardShadow: '0 1px 2px #000',
  cardShadowHover: '0 2px 4px #000',
  backdropFilter: 'blur(4px)',
  cardOpacity: 0.8,
});

const validTheme = (): Partial<ThemeConfig> => ({
  id: 'theme-1',
  name: 'ocean-deep',
  displayName: '海洋深蓝',
  description: '深邃',
  category: 'nature',
  colors: validColors(),
  styles: validStyles(),
});

describe('validateColor', () => {
  test.each(['#abc', '#AABBCC', 'rgb(0, 0, 0)', 'rgba(255, 255, 255, 0.5)', 'rgba(1,2,3,1)'])(
    'accepts %s',
    (color) => {
      expect(validateColor(color)).toBe(true);
    },
  );

  test.each(['linear-gradient(#000, #fff)', 'linear-gradient(90deg, red, blue)'])(
    'accepts the gradient %s',
    (color) => {
      expect(validateColor(color)).toBe(true);
    },
  );

  test.each(['', '#abcd', '#gg0000', 'rgb(0, 0)', 'linear-gradient', 'red'])(
    'rejects %s',
    (color) => {
      expect(validateColor(color)).toBe(false);
    },
  );

  test('rejects non-strings', () => {
    expect(validateColor(undefined as unknown as string)).toBe(false);
    expect(validateColor(12 as unknown as string)).toBe(false);
  });
});

describe('scalar validators', () => {
  test('theme names are lowercase slugs of 1 to 50 characters', () => {
    expect(validateThemeName('a')).toBe(true);
    expect(validateThemeName('ocean-deep-01')).toBe(true);
    expect(validateThemeName('a'.repeat(50))).toBe(true);
    expect(validateThemeName('a'.repeat(51))).toBe(false);
    expect(validateThemeName('Ocean')).toBe(false);
    expect(validateThemeName('has space')).toBe(false);
    expect(validateThemeName('')).toBe(false);
    expect(validateThemeName(undefined as unknown as string)).toBe(false);
  });

  test('display names allow anything within 1 to 100 characters', () => {
    expect(validateDisplayName('科技蓝')).toBe(true);
    expect(validateDisplayName('a'.repeat(100))).toBe(true);
    expect(validateDisplayName('a'.repeat(101))).toBe(false);
    expect(validateDisplayName('')).toBe(false);
    expect(validateDisplayName(undefined as unknown as string)).toBe(false);
  });

  test('description is optional but capped at 500 characters', () => {
    expect(validateDescription(undefined)).toBe(true);
    expect(validateDescription('')).toBe(true);
    expect(validateDescription('a'.repeat(500))).toBe(true);
    expect(validateDescription('a'.repeat(501))).toBe(false);
    expect(validateDescription(5 as unknown as string)).toBe(false);
  });

  test('only the four known categories pass', () => {
    expect(validateCategory('tech')).toBe(true);
    expect(validateCategory('nature')).toBe(true);
    expect(validateCategory('minimal')).toBe(true);
    expect(validateCategory('vibrant')).toBe(true);
    expect(validateCategory('Tech')).toBe(false);
    expect(validateCategory('')).toBe(false);
  });
});

describe('validateEffects', () => {
  test('undefined effects are valid and a non-object is a single error', () => {
    expect(validateEffects(undefined)).toEqual({ valid: true, errors: [] });
    expect(validateEffects('nope' as unknown as ThemeEffects).errors).toEqual([
      { field: 'effects', message: '特效配置必须是对象' },
    ]);
  });

  test('a complete config passes', () => {
    expect(validateEffects(validEffects()).valid).toBe(true);
  });

  test('each out-of-range field is reported independently', () => {
    const result = validateEffects({
      particleEnabled: 'yes',
      particleDensity: 0,
      particleSpeed: 101,
      particleType: 'bubbles',
      gradientAnimation: 1,
      animationSpeed: Number.NaN,
    } as unknown as ThemeEffects);

    expect(result.valid).toBe(false);
    expect(result.errors.map((error) => error.field)).toEqual([
      'effects.particleEnabled',
      'effects.particleDensity',
      'effects.particleSpeed',
      'effects.particleType',
      'effects.gradientAnimation',
      'effects.animationSpeed',
    ]);
  });

  test('NaN and Infinity are numbers but not a density, speed, or animation speed', () => {
    const result = validateEffects({
      ...validEffects(),
      particleDensity: Number.NaN,
      particleSpeed: Number.POSITIVE_INFINITY,
      animationSpeed: Number.NEGATIVE_INFINITY,
    });
    expect(result.errors.map((error) => error.field)).toEqual([
      'effects.particleDensity',
      'effects.particleSpeed',
      'effects.animationSpeed',
    ]);
  });

  test('density and speed accept the inclusive endpoints', () => {
    expect(validateEffects({ ...validEffects(), particleDensity: 1, particleSpeed: 100 }).valid).toBe(true);
  });
});

describe('validateThemeColors', () => {
  test('the fixture passes', () => {
    expect(validateThemeColors(validColors()).valid).toBe(true);
  });

  test('a missing object fails once', () => {
    expect(validateThemeColors(undefined as unknown as ThemeConfig['colors']).errors).toEqual([
      { field: 'colors', message: '颜色配置必须是对象' },
    ]);
  });

  test('names the exact nested field that is wrong', () => {
    const colors = validColors();
    colors.primary = 'red';
    colors.cardGradient = '#ffffff';
    colors.metricCard.border = 'nope';
    colors.backgroundGradient = '#ffffff';
    colors.metricCard.background = '#ffffff';
    colors.chart.warning = '';
    colors.status.increase = 'up';
    colors.button.primaryHover = '#12345';

    const fields = validateThemeColors(colors).errors.map((error) => error.field);
    expect(fields).toEqual([
      'colors.primary',
      'colors.backgroundGradient',
      'colors.cardGradient',
      'colors.metricCard.background',
      'colors.metricCard.border',
      'colors.chart.warning',
      'colors.status.increase',
      'colors.button.primaryHover',
    ]);
  });

  test('missing nested groups are reported instead of throwing', () => {
    const colors = validColors();
    delete (colors as Partial<ThemeConfig['colors']>).metricCard;
    delete (colors as Partial<ThemeConfig['colors']>).chart;
    delete (colors as Partial<ThemeConfig['colors']>).status;
    delete (colors as Partial<ThemeConfig['colors']>).button;

    const fields = validateThemeColors(colors).errors.map((error) => error.field);
    expect(fields).toEqual([
      'colors.metricCard',
      'colors.chart',
      'colors.status',
      'colors.button',
    ]);
  });
});

describe('validateThemeStyles', () => {
  test('the fixture passes and the opacity endpoints are inclusive', () => {
    expect(validateThemeStyles(validStyles()).valid).toBe(true);
    expect(validateThemeStyles({ ...validStyles(), cardOpacity: 0 }).valid).toBe(true);
    expect(validateThemeStyles({ ...validStyles(), cardOpacity: 1 }).valid).toBe(true);
    expect(validateThemeStyles({ ...validStyles(), cardOpacity: Number.NaN }).valid).toBe(false);
  });

  test('rejects a missing object, blank css values and an opacity outside 0..1', () => {
    expect(validateThemeStyles(undefined as unknown as ThemeConfig['styles']).errors[0].field).toBe('styles');

    const styles = validStyles();
    styles.borderRadius = '';
    styles.cardShadow = '';
    styles.cardShadowHover = '';
    styles.backdropFilter = '';
    styles.cardOpacity = 1.01;
    const fields = validateThemeStyles(styles).errors.map((error) => error.field);
    expect(fields).toEqual([
      'styles.borderRadius',
      'styles.cardShadow',
      'styles.cardShadowHover',
      'styles.backdropFilter',
      'styles.cardOpacity',
    ]);
  });
});

describe('validateThemeConfig', () => {
  test('a complete theme is valid and effects are optional', () => {
    expect(validateThemeConfig(validTheme())).toEqual({ valid: true, errors: [] });
    expect(validateThemeConfig({ ...validTheme(), effects: validEffects() }).valid).toBe(true);
  });

  test('reports every missing required section together', () => {
    const fields = validateThemeConfig({}).errors.map((error) => error.field);
    expect(fields).toEqual(['id', 'name', 'displayName', 'category', 'colors', 'styles']);
  });

  test('a too-long description and broken effects are both surfaced', () => {
    const result = validateThemeConfig({
      ...validTheme(),
      description: 'x'.repeat(501),
      effects: { ...validEffects(), particleType: 'bubbles' } as unknown as ThemeEffects,
    });
    expect(result.valid).toBe(false);
    expect(result.errors.map((error) => error.field)).toEqual(['description', 'effects.particleType']);
  });
});

describe('getValidationErrorMessage', () => {
  test('is empty when valid and joins field messages otherwise', () => {
    expect(getValidationErrorMessage({ valid: true, errors: [] })).toBe('');
    expect(
      getValidationErrorMessage({
        valid: false,
        errors: [
          { field: 'name', message: '格式无效' },
          { field: 'colors.primary', message: '颜色格式无效' },
        ],
      }),
    ).toBe('name: 格式无效\ncolors.primary: 颜色格式无效');
  });
});
