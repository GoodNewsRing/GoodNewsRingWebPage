/**
 * 主题导入导出工具函数
 */

import { ThemeConfig, ThemeCategory } from '../contexts/ThemeContext';
import { validateThemeConfig, ValidationResult } from './themeValidation';

// 导出格式版本
export const EXPORT_VERSION = '1.0';

// 导出数据格式
export interface ThemeExportData {
  version: string;
  exportedAt: string;
  theme: {
    name: string;
    displayName: string;
    description: string;
    category: ThemeCategory;
    colors: ThemeConfig['colors'];
    styles: ThemeConfig['styles'];
    effects?: ThemeConfig['effects'];
  };
}

// 导入结果
export interface ImportResult {
  success: boolean;
  theme?: Partial<ThemeConfig>;
  error?: string;
  validationErrors?: ValidationResult['errors'];
}

/**
 * 导出主题为 JSON 字符串
 */
export function exportThemeToJson(theme: ThemeConfig): string {
  const exportData: ThemeExportData = {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    theme: {
      name: theme.name,
      displayName: theme.displayName,
      description: theme.description,
      category: theme.category,
      colors: theme.colors,
      styles: theme.styles,
      effects: theme.effects,
    },
  };

  return JSON.stringify(exportData, null, 2);
}

/**
 * 下载主题为 JSON 文件
 */
export function downloadThemeAsFile(theme: ThemeConfig, filename?: string): void {
  const json = exportThemeToJson(theme);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `theme-${theme.id}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  
  URL.revokeObjectURL(url);
}

/**
 * 验证导入的 JSON 数据结构
 */
export function validateImportedJson(json: string): ImportResult {
  // 尝试解析 JSON
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { success: false, error: '无效的 JSON 格式' };
  }

  // 验证基本结构
  if (!data || typeof data !== 'object') {
    return { success: false, error: '无效的数据格式' };
  }

  const exportData = data as Record<string, unknown>;

  // 验证版本
  if (!exportData.version || typeof exportData.version !== 'string') {
    return { success: false, error: '缺少版本信息' };
  }

  // 验证主题数据
  if (!exportData.theme || typeof exportData.theme !== 'object') {
    return { success: false, error: '缺少主题数据' };
  }

  const themeData = exportData.theme as Record<string, unknown>;

  // 验证必填字段
  if (!themeData.displayName || typeof themeData.displayName !== 'string') {
    return { success: false, error: '缺少主题名称' };
  }

  if (!themeData.category || typeof themeData.category !== 'string') {
    return { success: false, error: '缺少主题分类' };
  }

  if (!themeData.colors || typeof themeData.colors !== 'object') {
    return { success: false, error: '缺少颜色配置' };
  }

  if (!themeData.styles || typeof themeData.styles !== 'object') {
    return { success: false, error: '缺少样式配置' };
  }

  // 导出格式故意不带运行时 id，导入时补一个，否则校验会因缺少 id 永远失败，
  // 刚导出的主题无法再导回来。
  const importedId = `imported-${Date.now()}`;
  const theme: Partial<ThemeConfig> = {
    id: typeof themeData.id === 'string' && themeData.id ? themeData.id : importedId,
    name: (themeData.name as string) || importedId,
    displayName: themeData.displayName as string,
    description: (themeData.description as string) || '',
    category: themeData.category as ThemeCategory,
    colors: themeData.colors as ThemeConfig['colors'],
    styles: themeData.styles as ThemeConfig['styles'],
    effects: themeData.effects as ThemeConfig['effects'],
  };

  // 使用验证函数进行详细验证
  const validationResult = validateThemeConfig(theme);
  if (!validationResult.valid) {
    return {
      success: false,
      error: '主题配置验证失败',
      validationErrors: validationResult.errors,
    };
  }

  return { success: true, theme };
}

/**
 * 从文件读取主题
 */
export function readThemeFromFile(file: File): Promise<ImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const content = e.target?.result;
      if (typeof content !== 'string') {
        resolve({ success: false, error: '无法读取文件内容' });
        return;
      }
      
      resolve(validateImportedJson(content));
    };
    
    reader.onerror = () => {
      resolve({ success: false, error: '文件读取失败' });
    };
    
    reader.readAsText(file);
  });
}

/**
 * 从剪贴板读取主题
 */
export async function readThemeFromClipboard(): Promise<ImportResult> {
  try {
    const text = await navigator.clipboard.readText();
    return validateImportedJson(text);
  } catch {
    return { success: false, error: '无法读取剪贴板内容' };
  }
}

/**
 * 复制主题到剪贴板
 */
export async function copyThemeToClipboard(theme: ThemeConfig): Promise<boolean> {
  try {
    const json = exportThemeToJson(theme);
    await navigator.clipboard.writeText(json);
    return true;
  } catch {
    return false;
  }
}
