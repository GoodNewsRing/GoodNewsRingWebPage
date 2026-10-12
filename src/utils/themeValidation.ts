/**
 * 主题验证工具函数
 * 用于验证主题配置的有效性
 */

import { ThemeConfig, ThemeCategory, ThemeEffects, ParticleType } from '../contexts/ThemeContext';

// 验证结果接口
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
}

// 有效的主题分类
const VALID_CATEGORIES: ThemeCategory[] = ['tech', 'nature', 'minimal', 'vibrant'];

// 有效的粒子类型
const VALID_PARTICLE_TYPES: ParticleType[] = ['dots', 'lines', 'stars', 'snow'];

// 1-100 的有限数字。NaN 的 typeof 是 'number'，但 NaN < 1 为 false，必须单独排除。
function isUnitRange(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 100;
}

// 颜色格式正则表达式
const HEX_COLOR_REGEX = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
const RGBA_COLOR_REGEX = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+))?\s*\)$/;
const LINEAR_GRADIENT_REGEX = /^linear-gradient\(.+\)$/;

/**
 * 验证颜色值是否有效
 */
export function validateColor(color: string): boolean {
  if (!color || typeof color !== 'string') {
    return false;
  }
  
  return (
    HEX_COLOR_REGEX.test(color) ||
    RGBA_COLOR_REGEX.test(color) ||
    LINEAR_GRADIENT_REGEX.test(color)
  );
}

/**
 * 验证主题名称是否有效
 * - 只允许小写字母、数字和连字符
 * - 长度 1-50 字符
 */
export function validateThemeName(name: string): boolean {
  if (!name || typeof name !== 'string') {
    return false;
  }
  
  const NAME_REGEX = /^[a-z0-9-]+$/;
  return NAME_REGEX.test(name) && name.length >= 1 && name.length <= 50;
}

/**
 * 验证显示名称是否有效
 * - 长度 1-100 字符
 */
export function validateDisplayName(displayName: string): boolean {
  if (!displayName || typeof displayName !== 'string') {
    return false;
  }
  
  return displayName.length >= 1 && displayName.length <= 100;
}

/**
 * 验证描述是否有效
 * - 可选，最大 500 字符
 */
export function validateDescription(description: string | undefined): boolean {
  if (description === undefined || description === '') {
    return true;
  }
  
  if (typeof description !== 'string') {
    return false;
  }
  
  return description.length <= 500;
}

/**
 * 验证主题分类是否有效
 */
export function validateCategory(category: string): boolean {
  return VALID_CATEGORIES.includes(category as ThemeCategory);
}

/**
 * 验证特效配置是否有效
 */
export function validateEffects(effects: ThemeEffects | undefined): ValidationResult {
  const errors: ValidationError[] = [];
  
  if (effects === undefined) {
    return { valid: true, errors: [] };
  }
  
  if (typeof effects !== 'object') {
    return { valid: false, errors: [{ field: 'effects', message: '特效配置必须是对象' }] };
  }
  
  // 验证粒子启用状态
  if (typeof effects.particleEnabled !== 'boolean') {
    errors.push({ field: 'effects.particleEnabled', message: '粒子启用状态必须是布尔值' });
  }
  
  // 验证粒子密度
  if (!isUnitRange(effects.particleDensity)) {
    errors.push({ field: 'effects.particleDensity', message: '粒子密度必须是 1-100 之间的数字' });
  }

  // 验证粒子速度
  if (!isUnitRange(effects.particleSpeed)) {
    errors.push({ field: 'effects.particleSpeed', message: '粒子速度必须是 1-100 之间的数字' });
  }
  
  // 验证粒子类型
  if (!VALID_PARTICLE_TYPES.includes(effects.particleType)) {
    errors.push({ field: 'effects.particleType', message: '无效的粒子类型' });
  }
  
  // 验证渐变动画启用状态
  if (typeof effects.gradientAnimation !== 'boolean') {
    errors.push({ field: 'effects.gradientAnimation', message: '渐变动画启用状态必须是布尔值' });
  }
  
  // 验证动画速度
  if (!isUnitRange(effects.animationSpeed)) {
    errors.push({ field: 'effects.animationSpeed', message: '动画速度必须是 1-100 之间的数字' });
  }
  
  return { valid: errors.length === 0, errors };
}

