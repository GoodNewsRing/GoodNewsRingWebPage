/**
 * 图片验证工具测试
 * Feature: dashboard-background-image
 */

import {
  validateImageFormat,
  validateImageSize,
  validateImageURL,
  validateImageFile,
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
  });
});
