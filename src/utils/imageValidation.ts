/**
 * 图片验证工具
 * Feature: dashboard-background-image
 */

// 允许的图片格式
export const ALLOWED_IMAGE_FORMATS = ['image/jpeg', 'image/png', 'image/webp'];

// 允许的图片扩展名
export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

// 最大图片大小 5MB
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

// 验证结果接口
export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * 验证图片格式
 * Property 3: Image Format Validation
 * For any file with a MIME type, the Image_Validator SHALL accept only files
 * with types in ['image/jpeg', 'image/png', 'image/webp'] and reject all others.
 */
export function validateImageFormat(file: File): ImageValidationResult {
  if (!ALLOWED_IMAGE_FORMATS.includes(file.type)) {
    return {
      valid: false,
      error: '仅支持 JPEG、PNG、WebP 格式的图片',
    };
  }
  return { valid: true };
}

/**
 * 验证图片大小
 * Property 4: Image Size Validation
 * For any file, the Image_Validator SHALL accept files with size ≤ 5MB
 * and reject files with size > 5MB.
 */
export function validateImageSize(file: File): ImageValidationResult {
  if (file.size > MAX_IMAGE_SIZE) {
    return {
      valid: false,
      error: '图片大小不能超过 5MB',
    };
  }
  return { valid: true };
}

/**
 * 验证图片URL格式
 * Property 5: URL Format Validation
 * For any string input, the Image_Validator SHALL accept only strings that
 * match a valid HTTP/HTTPS URL pattern and reject invalid URL formats.
 */
export function validateImageURL(url: string): ImageValidationResult {
  // 空URL有效
  if (!url || url.trim() === '') {
    return { valid: true };
  }

  // 检查URL协议
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return {
      valid: false,
      error: '图片URL必须以 http:// 或 https:// 开头',
    };
  }

  // 检查URL长度
  if (url.length > 2048) {
    return {
      valid: false,
      error: '图片URL过长',
    };
  }

  // 检查是否包含危险字符
  const dangerousPatterns = ['javascript:', 'data:', 'vbscript:'];
  const lowerURL = url.toLowerCase();
  for (const pattern of dangerousPatterns) {
    if (lowerURL.includes(pattern)) {
      return {
        valid: false,
        error: '图片URL包含不安全的内容',
      };
    }
  }

  // 尝试解析URL
  try {
    new URL(url);
  } catch {
    return {
      valid: false,
      error: '请输入有效的图片URL',
    };
  }

  return { valid: true };
}

/**
 * 完整验证图片文件
 */
export function validateImageFile(file: File): ImageValidationResult {
  // 验证格式
  const formatResult = validateImageFormat(file);
  if (!formatResult.valid) {
    return formatResult;
  }

  // 验证大小
  const sizeResult = validateImageSize(file);
  if (!sizeResult.valid) {
    return sizeResult;
  }

  return { valid: true };
}

/**
 * 异步加载并验证图片URL
 */
export function loadAndValidateImageURL(url: string): Promise<ImageValidationResult> {
  return new Promise((resolve) => {
    // 先验证URL格式
    const urlResult = validateImageURL(url);
    if (!urlResult.valid) {
      resolve(urlResult);
      return;
    }

    // 空URL直接返回有效
    if (!url || url.trim() === '') {
      resolve({ valid: true });
      return;
    }

    // 尝试加载图片
    const img = new Image();
    img.onload = () => {
      resolve({ valid: true });
    };
    img.onerror = () => {
      resolve({
        valid: false,
        error: '无法加载图片，请检查URL是否正确',
      });
    };
    img.src = url;

    // 设置超时
    setTimeout(() => {
      resolve({
        valid: false,
        error: '图片加载超时，请检查URL是否正确',
      });
    }, 10000);
  });
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
