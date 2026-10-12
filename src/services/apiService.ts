// 这些接口的响应结构由后端决定，调用方各自收窄。保持 any 与拆分前的推断一致。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Payload = any;

interface ApiClient {
  get(url: string): Promise<{ data: Payload }>;
  post(url: string, body?: Payload): Promise<{ data: Payload }>;
  put(url: string, body?: Payload): Promise<{ data: Payload }>;
  delete(url: string): Promise<{ data: Payload }>;
}

const body = (response: { data: Payload }): Payload => response.data;

/**
 * 全部接口路径集中在这里。只依赖 get/post/put/delete，
 * 所以测试可以不碰 axios 实例和拦截器。
 */
export function createApiService(api: ApiClient) {
  return {
    // 获取产品指标历史数据
    async getProductMetricsHistory(productId: number, days: number = 7) {
      return body(await api.get(`/products/${productId}/metrics/history?days=${days}`));
    },

    // 获取单个指标历史数据
    async getMetricHistory(metricId: number, days: number = 7) {
      return body(await api.get(`/metrics/${metricId}/history?days=${days}`));
    },

    // 同步GitHub数据
    async syncGitHubData(metricId: number) {
      return body(await api.post(`/metrics/${metricId}/sync-github`));
    },

    // 获取产品最近事件
    async getProductRecentEvents(productId: number, limit: number = 20) {
      return body(await api.get(`/screen-events/products/${productId}/recent?limit=${limit}`));
    },

    // 获取产品未读事件
    async getProductUnreadEvents(productId: number) {
      return body(await api.get(`/screen-events/products/${productId}/unread`));
    },

    // 标记事件为已读
    async markEventAsRead(eventId: number) {
      return body(await api.put(`/screen-events/${eventId}/read`));
    },

    // 标记所有事件为已读
    async markAllEventsAsRead(productId: number) {
      return body(await api.put(`/screen-events/products/${productId}/read-all`));
    },

    // 产品团队管理相关API
    // 获取产品成员列表
    async getProductMembers(productId: number) {
      return body(await api.get(`/products/${productId}/members`));
    },

    // 邀请成员加入产品
    async inviteProductMember(productId: number, inviteeEmail: string, role: string, message?: string) {
      return body(await api.post(`/products/${productId}/invitations`, {
        invitee_email: inviteeEmail,
        role,
        message,
      }));
    },

    // 移除产品成员
    async removeProductMember(productId: number, memberId: number) {
      return body(await api.delete(`/products/${productId}/members/${memberId}`));
    },

    // 获取产品邀请列表
    async getProductInvitations(productId: number) {
      return body(await api.get(`/products/${productId}/invitations`));
    },

    // 取消邀请
    async cancelInvitation(invitationId: number) {
      return body(await api.delete(`/invitations/${invitationId}`));
    },

    // 根据UUID获取邀请详情
    async getInvitationByUUID(uuid: string) {
      return body(await api.get(`/invitations/${uuid}`));
    },

    // 接受邀请
    async acceptInvitation(uuid: string) {
      return body(await api.post(`/invitations/${uuid}/accept`));
    },

    // 拒绝邀请
    async rejectInvitation(uuid: string) {
      return body(await api.post(`/invitations/${uuid}/reject`));
    },

    // 消息相关API
    // 获取用户消息列表
    async getUserMessages(page: number = 1, pageSize: number = 20, status?: string) {
      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
      });
      if (status) {
        params.append('status', status);
      }
      return body(await api.get(`/messages?${params.toString()}`));
    },

    // 获取未读消息数量
    async getUnreadMessageCount() {
      return body(await api.get('/messages/unread-count'));
    },

    // 获取消息详情
    async getMessageById(messageId: number) {
      return body(await api.get(`/messages/${messageId}`));
    },

    // 标记消息为已读
    async markMessageAsRead(messageId: number) {
      return body(await api.put(`/messages/${messageId}/read`));
    },

    // 标记所有消息为已读
    async markAllMessagesAsRead() {
      return body(await api.put('/messages/read-all'));
    },

    // 删除消息
    async deleteMessage(messageId: number) {
      return body(await api.delete(`/messages/${messageId}`));
    },
  };
}
