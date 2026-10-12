import { describe, expect, test } from 'vitest';
import {
  formatSecurityMessage,
  isAllowedPort,
  isPrivateIP,
  isSecureProtocol,
  validateScraperUrl,
  validateUrlSecurity,
  validateWebhookUrl,
} from './securityValidation';

describe('isPrivateIP', () => {
  test.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.83',
    '169.254.1.1',
    '0.0.0.1',
    'localhost',
    'LOCALHOST',
    '::1',
    '[::1]',
    'fc00::1',
    '[fc00::1]',
    'fe80::1',
    '[fe80::1]',
    '::ffff:127.0.0.1',
    '[::ffff:10.0.0.1]',
    '::FFFF:192.168.0.1',
    '::ffff:7f00:1',
    '[::ffff:a01:101]',
    '::ffff:c0a8:1',
  ])('treats %s as private', (host) => {
    expect(isPrivateIP(host)).toBe(true);
  });

  test.each(['8.8.8.8', '172.15.0.1', '172.32.0.1', '11.0.0.1', 'example.com', '::ffff:8.8.8.8'])(
    'treats %s as public',
    (host) => {
      expect(isPrivateIP(host)).toBe(false);
    },
  );
});

describe('isAllowedPort', () => {
  test('an omitted port is allowed because it means 80 or 443', () => {
    expect(isAllowedPort(null)).toBe(true);
    expect(isAllowedPort('')).toBe(true);
  });

  test.each(['80', '443', '8080', '8443'])('allows %s', (port) => {
    expect(isAllowedPort(port)).toBe(true);
  });

  test.each(['22', '3306', '58306', '0', 'abc'])('rejects %s', (port) => {
    expect(isAllowedPort(port)).toBe(false);
  });
});

describe('isSecureProtocol', () => {
  test('only the https: scheme counts', () => {
    expect(isSecureProtocol('https:')).toBe(true);
    expect(isSecureProtocol('http:')).toBe(false);
    expect(isSecureProtocol('https')).toBe(false);
  });
});

describe('validateUrlSecurity', () => {
  test('rejects empty and non-string input before parsing', () => {
    expect(validateUrlSecurity('')).toEqual({ valid: false, error: 'URL 不能为空', warnings: [] });
    expect(validateUrlSecurity(undefined as unknown as string).error).toBe('URL 不能为空');
  });

  test('rejects a string that is not a URL', () => {
    expect(validateUrlSecurity('not a url')).toEqual({
      valid: false,
      error: '无效的 URL 格式',
      warnings: [],
    });
  });

  test('rejects schemes other than http and https', () => {
    expect(validateUrlSecurity('ftp://files.example.com/a').error).toBe('仅支持 HTTP/HTTPS 协议');
    expect(validateUrlSecurity('javascript:alert(1)').error).toBe('仅支持 HTTP/HTTPS 协议');
  });

  test('a public https URL on an implicit port passes with no warnings', () => {
    expect(validateUrlSecurity('https://hooks.example.com/path?q=1')).toEqual({
      valid: true,
      warnings: [],
    });
  });

  test('plain http is allowed but warned, unless https is required', () => {
    const loose = validateUrlSecurity('http://hooks.example.com/hook');
    expect(loose.valid).toBe(true);
    expect(loose.warnings).toEqual(['建议使用 HTTPS 协议以确保数据传输安全']);

    expect(validateUrlSecurity('http://hooks.example.com/hook', true)).toEqual({
      valid: false,
      error: 'WebHook URL 必须使用 HTTPS 协议',
      warnings: [],
    });
  });

  test('blocks every private and loopback host, including IPv6', () => {
    for (const url of [
      'https://127.0.0.1/admin',
      'https://10.0.0.5/',
      'https://192.168.1.83:443/',
      'https://localhost/secret',
      'http://[::1]/',
      'https://[fc00::1]/admin',
      'http://[::ffff:127.0.0.1]/',
      'https://[::ffff:10.1.1.1]/secret',
    ]) {
      expect(validateUrlSecurity(url).error).toBe('不允许访问内网地址或私有 IP');
    }
  });

  test('blocks disallowed ports and names the port in the error', () => {
    const result = validateUrlSecurity('https://example.com:3306/db');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('不允许使用端口 3306，仅允许 80, 443, 8080, 8443');
  });

  test('allows the extra ports 8080 and 8443', () => {
    expect(validateUrlSecurity('https://example.com:8443/hook').valid).toBe(true);
  });

  test('warns but still accepts hostnames that look internal', () => {
    const result = validateUrlSecurity('https://api.internal.example.com/hook');
    expect(result.valid).toBe(true);
    expect(result.warnings).toEqual(['域名可能指向内网地址，请确认']);
  });

  test('an http URL on an internal-looking host collects both warnings', () => {
    const result = validateUrlSecurity('http://intranet.example.com/');
    expect(result.valid).toBe(true);
    expect(result.warnings).toEqual([
      '建议使用 HTTPS 协议以确保数据传输安全',
      '域名可能指向内网地址，请确认',
    ]);
  });
});

describe('channel wrappers', () => {
  test('webhook validation forces https', () => {
    expect(validateWebhookUrl('http://hooks.example.com/a').valid).toBe(false);
    expect(validateWebhookUrl('https://hooks.example.com/a').valid).toBe(true);
  });

  test('scraper validation allows http', () => {
    expect(validateScraperUrl('http://news.example.com/page').valid).toBe(true);
  });
});

describe('formatSecurityMessage', () => {
  test('prefixes the three outcomes differently', () => {
    expect(formatSecurityMessage({ valid: false, error: '坏了', warnings: ['忽略我'] })).toBe('❌ 坏了');
    expect(formatSecurityMessage({ valid: true, warnings: ['一条', '两条'] })).toBe('⚠️ 一条; 两条');
    expect(formatSecurityMessage({ valid: true, warnings: [] })).toBe('✅ URL 安全验证通过');
  });
});
