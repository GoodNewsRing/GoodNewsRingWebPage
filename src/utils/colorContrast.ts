/**
 * 颜色对比度工具函数
 * 用于验证主题配色是否符合 WCAG AA 标准
 */

// 将十六进制颜色转换为 RGB
export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  // 移除 # 前缀
  const cleanHex = hex.replace(/^#/, '');
  
  // 支持 3 位和 6 位十六进制
  let fullHex = cleanHex;
  if (cleanHex.length === 3) {
    fullHex = cleanHex.split('').map(c => c + c).join('');
  }
  
  if (fullHex.length !== 6) {
    return null;
  }
  
  const result = /^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

// 将 RGB 转换为相对亮度 (WCAG 2.1 标准)
export function getLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map(c => {
    const sRGB = c / 255;
    return sRGB <= 0.03928
      ? sRGB / 12.92
      : Math.pow((sRGB + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

/**
 * 计算两个颜色之间的对比度
 * WCAG 2.1 标准要求:
 * - AA 级别: 普通文本 >= 4.5:1, 大文本 >= 3:1
 * - AAA 级别: 普通文本 >= 7:1, 大文本 >= 4.5:1
 */
export function calculateContrastRatio(color1: string, color2: string): number {
  const rgb1 = hexToRgb(color1);
  const rgb2 = hexToRgb(color2);
  
  if (!rgb1 || !rgb2) {
    console.warn('Invalid color format:', { color1, color2 });
    return 0;
  }
  
  const l1 = getLuminance(rgb1.r, rgb1.g, rgb1.b);
  const l2 = getLuminance(rgb2.r, rgb2.g, rgb2.b);
  
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * 计算两个颜色之间的 Delta E (CIE76)
 * 用于判断颜色差异是否足够明显
 * Delta E >= 30 表示颜色差异明显
 */
export function calculateColorDifference(color1: string, color2: string): number {
  const rgb1 = hexToRgb(color1);
  const rgb2 = hexToRgb(color2);
  
  if (!rgb1 || !rgb2) {
    console.warn('Invalid color format:', { color1, color2 });
    return 0;
  }
  
  // 转换为 Lab 颜色空间
  const lab1 = rgbToLab(rgb1.r, rgb1.g, rgb1.b);
  const lab2 = rgbToLab(rgb2.r, rgb2.g, rgb2.b);
  
  // 计算 Delta E (CIE76)
  const deltaL = lab1.l - lab2.l;
  const deltaA = lab1.a - lab2.a;
  const deltaB = lab1.b - lab2.b;
  
  return Math.sqrt(deltaL * deltaL + deltaA * deltaA + deltaB * deltaB);
}

// RGB 转 XYZ
function rgbToXyz(r: number, g: number, b: number): { x: number; y: number; z: number } {
  let rr = r / 255;
  let gg = g / 255;
  let bb = b / 255;
  
  rr = rr > 0.04045 ? Math.pow((rr + 0.055) / 1.055, 2.4) : rr / 12.92;
  gg = gg > 0.04045 ? Math.pow((gg + 0.055) / 1.055, 2.4) : gg / 12.92;
  bb = bb > 0.04045 ? Math.pow((bb + 0.055) / 1.055, 2.4) : bb / 12.92;
  
  rr *= 100;
  gg *= 100;
  bb *= 100;
  
  return {
    x: rr * 0.4124 + gg * 0.3576 + bb * 0.1805,
    y: rr * 0.2126 + gg * 0.7152 + bb * 0.0722,
    z: rr * 0.0193 + gg * 0.1192 + bb * 0.9505
  };
}

// XYZ 转 Lab
function xyzToLab(x: number, y: number, z: number): { l: number; a: number; b: number } {
  // D65 白点参考值
  const refX = 95.047;
  const refY = 100.000;
  const refZ = 108.883;
  
  let xx = x / refX;
  let yy = y / refY;
  let zz = z / refZ;
  
  xx = xx > 0.008856 ? Math.pow(xx, 1/3) : (7.787 * xx) + (16 / 116);
  yy = yy > 0.008856 ? Math.pow(yy, 1/3) : (7.787 * yy) + (16 / 116);
  zz = zz > 0.008856 ? Math.pow(zz, 1/3) : (7.787 * zz) + (16 / 116);
  
  return {
    l: (116 * yy) - 16,
    a: 500 * (xx - yy),
    b: 200 * (yy - zz)
  };
}

// RGB 转 Lab
function rgbToLab(r: number, g: number, b: number): { l: number; a: number; b: number } {
  const xyz = rgbToXyz(r, g, b);
  return xyzToLab(xyz.x, xyz.y, xyz.z);
}

/**
 * 检查对比度是否符合 WCAG AA 标准
 */
export function meetsWcagAA(contrastRatio: number, isLargeText: boolean = false): boolean {
  return isLargeText ? contrastRatio >= 3 : contrastRatio >= 4.5;
}

/**
 * 检查对比度是否符合 WCAG AAA 标准
 */
export function meetsWcagAAA(contrastRatio: number, isLargeText: boolean = false): boolean {
  return isLargeText ? contrastRatio >= 4.5 : contrastRatio >= 7;
}

/**
 * 检查状态颜色差异是否足够明显
 */
export function hasDistinctStatusColors(increaseColor: string, decreaseColor: string): boolean {
  const deltaE = calculateColorDifference(increaseColor, decreaseColor);
  return deltaE >= 30;
}

export interface ThemeContrastValidation {
  themeId: string;
  themeName: string;
  textPrimaryContrast: number;
  textSecondaryContrast: number;
  textAccentContrast: number;
  statusColorDifference: number;
  meetsWcagAA: boolean;
  hasDistinctStatus: boolean;
  issues: string[];
}

/**
 * 验证主题配色是否符合标准
 */
export function validateThemeContrast(theme: {
  id: string;
  displayName: string;
  colors: {
    textPrimary: string;
    textSecondary: string;
    textAccent: string;
    metricCard: { background: string };
    status: { increase: string; decrease: string };
  };
}): ThemeContrastValidation {
  const issues: string[] = [];
  
  // 从渐变背景中提取主要颜色（使用深色作为背景）
  // 由于背景是渐变，我们使用一个近似的深色背景值
  const bgColor = '#1a1a1a'; // 假设深色背景
  
  // 计算文字对比度
  const textPrimaryContrast = calculateContrastRatio(theme.colors.textPrimary, bgColor);
  const textSecondaryContrast = calculateContrastRatio(theme.colors.textSecondary.replace('rgba(255, 255, 255, 0.88)', '#e0e0e0'), bgColor);
  const textAccentContrast = calculateContrastRatio(theme.colors.textAccent, bgColor);
  
  // 计算状态颜色差异
  const statusColorDifference = calculateColorDifference(
    theme.colors.status.increase,
    theme.colors.status.decrease
  );
  
  // 检查是否符合标准
  const textPrimaryOk = meetsWcagAA(textPrimaryContrast);
  const textSecondaryOk = meetsWcagAA(textSecondaryContrast);
  const textAccentOk = meetsWcagAA(textAccentContrast);
  const statusOk = hasDistinctStatusColors(theme.colors.status.increase, theme.colors.status.decrease);
  
  if (!textPrimaryOk) {
    issues.push(`主要文字对比度不足: ${textPrimaryContrast.toFixed(2)}:1 (需要 >= 4.5:1)`);
  }
  if (!textSecondaryOk) {
    issues.push(`次要文字对比度不足: ${textSecondaryContrast.toFixed(2)}:1 (需要 >= 4.5:1)`);
  }
  if (!textAccentOk) {
    issues.push(`强调文字对比度不足: ${textAccentContrast.toFixed(2)}:1 (需要 >= 4.5:1)`);
  }
  if (!statusOk) {
    issues.push(`状态颜色差异不足: Delta E = ${statusColorDifference.toFixed(2)} (需要 >= 30)`);
  }
  
  return {
    themeId: theme.id,
    themeName: theme.displayName,
    textPrimaryContrast,
    textSecondaryContrast,
    textAccentContrast,
    statusColorDifference,
    meetsWcagAA: textPrimaryOk && textSecondaryOk && textAccentOk,
    hasDistinctStatus: statusOk,
    issues
  };
}

/**
 * 计算两个颜色之间的距离（用于主题推荐）
 * 使用 CIE76 Delta E 算法
 */
export function calculateColorDistance(color1: string, color2: string): number {
  return calculateColorDifference(color1, color2);
}

/**
 * 计算两个主题之间的颜色相似度
 * 返回 0-100 的相似度分数，100 表示完全相同
 */
export function calculateThemeSimilarity(
  theme1Colors: { primary: string; secondary: string; accent: string },
  theme2Colors: { primary: string; secondary: string; accent: string }
): number {
  const primaryDist = calculateColorDistance(theme1Colors.primary, theme2Colors.primary);
  const secondaryDist = calculateColorDistance(theme1Colors.secondary, theme2Colors.secondary);
  const accentDist = calculateColorDistance(theme1Colors.accent, theme2Colors.accent);
  
  // 平均距离
  const avgDistance = (primaryDist + secondaryDist + accentDist) / 3;
  
  // 将距离转换为相似度（0-100）
  // Delta E 100 表示完全不同，0 表示相同
  const similarity = Math.max(0, 100 - avgDistance);
  
  return similarity;
}

/**
 * 根据颜色相似度查找相似主题
 */
export function findSimilarThemes<T extends { id: string; colors: { primary: string; secondary: string; accent: string } }>(
  targetTheme: T,
  allThemes: T[],
  limit: number = 5
): Array<{ theme: T; similarity: number }> {
  const similarities = allThemes
    .filter(t => t.id !== targetTheme.id)
    .map(theme => ({
      theme,
      similarity: calculateThemeSimilarity(targetTheme.colors, theme.colors)
    }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
  
  return similarities;
}

/**
 * 获取颜色的色相值 (0-360)
 */
export function getHue(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  
  if (delta === 0) return 0;
  
  let hue = 0;
  if (max === r) {
    hue = ((g - b) / delta) % 6;
  } else if (max === g) {
    hue = (b - r) / delta + 2;
  } else {
    hue = (r - g) / delta + 4;
  }
  
  hue *= 60;
  if (hue < 0) hue += 360;
  
  return hue;
}

/**
 * 获取颜色的饱和度 (0-100)
 */
export function getSaturation(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  
  if (max === min) return 0;
  
  const delta = max - min;
  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  
  return s * 100;
}

/**
 * 获取颜色的亮度 (0-100)
 */
export function getLightness(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  
  return ((max + min) / 2) * 100;
}

/**
 * 判断颜色是否为暖色调
 */
export function isWarmColor(hex: string): boolean {
  // 无彩色的色相恒为 0，不代表红色，先排除。
  if (getSaturation(hex) === 0) return false;
  const hue = getHue(hex);
  // 暖色调：红色、橙色、黄色 (0-60, 300-360)
  return (hue >= 0 && hue <= 60) || (hue >= 300 && hue <= 360);
}

/**
 * 判断颜色是否为冷色调
 */
export function isCoolColor(hex: string): boolean {
  if (getSaturation(hex) === 0) return false;
  const hue = getHue(hex);
  // 冷色调：绿色、蓝色、紫色 (120-270)
  return hue >= 120 && hue <= 270;
}
