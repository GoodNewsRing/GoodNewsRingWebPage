import axios from 'axios';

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

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      // Token过期或无效，清除本地存储并跳转到登录页
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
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
