import axios from 'axios';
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

// 用于防止多个请求同时刷新token
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: any) => void;
  reject: (reason?: any) => void;
}> = [];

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

// 处理队列中的请求
const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(token);
    }
  });

  failedQueue = [];
};

// 刷新token的函数
const refreshToken = async (): Promise<string | null> => {
  const currentToken = localStorage.getItem('token');
  if (!currentToken) {
    return null;
  }

  try {
    const response = await axios.post(`${getApiBaseUrl()}/auth/refresh`, {}, {
      headers: {
        'Authorization': `Bearer ${currentToken}`,
      },
      // 设置较短的超时时间，避免长时间等待
      timeout: 5000,
    });

    if (response.data && response.data.token) {
      const newToken = response.data.token;
      localStorage.setItem('token', newToken);
      return newToken;
    }
    return null;
  } catch (error) {
    console.error('Token refresh failed:', error);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    return null;
  }
};

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // 如果正在刷新token，将请求加入队列
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers['Authorization'] = `Bearer ${token}`;
          return api(originalRequest);
        }).catch(err => {
          return Promise.reject(err);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const newToken = await refreshToken();

        if (newToken) {
          // 刷新成功，处理队列中的请求
          processQueue(null, newToken);
          originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
          isRefreshing = false;
          return api(originalRequest);
        } else {
          // 刷新失败，清除token并跳转登录
          isRefreshing = false;
          processQueue(new Error('Token refresh failed'), null);
          // 使用setTimeout避免在异步流程中直接跳转
          setTimeout(() => {
            window.location.href = '/login';
          }, 100);
          return Promise.reject(error);
        }
      } catch (refreshError) {
        isRefreshing = false;
        processQueue(refreshError, null);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        // 使用setTimeout避免在异步流程中直接跳转
        setTimeout(() => {
          window.location.href = '/login';
        }, 100);
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// API服务函数
export const apiService = {
  // 获取产品指标历史数据
  async getProductMetricsHistory(productId: number, days: number = 7) {
    const response = await api.get(`/products/${productId}/metrics/history?days=${days}`);
    return response.data;
  },

  // 获取单个指标历史数据
  async getMetricHistory(metricId: number, days: number = 7) {
    const response = await api.get(`/metrics/${metricId}/history?days=${days}`);
    return response.data;
  },

  // 同步GitHub数据
  async syncGitHubData(metricId: number) {
    const response = await api.post(`/metrics/${metricId}/sync-github`);
    return response.data;
  },

  // 获取产品最近事件
  async getProductRecentEvents(productId: number, limit: number = 20) {
    const response = await api.get(`/screen-events/products/${productId}/recent?limit=${limit}`);
    return response.data;
  },

  // 获取产品未读事件
  async getProductUnreadEvents(productId: number) {
    const response = await api.get(`/screen-events/products/${productId}/unread`);
    return response.data;
  },

  // 标记事件为已读
  async markEventAsRead(eventId: number) {
    const response = await api.put(`/screen-events/${eventId}/read`);
    return response.data;
  },

  // 标记所有事件为已读
  async markAllEventsAsRead(productId: number) {
    const response = await api.put(`/screen-events/products/${productId}/read-all`);
    return response.data;
  },

  // 产品团队管理相关API
  // 获取产品成员列表
  async getProductMembers(productId: number) {
    const response = await api.get(`/products/${productId}/members`);
    return response.data;
  },

  // 邀请成员加入产品
  async inviteProductMember(productId: number, inviteeEmail: string, role: string, message?: string) {
    const response = await api.post(`/products/${productId}/invitations`, {
      invitee_email: inviteeEmail,
      role,
      message
    });
    return response.data;
  },

  // 移除产品成员
  async removeProductMember(productId: number, memberId: number) {
    const response = await api.delete(`/products/${productId}/members/${memberId}`);
    return response.data;
  },

  // 获取产品邀请列表
  async getProductInvitations(productId: number) {
    const response = await api.get(`/products/${productId}/invitations`);
    return response.data;
  },

  // 取消邀请
  async cancelInvitation(invitationId: number) {
    const response = await api.delete(`/invitations/${invitationId}`);
    return response.data;
  },

  // 根据UUID获取邀请详情
  async getInvitationByUUID(uuid: string) {
    const response = await api.get(`/invitations/${uuid}`);
    return response.data;
  },

  // 接受邀请
  async acceptInvitation(uuid: string) {
    const response = await api.post(`/invitations/${uuid}/accept`);
    return response.data;
  },

  // 拒绝邀请
  async rejectInvitation(uuid: string) {
    const response = await api.post(`/invitations/${uuid}/reject`);
    return response.data;
  },

  // 消息相关API
  // 获取用户消息列表
  async getUserMessages(page: number = 1, pageSize: number = 20, status?: string) {
    const params = new URLSearchParams({
      page: page.toString(),
      page_size: pageSize.toString()
    });
    if (status) {
      params.append('status', status);
    }
    const response = await api.get(`/messages?${params.toString()}`);
    return response.data;
  },

  // 获取未读消息数量
  async getUnreadMessageCount() {
    const response = await api.get('/messages/unread-count');
    return response.data;
  },

  // 获取消息详情
  async getMessageById(messageId: number) {
    const response = await api.get(`/messages/${messageId}`);
    return response.data;
  },

  // 标记消息为已读
  async markMessageAsRead(messageId: number) {
    const response = await api.put(`/messages/${messageId}/read`);
    return response.data;
  },

  // 标记所有消息为已读
  async markAllMessagesAsRead() {
    const response = await api.put('/messages/read-all');
    return response.data;
  },

  // 删除消息
  async deleteMessage(messageId: number) {
    const response = await api.delete(`/messages/${messageId}`);
    return response.data;
  }
};

export default api;
