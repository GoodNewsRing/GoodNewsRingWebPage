import axios from 'axios';
import { createApiService } from './apiService';
import { createTokenRefresh, RetryableRequest } from './tokenRefresh';
import { notifyTokenChange } from '../utils/tokenEvents';
// import { isTokenExpired } from '../utils/jwt';

// 获取API基础URL
const getApiBaseUrl = () => {
  // 优先使用环境变量，如果没有则使用本地环境默认值
  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:58306';
  return `${baseUrl}/api`;
};

// 导出API基础URL供其他文件使用
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:58306';
export const API_URL = `${API_BASE_URL}/api`;

// 创建axios实例
const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 10000,
  withCredentials: true, // 支持跨域cookie
});

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    // 从localStorage获取token
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

interface RetriedRequest extends RetryableRequest {
  headers: Record<string, string>;
}

// 用当前 token 换一个新的。刷新失败不清除 token，交给 AuthContext 处理登出。
const refreshToken = async (currentToken: string): Promise<string | null> => {
  try {
    const response = await axios.post(`${getApiBaseUrl()}/auth/refresh`, {}, {
      headers: {
        'Authorization': `Bearer ${currentToken}`,
      },
      // 设置较短的超时时间，避免长时间等待
      timeout: 5000,
    });

    return response.data?.token ?? null;
  } catch (error) {
    console.error('Axios interceptor token refresh failed:', error);
    return null;
  }
};

const onTokenExpired = createTokenRefresh<RetriedRequest>({
  readToken: () => localStorage.getItem('token'),
  writeToken: (token) => localStorage.setItem('token', token),
  // 其它标签页（例如大屏）需要知道 token 变了才知道该重连。
  afterWrite: (token) => notifyTokenChange(token),
  refresh: refreshToken,
  replay: (request, token) => {
    request.headers['Authorization'] = `Bearer ${token}`;
    return api(request);
  },
});

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => onTokenExpired(error)
);

// 路由函数与客户端实例分开，测试路径时不必把整个 axios 实例拉起来。
export const apiService = createApiService(api);

export default api;
