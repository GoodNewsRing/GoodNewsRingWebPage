import React, { createContext, useContext, useState, useEffect, ReactNode, useRef } from 'react';
import { message } from 'antd';
import { API_URL } from '../config/api';
import { isTokenExpired, parseJWT } from '../utils/jwt';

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
    await fetchUserInfo(token);
    // 设置自动刷新
    scheduleTokenRefresh(token);
    message.success('登录成功！');
  };

  const logout = () => {
    // 清除定时器
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
    }
    localStorage.removeItem('token');
    setUser(null);
    message.success('已退出登录');
  };

  // 刷新JWT token
  const refreshToken = async (): Promise<boolean> => {
    if (isRefreshingRef.current) {
      return false;
    }

    const currentToken = localStorage.getItem('token');
    if (!currentToken) {
      return false;
    }

    isRefreshingRef.current = true;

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

        // 更新用户信息
        if (data.user) {
          setUser(data.user);
        }

        // 重新设置自动刷新
        scheduleTokenRefresh(newToken);

        console.log('Token refreshed successfully');
        return true;
      } else {
        // 刷新失败，清除token并跳转登录
        localStorage.removeItem('token');
        setUser(null);
        window.location.href = '/login';
        return false;
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      localStorage.removeItem('token');
      setUser(null);
      window.location.href = '/login';
      return false;
    } finally {
      isRefreshingRef.current = false;
    }
  };

  // 安排token自动刷新
  const scheduleTokenRefresh = (token: string) => {
    // 清除之前的定时器
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
    }

    try {
      const payload = parseJWT(token);
      if (!payload || !payload.exp) {
        console.error('Invalid token payload');
        return;
      }

      const expirationTime = payload.exp * 1000; // 转换为毫秒
      const now = Date.now();
      const timeUntilExpiry = expirationTime - now;

      // 如果token已经过期，不设置刷新
      if (timeUntilExpiry <= 0) {
        console.log('Token already expired, not scheduling refresh');
        return;
      }

      // 提前5分钟刷新，但至少要等待1分钟
      const refreshBuffer = 5 * 60 * 1000; // 5分钟
      const minWaitTime = 60 * 1000; // 1分钟
      let refreshDelay = timeUntilExpiry - refreshBuffer;

      // 确保至少等待1分钟再刷新
      if (refreshDelay < minWaitTime) {
        refreshDelay = Math.max(minWaitTime, timeUntilExpiry - 60000); // 至少在过期前1分钟刷新
      }

      console.log(`Scheduling token refresh in ${Math.round(refreshDelay / 1000)} seconds`);

      refreshTimeoutRef.current = setTimeout(() => {
        console.log('Executing scheduled token refresh');
        refreshToken();
      }, refreshDelay);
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
