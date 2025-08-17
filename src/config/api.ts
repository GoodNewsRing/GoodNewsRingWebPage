// API配置文件
// 统一管理所有API相关的配置

// 直接使用环境变量，这样Vite可以在构建时正确替换
// 默认使用本地环境，避免意外请求生产环境
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:58306';
export const API_URL = `${API_BASE_URL}/api`;
export const WS_BASE_URL = API_BASE_URL.replace('http://', 'ws://').replace('https://', 'wss://');

// 获取API基础URL（保持向后兼容）
export const getApiBaseUrl = (): string => {
  return API_BASE_URL;
};

// 获取API完整URL（保持向后兼容）
export const getApiUrl = (): string => {
  return API_URL;
};

// 获取WebSocket URL（保持向后兼容）
export const getWsUrl = (): string => {
  return WS_BASE_URL;
};

// 创建标准的fetch配置
export const createFetchConfig = (options: RequestInit = {}): RequestInit => {
  const token = localStorage.getItem('token');
  
  return {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` }),
      ...options.headers,
    },
  };
};

// 标准的API调用函数
export const apiCall = async (endpoint: string, options: RequestInit = {}): Promise<Response> => {
  const url = `${API_URL}${endpoint}`;
  const config = createFetchConfig(options);

  const response = await fetch(url, config);

  // 处理401错误
  if (response.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }

  return response;
};

// 便捷的API调用函数
export const apiGet = async (endpoint: string): Promise<Response> => {
  return apiCall(endpoint, { method: 'GET' });
};

export const apiPost = async (endpoint: string, data?: any): Promise<Response> => {
  return apiCall(endpoint, {
    method: 'POST',
    body: data ? JSON.stringify(data) : undefined,
  });
};

export const apiPut = async (endpoint: string, data?: any): Promise<Response> => {
  return apiCall(endpoint, {
    method: 'PUT',
    body: data ? JSON.stringify(data) : undefined,
  });
};

export const apiDelete = async (endpoint: string): Promise<Response> => {
  return apiCall(endpoint, { method: 'DELETE' });
};
