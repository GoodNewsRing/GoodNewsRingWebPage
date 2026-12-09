import React, { createContext, useContext, useState, useEffect, ReactNode, useRef } from 'react';
import { message } from 'antd';
import i18n from '../i18n';
import { API_URL } from '../config/api';
import { isTokenExpired, parseJWT } from '../utils/jwt';
import { notifyTokenChange as notifyTokenChangeShared } from '../utils/tokenEvents';

interface User {
  id: number;
  username: string;
  email: string;
  avatar?: string;
  githubId?: string;
  is_admin?: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (token: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// 全局刷新标志，防止多个AuthContext实例同时刷新
let globalIsRefreshing = false;
let globalRefreshPromise: Promise<boolean> | null = null;

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const refreshTimeoutRef = useRef<number | null>(null);
  const isRefreshingRef = useRef(false);
  const refreshCountRef = useRef(0); // 刷新计数器，用于检测异常循环

  useEffect(() => {
    // 检查本地存储的token
    const token = localStorage.getItem('token');
    if (token) {
      // 检查token是否已过期
      if (isTokenExpired(token)) {
        localStorage.removeItem('token');
        setLoading(false);
      } else {
        // 验证token并获取用户信息
        fetchUserInfo(token);
        // 设置自动刷新
        scheduleTokenRefresh(token);
      }
    } else {
      setLoading(false);
    }

    // 清理定时器
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, []);

  const fetchUserInfo = async (token: string) => {
    try {
      const response = await fetch(`${API_URL}/user`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const userData = await response.json();
        setUser(userData.user);
      } else {
        // Token无效，清除本地存储
        localStorage.removeItem('token');
      }
    } catch (error) {
      console.error('获取用户信息失败:', error);
      localStorage.removeItem('token');
    } finally {
      setLoading(false);
    }
  };

  const login = async (token: string) => {
    localStorage.setItem('token', token);
    // 浏览器原生不会把本页写入的 localStorage 广播给本页；大屏等其它标签页
    // 需要知道登录状态变了，这里显式补发一个 storage 事件。
    notifyTokenChangeShared(token);
    await fetchUserInfo(token);
    // 设置自动刷新
    scheduleTokenRefresh(token);
    message.success(i18n.t('common.loginSuccess', 'Login successful!'));
  };

  const logout = () => {
    // 清除定时器
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
    }
    localStorage.removeItem('token');
    notifyTokenChangeShared(null);
    setUser(null);
    message.success(i18n.t('common.logoutSuccess', 'Logged out'));
  };

  // 刷新JWT token
  const refreshToken = async (): Promise<boolean> => {
    // 检测异常循环：1分钟内刷新超过5次
    refreshCountRef.current++;
    
    // 每分钟重置计数器
    setTimeout(() => {
      refreshCountRef.current = Math.max(0, refreshCountRef.current - 1);
    }, 60000);

    if (refreshCountRef.current > 5) {
      console.error('⚠️ Token refresh loop detected! Stopping auto-refresh.');
      message.error(i18n.t('common.tokenRefreshError', 'Token refresh error, please sign in again'));
      logout();
      return false;
    }

    // 如果已经在刷新中，返回现有的Promise
    if (globalIsRefreshing && globalRefreshPromise) {
      console.log('Token refresh already in progress, waiting...');
      return globalRefreshPromise;
    }

    // 防止本地实例重复刷新
    if (isRefreshingRef.current) {
      console.log('Local instance already refreshing');
      return false;
    }

    const currentToken = localStorage.getItem('token');
    if (!currentToken) {
      return false;
    }

    // 设置刷新标志
    isRefreshingRef.current = true;
    globalIsRefreshing = true;

    // 创建刷新Promise
    globalRefreshPromise = (async () => {
      try {
        const response = await fetch(`${API_URL}/auth/refresh`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${currentToken}`,
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          const data = await response.json();
          const newToken = data.token;

          // 更新本地存储
          localStorage.setItem('token', newToken);

          // 只有当用户信息真的发生变化时才更新状态，避免不必要的重渲染
          if (data.user) {
            setUser(prevUser => {
              // 比较关键字段，避免不必要的更新
              if (JSON.stringify(prevUser) !== JSON.stringify(data.user)) {
                return data.user;
              }
              return prevUser;
            });
          }

          // 重新设置自动刷新
          scheduleTokenRefresh(newToken);

          return true;
        } else {
          // 刷新失败，清除token并跳转登录
          console.error('Token refresh failed with status:', response.status);
          localStorage.removeItem('token');
          setUser(null);
          setTimeout(() => {
            window.location.href = '/login';
          }, 100);
          return false;
        }
      } catch (error) {
        console.error('Token refresh error:', error);
        localStorage.removeItem('token');
        setUser(null);
        setTimeout(() => {
          window.location.href = '/login';
        }, 100);
        return false;
      } finally {
        isRefreshingRef.current = false;
        globalIsRefreshing = false;
        globalRefreshPromise = null;
      }
    })();

    return globalRefreshPromise;
  };

  // 安排token自动刷新
  const scheduleTokenRefresh = (token: string) => {
    // 清除之前的定时器
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
      refreshTimeoutRef.current = null;
    }

    try {
      const payload = parseJWT(token);
      if (!payload || !payload.exp) {
        console.error('Invalid token payload, cannot schedule refresh');
        return;
      }

      const expirationTime = payload.exp * 1000; // 转换为毫秒
      const now = Date.now();
      const timeUntilExpiry = expirationTime - now;

      // 如果token已经过期，不设置刷新
      if (timeUntilExpiry <= 0) {
        console.warn('Token already expired, not scheduling refresh');
        return;
      }

      // 提前5分钟刷新，但至少要等待1分钟
      const refreshBuffer = 5 * 60 * 1000; // 5分钟
      const minWaitTime = 60 * 1000; // 1分钟
      // setTimeout的最大值是32位有符号整数：2^31-1 = 2147483647ms (约24.8天)
      const MAX_TIMEOUT = 2147483647; // 约24.8天
      let refreshDelay = timeUntilExpiry - refreshBuffer;

      // 确保至少等待1分钟再刷新
      if (refreshDelay < minWaitTime) {
        refreshDelay = Math.max(minWaitTime, timeUntilExpiry - 60000); // 至少在过期前1分钟刷新
      }

      // 🔥 关键修复：限制refreshDelay不超过setTimeout的最大值
      if (refreshDelay > MAX_TIMEOUT) {
        console.warn(`Token refresh delay exceeds setTimeout max, capping to 24 days`);
        refreshDelay = MAX_TIMEOUT - 60000; // 设置为24天减1分钟，确保安全
      }

      // 如果延迟时间太短（小于10秒），可能存在问题
      if (refreshDelay < 10000) {
        console.warn(`Token refresh delay is very short (${Math.round(refreshDelay / 1000)}s), token may be expiring soon`);
      }

      const timerId = window.setTimeout(() => {
        console.log('Executing scheduled token refresh');
        refreshToken();
      }, refreshDelay);
      
      refreshTimeoutRef.current = timerId;
    } catch (error) {
      console.error('Failed to schedule token refresh:', error);
    }
  };

  const value: AuthContextType = {
    user,
    loading,
    login,
    logout,
    refreshToken,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