/**
 * 验证主题颜色配置
 */
export function validateThemeColors(colors: ThemeConfig['colors']): ValidationResult {
  const errors: ValidationError[] = [];
  
  if (!colors || typeof colors !== 'object') {
    return { valid: false, errors: [{ field: 'colors', message: '颜色配置必须是对象' }] };
  }
  
  // 验证基础颜色
  const basicColors = ['primary', 'secondary', 'accent', 'textPrimary', 'textSecondary', 'textAccent', 'borderPrimary', 'bgSecondary'];
  for (const colorKey of basicColors) {
    const color = (colors as Record<string, unknown>)[colorKey];
    if (!validateColor(color as string)) {
      errors.push({ field: `colors.${colorKey}`, message: `${colorKey} 颜色格式无效` });
    }
  }
  
  // 验证渐变颜色
  const gradientColors = ['backgroundGradient', 'cardGradient'];
  for (const colorKey of gradientColors) {
    const color = (colors as Record<string, unknown>)[colorKey];
    if (typeof color !== 'string' || !LINEAR_GRADIENT_REGEX.test(color)) {
      errors.push({ field: `colors.${colorKey}`, message: `${colorKey} 必须是有效的渐变` });
    }
  }
  
  // 验证指标卡片颜色
  if (!colors.metricCard || typeof colors.metricCard !== 'object') {
    errors.push({ field: 'colors.metricCard', message: '指标卡片颜色配置缺失' });
  } else {
    if (!LINEAR_GRADIENT_REGEX.test(colors.metricCard.background)) {
      errors.push({ field: 'colors.metricCard.background', message: '指标卡片背景必须是有效的渐变' });
    }
    if (!validateColor(colors.metricCard.border)) {
      errors.push({ field: 'colors.metricCard.border', message: '指标卡片边框颜色格式无效' });
    }
  }
  
  // 验证图表颜色
  if (!colors.chart || typeof colors.chart !== 'object') {
    errors.push({ field: 'colors.chart', message: '图表颜色配置缺失' });
  } else {
    const chartColors = ['primary', 'secondary', 'success', 'warning', 'error', 'info'];
    for (const colorKey of chartColors) {
      const color = (colors.chart as Record<string, unknown>)[colorKey];
      if (!validateColor(color as string)) {
        errors.push({ field: `colors.chart.${colorKey}`, message: `图表 ${colorKey} 颜色格式无效` });
      }
    }
  }
  
  // 验证状态颜色
  if (!colors.status || typeof colors.status !== 'object') {
    errors.push({ field: 'colors.status', message: '状态颜色配置缺失' });
  } else {
    const statusColors = ['connected', 'disconnected', 'increase', 'decrease'];
    for (const colorKey of statusColors) {
      const color = (colors.status as Record<string, unknown>)[colorKey];
      if (!validateColor(color as string)) {
        errors.push({ field: `colors.status.${colorKey}`, message: `状态 ${colorKey} 颜色格式无效` });
      }
    }
  }
  
  // 验证按钮颜色
  if (!colors.button || typeof colors.button !== 'object') {
    errors.push({ field: 'colors.button', message: '按钮颜色配置缺失' });
  } else {
    const buttonColors = ['primary', 'primaryHover', 'secondary', 'secondaryHover'];
    for (const colorKey of buttonColors) {
      const color = (colors.button as Record<string, unknown>)[colorKey];
      if (!validateColor(color as string)) {
        errors.push({ field: `colors.button.${colorKey}`, message: `按钮 ${colorKey} 颜色格式无效` });
      }
    }
  }
  
  return { valid: errors.length === 0, errors };
}

