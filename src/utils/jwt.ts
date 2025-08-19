/**
 * JWT工具函数
 */

interface JWTPayload {
  user_id: number;
  username: string;
  exp: number;
  iat: number;
  nbf: number;
}

/**
 * 解析JWT token
 * @param token JWT token字符串
 * @returns 解析后的payload或null
 */
export function parseJWT(token: string): JWTPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const payload = parts[1];
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded);
  } catch (error) {
    console.error('Failed to parse JWT:', error);
    return null;
  }
}

/**
 * 检查token是否即将过期
 * @param token JWT token字符串
 * @param bufferMinutes 提前多少分钟算作即将过期，默认5分钟
 * @returns 是否即将过期
 */
export function isTokenExpiringSoon(token: string, bufferMinutes: number = 5): boolean {
  const payload = parseJWT(token);
  if (!payload || !payload.exp) {
    return true;
  }

  const expirationTime = payload.exp * 1000; // 转换为毫秒
  const bufferTime = bufferMinutes * 60 * 1000; // 转换为毫秒
  const now = Date.now();

  return (expirationTime - now) <= bufferTime;
}

/**
 * 检查token是否已过期
 * @param token JWT token字符串
 * @returns 是否已过期
 */
export function isTokenExpired(token: string): boolean {
  const payload = parseJWT(token);
  if (!payload || !payload.exp) {
    return true;
  }

  const expirationTime = payload.exp * 1000; // 转换为毫秒
  const now = Date.now();

  return now >= expirationTime;
}

/**
 * 获取token的剩余有效时间（毫秒）
 * @param token JWT token字符串
 * @returns 剩余时间（毫秒），如果已过期返回0
 */
export function getTokenRemainingTime(token: string): number {
  const payload = parseJWT(token);
  if (!payload || !payload.exp) {
    return 0;
  }

  const expirationTime = payload.exp * 1000; // 转换为毫秒
  const now = Date.now();
  const remaining = expirationTime - now;

  return remaining > 0 ? remaining : 0;
}
