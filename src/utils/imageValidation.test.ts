/**
 * 图片验证工具测试
 * Feature: dashboard-background-image
 */

import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  validateImageFormat,
  validateImageSize,
  validateImageURL,
  validateImageFile,
  loadAndValidateImageURL,
  formatFileSize,
  ALLOWED_IMAGE_FORMATS,
  MAX_IMAGE_SIZE,
} from './imageValidation';

// 创建模拟文件
function createMockFile(type: string, size: number): File {
  const blob = new Blob(['x'.repeat(size)], { type });
  return new File([blob], 'test.jpg', { type });
}

describe('Image Validation', () => {
  /**
   * Property 3: Image Format Validation
   * For any file with a MIME type, the Image_Validator SHALL accept only files
   * with types in ['image/jpeg', 'image/png', 'image/webp'] and reject all others.
   */
  describe('validateImageFormat', () => {
    // 测试允许的格式
    test.each(ALLOWED_IMAGE_FORMATS)('should accept %s format', (format) => {
      const file = createMockFile(format, 1024);
      const result = validateImageFormat(file);
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    // 测试不允许的格式
    const disallowedFormats = [
      'image/gif',
      'image/bmp',
      'image/tiff',
      'image/svg+xml',
      'application/pdf',
      'text/plain',
      'video/mp4',
    ];

    test.each(disallowedFormats)('should reject %s format', (format) => {
      const file = createMockFile(format, 1024);
      const result = validateImageFormat(file);
      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
    });

    // 属性测试：运行100次随机格式测试
    test('property test: format validation consistency', () => {
      const allFormats = [...ALLOWED_IMAGE_FORMATS, ...disallowedFormats];
      
      for (let i = 0; i < 100; i++) {
        const randomFormat = allFormats[Math.floor(Math.random() * allFormats.length)];
        const file = createMockFile(randomFormat, 1024);
        const result = validateImageFormat(file);
        const expected = ALLOWED_IMAGE_FORMATS.includes(randomFormat);
        
        expect(result.valid).toBe(expected);
      }
    });
  });

  /**
   * Property 4: Image Size Validation
   * For any file, the Image_Validator SHALL accept files with size ≤ 5MB
   * and reject files with size > 5MB.
   */
  describe('validateImageSize', () => {
    // 边界测试
    const sizeCases = [
      { size: 0, valid: true, desc: 'empty file' },
      { size: 1024, valid: true, desc: '1KB' },
      { size: 1024 * 1024, valid: true, desc: '1MB' },
      { size: MAX_IMAGE_SIZE, valid: true, desc: '5MB (boundary)' },
      { size: MAX_IMAGE_SIZE + 1, valid: false, desc: '5MB + 1 byte' },
      { size: 6 * 1024 * 1024, valid: false, desc: '6MB' },
      { size: 10 * 1024 * 1024, valid: false, desc: '10MB' },
    ];

    test.each(sizeCases)('should handle $desc correctly', ({ size, valid }) => {
      const file = createMockFile('image/jpeg', size);
      const result = validateImageSize(file);
      expect(result.valid).toBe(valid);
    });

    // 属性测试：运行随机大小测试（减少迭代次数以避免超时）
    test('property test: size validation consistency', () => {
      for (let i = 0; i < 20; i++) {
        // 生成随机大小 (0 - 10MB)，使用较小的文件避免内存问题
        const randomSize = Math.floor(Math.random() * 10 * 1024 * 1024);
        const file = createMockFile('image/jpeg', randomSize);
        const result = validateImageSize(file);
        const expected = randomSize <= MAX_IMAGE_SIZE;
        
        expect(result.valid).toBe(expected);
      }
    }, 30000);
  });

  /**
   * Property 5: URL Format Validation
   * For any string input, the Image_Validator SHALL accept only strings that
   * match a valid HTTP/HTTPS URL pattern and reject invalid URL formats.
   */
  describe('validateImageURL', () => {
    // 有效的URL
    const validURLs = [
      '',
      'https://example.com/image.jpg',
      'http://example.com/image.png',
      'https://cdn.example.com/path/to/image.webp',
      'https://images.unsplash.com/photo-123456789',
      'http://localhost:8080/uploads/test.jpg',
    ];

    test.each(validURLs)('should accept valid URL: %s', (url) => {
      const result = validateImageURL(url);
      expect(result.valid).toBe(true);
    });

    // 无效的URL
    const invalidURLs = [
      { url: 'ftp://example.com/image.jpg', reason: 'FTP protocol' },
      { url: 'javascript:alert(1)', reason: 'javascript protocol' },
      { url: 'data:image/png;base64,abc123', reason: 'data protocol' },
      { url: 'vbscript:msgbox(1)', reason: 'vbscript protocol' },
      { url: 'not-a-url', reason: 'invalid format' },
    ];

    test.each(invalidURLs)('should reject $reason: $url', ({ url }) => {
      const result = validateImageURL(url);
      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
    });

    // 属性测试：运行100次随机URL测试
    test('property test: URL validation consistency', () => {
      const testURLs = [
        ...validURLs,
        ...invalidURLs.map(u => u.url),
      ];

      for (let i = 0; i < 100; i++) {
        const randomURL = testURLs[Math.floor(Math.random() * testURLs.length)];
        const result = validateImageURL(randomURL);
        
        // 验证结果一致性
        if (randomURL === '' || 
            (randomURL.startsWith('http://') || randomURL.startsWith('https://')) &&
            !randomURL.toLowerCase().includes('javascript:') &&
            !randomURL.toLowerCase().includes('data:') &&
            !randomURL.toLowerCase().includes('vbscript:')) {
          // 可能有效的URL
        } else if (randomURL !== '') {
          // 无效的URL
          expect(result.valid).toBe(false);
        }
      }
    });
  });

  /**
   * 完整文件验证测试
   */
  describe('validateImageURL boundaries', () => {
    test('空白字符串与纯空白都视为未填写，直接通过', () => {
      expect(validateImageURL('')).toEqual({ valid: true });
      expect(validateImageURL('   ')).toEqual({ valid: true });
    });

    test('缺少协议时指出必须以 http 或 https 开头', () => {
      expect(validateImageURL('example.com/a.jpg')).toEqual({
        valid: false,
        error: '图片URL必须以 http:// 或 https:// 开头',
      });
    });

    test('长度恰好 2048 通过，2049 被拒绝', () => {
      const base = 'https://example.com/';
      const atLimit = base + 'a'.repeat(2048 - base.length);
      expect(atLimit).toHaveLength(2048);
      expect(validateImageURL(atLimit)).toEqual({ valid: true });
      expect(validateImageURL(atLimit + 'a')).toEqual({ valid: false, error: '图片URL过长' });
    });

    test('协议合法但路径里夹带危险片段时仍被拒绝，且大小写不敏感', () => {
      expect(validateImageURL('https://example.com/?q=JavaScript:alert(1)')).toEqual({
        valid: false,
        error: '图片URL包含不安全的内容',
      });
      expect(validateImageURL('https://example.com/DATA:text')).toEqual({
        valid: false,
        error: '图片URL包含不安全的内容',
      });
      expect(validateImageURL('http://example.com/VBScript:msgbox')).toEqual({
        valid: false,
        error: '图片URL包含不安全的内容',
      });
    });

    test('协议和长度都合法但无法解析时给出格式错误', () => {
      expect(validateImageURL('http://')).toEqual({ valid: false, error: '请输入有效的图片URL' });
    });
  });

  describe('validateImageFile', () => {
    test('should accept valid image file', () => {
      const file = createMockFile('image/jpeg', 1024 * 1024);
      const result = validateImageFile(file);
      expect(result.valid).toBe(true);
    });

    test('should reject invalid format', () => {
      const file = createMockFile('image/gif', 1024);
      const result = validateImageFile(file);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('格式');
    });

    test('should reject oversized file', () => {
      const file = createMockFile('image/jpeg', 10 * 1024 * 1024);
      const result = validateImageFile(file);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('5MB');
    });

    test('格式错误优先于大小错误返回', () => {
      const file = createMockFile('image/gif', MAX_IMAGE_SIZE + 1);
      expect(validateImageFile(file).error).toBe('仅支持 JPEG、PNG、WebP 格式的图片');
    });
  });

  describe('loadAndValidateImageURL', () => {
    const OriginalImage = globalThis.Image;

    afterEach(() => {
      globalThis.Image = OriginalImage;
      vi.useRealTimers();
    });

    // jsdom 的 Image 不会真的发起加载，用可控的桩分别驱动 onload、onerror 和超时。
    function stubImage(behavior: 'load' | 'error' | 'pending') {
      globalThis.Image = class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_: string) {
          if (behavior === 'load') this.onload?.();
          if (behavior === 'error') this.onerror?.();
        }
      } as unknown as typeof Image;
    }

    test('格式不合法时不尝试加载，直接返回格式错误', async () => {
      stubImage('load');
      await expect(loadAndValidateImageURL('notaurl')).resolves.toEqual({
        valid: false,
        error: '图片URL必须以 http:// 或 https:// 开头',
      });
    });

    test('空地址和纯空白都视为有效，不触发加载', async () => {
      stubImage('error');
      await expect(loadAndValidateImageURL('')).resolves.toEqual({ valid: true });
      await expect(loadAndValidateImageURL('   ')).resolves.toEqual({ valid: true });
    });

    test('图片加载成功即判定有效', async () => {
      stubImage('load');
      await expect(loadAndValidateImageURL('https://example.com/a.jpg')).resolves.toEqual({
        valid: true,
      });
    });

    test('图片加载失败时说明无法加载', async () => {
      stubImage('error');
      await expect(loadAndValidateImageURL('https://example.com/missing.jpg')).resolves.toEqual({
        valid: false,
        error: '无法加载图片，请检查URL是否正确',
      });
    });

    test('10 秒内既未成功也未失败则判定超时', async () => {
      vi.useFakeTimers();
      stubImage('pending');
      const pending = loadAndValidateImageURL('https://example.com/slow.jpg');
      await vi.advanceTimersByTimeAsync(10000);
      await expect(pending).resolves.toEqual({
        valid: false,
        error: '图片加载超时，请检查URL是否正确',
      });
    });
  });

  describe('formatFileSize', () => {
    test('按 1024 进位并保留两位小数', () => {
      expect(formatFileSize(0)).toBe('0 B');
      expect(formatFileSize(1)).toBe('1 B');
      expect(formatFileSize(1023)).toBe('1023 B');
      expect(formatFileSize(1024)).toBe('1 KB');
      expect(formatFileSize(1536)).toBe('1.5 KB');
      expect(formatFileSize(1024 * 1024)).toBe('1 MB');
      expect(formatFileSize(1024 ** 3)).toBe('1 GB');
      expect(formatFileSize(5 * 1024 * 1024)).toBe('5 MB');
    });
  });
});