/**
 * 验证主题样式配置
 */
export function validateThemeStyles(styles: ThemeConfig['styles']): ValidationResult {
  const errors: ValidationError[] = [];
  
  if (!styles || typeof styles !== 'object') {
    return { valid: false, errors: [{ field: 'styles', message: '样式配置必须是对象' }] };
  }
  
  // 验证边框圆角
  if (typeof styles.borderRadius !== 'string' || !styles.borderRadius) {
    errors.push({ field: 'styles.borderRadius', message: '边框圆角必须是有效的 CSS 值' });
  }
  
  // 验证卡片阴影
  if (typeof styles.cardShadow !== 'string' || !styles.cardShadow) {
    errors.push({ field: 'styles.cardShadow', message: '卡片阴影必须是有效的 CSS 值' });
  }
  
  if (typeof styles.cardShadowHover !== 'string' || !styles.cardShadowHover) {
    errors.push({ field: 'styles.cardShadowHover', message: '卡片悬停阴影必须是有效的 CSS 值' });
  }
  
  // 验证背景滤镜
  if (typeof styles.backdropFilter !== 'string' || !styles.backdropFilter) {
    errors.push({ field: 'styles.backdropFilter', message: '背景滤镜必须是有效的 CSS 值' });
  }
  
  // 验证卡片透明度。NaN 和 Infinity 是 number，但不是合法透明度。
  if (typeof styles.cardOpacity !== 'number' ||
      !Number.isFinite(styles.cardOpacity) ||
      styles.cardOpacity < 0 ||
      styles.cardOpacity > 1) {
    errors.push({ field: 'styles.cardOpacity', message: '卡片透明度必须是 0-1 之间的数字' });
  }
  
  return { valid: errors.length === 0, errors };
}

/**
 * 验证完整的主题配置
 */
export function validateThemeConfig(theme: Partial<ThemeConfig>): ValidationResult {
  const errors: ValidationError[] = [];
  
  // 验证必填字段
  if (!theme.id || typeof theme.id !== 'string') {
    errors.push({ field: 'id', message: '主题 ID 是必填项' });
  }
  
  if (!validateThemeName(theme.name || '')) {
    errors.push({ field: 'name', message: '主题名称格式无效（只允许小写字母、数字和连字符，1-50 字符）' });
  }
  
  if (!validateDisplayName(theme.displayName || '')) {
    errors.push({ field: 'displayName', message: '显示名称是必填项（1-100 字符）' });
  }
  
  if (!validateDescription(theme.description)) {
    errors.push({ field: 'description', message: '描述长度不能超过 500 字符' });
  }
  
  if (!validateCategory(theme.category || '')) {
    errors.push({ field: 'category', message: '无效的主题分类' });
  }
  
  // 验证颜色配置
  if (theme.colors) {
    const colorsResult = validateThemeColors(theme.colors);
    errors.push(...colorsResult.errors);
  } else {
    errors.push({ field: 'colors', message: '颜色配置是必填项' });
  }
  
  // 验证样式配置
  if (theme.styles) {
    const stylesResult = validateThemeStyles(theme.styles);
    errors.push(...stylesResult.errors);
  } else {
    errors.push({ field: 'styles', message: '样式配置是必填项' });
  }
  
  // 验证特效配置（可选）
  if (theme.effects) {
    const effectsResult = validateEffects(theme.effects);
    errors.push(...effectsResult.errors);
  }
  
  return { valid: errors.length === 0, errors };
}

/**
 * 获取验证错误的友好消息
 */
export function getValidationErrorMessage(result: ValidationResult): string {
  if (result.valid) {
    return '';
  }
  
  return result.errors.map(e => `${e.field}: ${e.message}`).join('\n');
}
