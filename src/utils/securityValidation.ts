/**
 * URL 安全验证工具函数
 * 用于检测 SSRF 攻击风险，验证 URL 是否安全
 */

export interface SecurityValidationResult {
  valid: boolean;
  error?: string;
  warnings: string[];
}

// 私有 IP 地址范围
const PRIVATE_IP_RANGES = [
  // IPv4 私有地址
  /^127\./,                           // 127.0.0.0/8 (localhost)
  /^10\./,                            // 10.0.0.0/8
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./,  // 172.16.0.0/12
  /^192\.168\./,                      // 192.168.0.0/16
  /^169\.254\./,                      // 169.254.0.0/16 (link-local)
  /^0\./,                             // 0.0.0.0/8
  // 特殊地址
  /^localhost$/i,
  /^::1$/,                            // IPv6 localhost
  /^fc00:/i,                          // IPv6 unique local
  /^fe80:/i,                          // IPv6 link-local
];

// 允许的端口
const ALLOWED_PORTS = [80, 443, 8080, 8443];

/**
 * 检查 IP 地址是否为私有地址
 */
// 把 IPv4 映射地址还原成点分形式。URL 解析器会把 ::ffff:127.0.0.1 规范成
// ::ffff:7f00:1，只认点分写法会让 127.0.0.1 从 IPv6 字面量绕过内网检查。
function unwrapMappedIPv4(host: string): string | null {
  const dotted = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(host);
  if (dotted) return dotted[1];

  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(host);
  if (!hex) return null;
  const hi = parseInt(hex[1], 16);
  const lo = parseInt(hex[2], 16);
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
}

export function isPrivateIP(hostname: string): boolean {
  // `new URL()` 对 IPv6 保留方括号（"[::1]"），而规则写的是裸地址。
  const host = unwrapMappedIPv4(hostname.replace(/^\[|\]$/g, '')) ?? hostname.replace(/^\[|\]$/g, '');
  return PRIVATE_IP_RANGES.some(pattern => pattern.test(host));
}

/**
 * 检查端口是否在允许列表中
 */
export function isAllowedPort(port: string | null): boolean {
  if (!port) return true; // 默认端口 (80/443) 是允许的
  const portNum = parseInt(port, 10);
  return ALLOWED_PORTS.includes(portNum);
}

/**
 * 检查协议是否安全
 */
export function isSecureProtocol(protocol: string): boolean {
  return protocol === 'https:';
}

/**
 * 验证 URL 是否安全
 */
export function validateUrlSecurity(urlString: string, requireHttps: boolean = false): SecurityValidationResult {
  const warnings: string[] = [];
  
  // 基本格式验证
  if (!urlString || typeof urlString !== 'string') {
    return { valid: false, error: 'URL 不能为空', warnings };
  }

  let url: URL;
  try {
    url = new URL(urlString);
  } catch {
    return { valid: false, error: '无效的 URL 格式', warnings };
  }

  // 协议检查
  if (!['http:', 'https:'].includes(url.protocol)) {
    return { valid: false, error: '仅支持 HTTP/HTTPS 协议', warnings };
  }

  if (requireHttps && url.protocol !== 'https:') {
    return { valid: false, error: 'WebHook URL 必须使用 HTTPS 协议', warnings };
  }

  if (url.protocol === 'http:') {
    warnings.push('建议使用 HTTPS 协议以确保数据传输安全');
  }

  // 私有 IP 检查
  if (isPrivateIP(url.hostname)) {
    return { 
      valid: false, 
      error: '不允许访问内网地址或私有 IP', 
      warnings 
    };
  }

  // 端口检查
  if (url.port && !isAllowedPort(url.port)) {
    return { 
      valid: false, 
      error: `不允许使用端口 ${url.port}，仅允许 ${ALLOWED_PORTS.join(', ')}`, 
      warnings 
    };
  }

  // 检查常见的内网域名
  const internalDomains = ['internal', 'intranet', 'local', 'corp', 'private'];
  const hostnameLower = url.hostname.toLowerCase();
  if (internalDomains.some(d => hostnameLower.includes(d))) {
    warnings.push('域名可能指向内网地址，请确认');
  }

  return { valid: true, warnings };
}

/**
 * 验证 WebHook URL（强制 HTTPS）
 */
export function validateWebhookUrl(urlString: string): SecurityValidationResult {
  return validateUrlSecurity(urlString, true);
}

/**
 * 验证 HTML 采集 URL
 */
export function validateScraperUrl(urlString: string): SecurityValidationResult {
  return validateUrlSecurity(urlString, false);
}

/**
 * 格式化安全验证结果为用户友好的消息
 */
export function formatSecurityMessage(result: SecurityValidationResult): string {
  if (!result.valid && result.error) {
    return `❌ ${result.error}`;
  }
  if (result.warnings.length > 0) {
    return `⚠️ ${result.warnings.join('; ')}`;
  }
  return '✅ URL 安全验证通过';
}
