import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ThemeConfig } from '../contexts/ThemeContext';
import {
  EXPORT_VERSION,
  copyThemeToClipboard,
  downloadThemeAsFile,
  exportThemeToJson,
  readThemeFromClipboard,
  readThemeFromFile,
  validateImportedJson,
} from './themeExportImport';

const theme = (): ThemeConfig => ({
  id: 'theme-1',
  name: 'ocean-deep',
  displayName: '海洋深蓝',
  description: '深邃',
  category: 'nature',
  colors: {
    primary: '#112233',
    secondary: '#aabbcc',
    accent: '#445566',
    backgroundGradient: 'linear-gradient(#000, #111)',
    cardGradient: 'linear-gradient(#111, #222)',
    textPrimary: '#ffffff',
    textSecondary: '#eeeeee',
    textAccent: '#66ccff',
    borderPrimary: '#444444',
    bgSecondary: '#222222',
    metricCard: { background: 'linear-gradient(#111, #222)', border: '#333333', shadow: '' },
    chart: {
      primary: '#111111',
      secondary: '#222222',
      success: '#00aa00',
      warning: '#aaaa00',
      error: '#aa0000',
      info: '#0000aa',
    },
    status: { connected: '#00ff00', disconnected: '#ff0000', increase: '#00ff00', decrease: '#ff0000' },
    button: { primary: '#0066ff', primaryHover: '#0055ee', secondary: '#666666', secondaryHover: '#555555' },
  },
  styles: {
    borderRadius: '8px',
    cardShadow: 'none',
    cardShadowHover: 'none',
    backdropFilter: 'none',
    cardOpacity: 1,
  },
});

function exported(overrides: Record<string, unknown> = {}): string {
  const parsed = JSON.parse(exportThemeToJson(theme()));
  return JSON.stringify({ ...parsed, ...overrides });
}

describe('exportThemeToJson', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-12T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('wraps the editable fields with a version and timestamp, pretty printed', () => {
    const parsed = JSON.parse(exportThemeToJson(theme()));

    expect(parsed.version).toBe(EXPORT_VERSION);
    expect(parsed.exportedAt).toBe('2026-10-12T00:00:00.000Z');
    expect(parsed.theme).toEqual({
      name: 'ocean-deep',
      displayName: '海洋深蓝',
      description: '深邃',
      category: 'nature',
      colors: theme().colors,
      styles: theme().styles,
    });
    expect(exportThemeToJson(theme())).toContain('\n  "version"');
    // The runtime id is not part of the portable payload.
    // 运行时 id 不进可携带的载荷，导入时再补。
    expect(parsed.theme.id).toBeUndefined();
  });
});

describe('validateImportedJson', () => {
  test('a freshly exported payload round-trips and gets a generated id', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-12T00:00:00.000Z'));
    const result = validateImportedJson(exportThemeToJson(theme()));
    expect(result.success).toBe(true);
    expect(result.theme).toMatchObject({
      id: `imported-${Date.now()}`,
      name: 'ocean-deep',
      displayName: '海洋深蓝',
      category: 'nature',
    });
    vi.useRealTimers();
  });

  test('an explicit id in the payload is kept', () => {
    const parsed = JSON.parse(exportThemeToJson(theme()));
    parsed.theme.id = 'kept-id';
    expect(validateImportedJson(JSON.stringify(parsed)).theme?.id).toBe('kept-id');
  });

  test('rejects malformed JSON and non-object payloads', () => {
    expect(validateImportedJson('{')).toEqual({ success: false, error: '无效的 JSON 格式' });
    expect(validateImportedJson('null').error).toBe('无效的数据格式');
    expect(validateImportedJson('"hello"').error).toBe('无效的数据格式');
    expect(validateImportedJson('42').error).toBe('无效的数据格式');
  });

  test('rejects a missing or non-string version before it looks at the theme', () => {
    const missing = JSON.parse(exportThemeToJson(theme()));
    delete missing.version;
    expect(validateImportedJson(JSON.stringify(missing)).error).toBe('缺少版本信息');

    const numeric = JSON.parse(exportThemeToJson(theme()));
    numeric.version = 1;
    expect(validateImportedJson(JSON.stringify(numeric)).error).toBe('缺少版本信息');
  });

  test('rejects a missing theme once the version is present', () => {
    const parsed = JSON.parse(exportThemeToJson(theme()));
    delete parsed.theme;
    expect(validateImportedJson(JSON.stringify(parsed)).error).toBe('缺少主题数据');
  });

  test.each([
    ['displayName', '缺少主题名称'],
    ['category', '缺少主题分类'],
    ['colors', '缺少颜色配置'],
    ['styles', '缺少样式配置'],
  ])('rejects a theme missing %s', (field, error) => {
    const parsed = JSON.parse(exportThemeToJson(theme()));
    delete parsed.theme[field];
    expect(validateImportedJson(JSON.stringify(parsed)).error).toBe(error);
  });

  test('a theme that parses but fails schema validation exposes the field errors', () => {
    const parsed = JSON.parse(exportThemeToJson(theme()));
    parsed.theme.name = 'Has Spaces';
    const result = validateImportedJson(JSON.stringify(parsed));

    expect(result.success).toBe(false);
    expect(result.error).toBe('主题配置验证失败');
    expect(result.validationErrors?.map((item) => item.field)).toContain('name');
    expect(result.theme).toBeUndefined();
  });

  test('a missing name is replaced with an imported- timestamp slug', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-12T03:04:05.000Z'));
    const parsed = JSON.parse(exportThemeToJson(theme()));
    delete parsed.theme.name;

    const result = validateImportedJson(JSON.stringify(parsed));
    expect(result.success).toBe(true);
    expect(result.theme?.name).toBe(`imported-${Date.now()}`);
    vi.useRealTimers();
  });

  test('a missing description becomes an empty string', () => {
    const parsed = JSON.parse(exportThemeToJson(theme()));
    delete parsed.theme.description;
    expect(validateImportedJson(JSON.stringify(parsed)).theme?.description).toBe('');
  });
});

describe('downloadThemeAsFile', () => {
  const clicks: Array<{ href: string; download: string }> = [];
  const created: unknown[] = [];
  const revoked: string[] = [];

  beforeEach(() => {
    clicks.length = 0;
    created.length = 0;
    revoked.length = 0;
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:theme',
      revokeObjectURL: (url: string) => revoked.push(url),
    });
    vi.stubGlobal('document', {
      createElement: () => ({ href: '', download: '', click: function (this: { href: string; download: string }) { clicks.push({ href: this.href, download: this.download }); } }),
      body: { appendChild: () => {}, removeChild: () => {} },
    });
    vi.stubGlobal('Blob', class {
      constructor(public parts: unknown[]) { created.push(parts[0]); }
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('clicks a link named theme-<id>.json and revokes the object URL', () => {
    downloadThemeAsFile(theme());

    expect(clicks).toEqual([{ href: 'blob:theme', download: 'theme-theme-1.json' }]);
    expect(revoked).toEqual(['blob:theme']);
    expect(String(created[0])).toContain('"displayName": "海洋深蓝"');
  });

  test('an explicit filename wins', () => {
    downloadThemeAsFile(theme(), 'custom.json');
    expect(clicks[0].download).toBe('custom.json');
  });
});

describe('clipboard and file readers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  test('copyThemeToClipboard writes the export and reports success', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await expect(copyThemeToClipboard(theme())).resolves.toBe(true);
    expect(JSON.parse(writeText.mock.calls[0][0]).theme.displayName).toBe('海洋深蓝');
  });

  test('copyThemeToClipboard returns false when the clipboard rejects', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    await expect(copyThemeToClipboard(theme())).resolves.toBe(false);
  });

  test('readThemeFromClipboard validates whatever text comes back', async () => {
    vi.stubGlobal('navigator', { clipboard: { readText: vi.fn().mockResolvedValue(exported()) } });
    const result = await readThemeFromClipboard();
    expect(result.success).toBe(true);
    expect(result.theme?.name).toBe('ocean-deep');
  });

  test('readThemeFromClipboard reports a denied clipboard', async () => {
    vi.stubGlobal('navigator', { clipboard: { readText: vi.fn().mockRejectedValue(new Error('denied')) } });
    await expect(readThemeFromClipboard()).resolves.toEqual({ success: false, error: '无法读取剪贴板内容' });
  });

  function stubFileReader(drive: (reader: { result: unknown; onload: ((event: { target: unknown }) => void) | null; onerror: (() => void) | null }) => void) {
    vi.stubGlobal('FileReader', class {
      result: unknown = null;
      onload: ((event: { target: unknown }) => void) | null = null;
      onerror: (() => void) | null = null;
      readAsText() { drive(this); }
    });
  }

  test('readThemeFromFile resolves with the validated content', async () => {
    stubFileReader((reader) => {
      reader.result = exported();
      reader.onload?.({ target: reader });
    });

    await expect(readThemeFromFile({} as File)).resolves.toMatchObject({ success: true });
  });

  test('readThemeFromFile fails when the reader yields a non-string', async () => {
    stubFileReader((reader) => {
      reader.result = new ArrayBuffer(2);
      reader.onload?.({ target: reader });
    });

    await expect(readThemeFromFile({} as File)).resolves.toEqual({ success: false, error: '无法读取文件内容' });
  });

  test('readThemeFromFile fails when the reader errors', async () => {
    stubFileReader((reader) => {
      reader.onerror?.();
    });

    await expect(readThemeFromFile({} as File)).resolves.toEqual({ success: false, error: '文件读取失败' });
  });
});
