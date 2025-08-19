import api from './api';

// 产品大屏用户设置接口
export interface ProductDashboardUserSettings {
  id: number;
  user_id: number;
  product_id: number;
  voice_enabled: boolean;
  voice_type: string;
  voice_speed: number;
  voice_volume: number;
  theme_id: string;
  auto_refresh: boolean;
  refresh_interval: number;
  notification_enabled: boolean;
  created_at: string;
  updated_at: string;
}

// 更新设置请求接口
export interface UpdateProductDashboardUserSettingsRequest {
  voice_enabled?: boolean;
  voice_type?: string;
  voice_speed?: number;
  voice_volume?: number;
  theme_id?: string;
  auto_refresh?: boolean;
  refresh_interval?: number;
  notification_enabled?: boolean;
}

class ProductDashboardUserSettingsService {
  /**
   * 获取用户在指定产品的大屏设置
   */
  async getUserSettings(productId: number): Promise<ProductDashboardUserSettings> {
    const response = await api.get(`/products/${productId}/dashboard/settings`);
    return response.data;
  }

  /**
   * 更新用户在指定产品的大屏设置
   */
  async updateUserSettings(
    productId: number,
    settings: UpdateProductDashboardUserSettingsRequest
  ): Promise<ProductDashboardUserSettings> {
    const response = await api.put(`/products/${productId}/dashboard/settings`, settings);
    return response.data;
  }

  /**
   * 重置用户在指定产品的大屏设置为默认值
   */
  async resetUserSettings(productId: number): Promise<ProductDashboardUserSettings> {
    const response = await api.post(`/products/${productId}/dashboard/settings/reset`);
    return response.data;
  }

  /**
   * 批量更新语音设置
   */
  async updateVoiceSettings(
    productId: number,
    voiceSettings: {
      voice_enabled?: boolean;
      voice_type?: string;
      voice_speed?: number;
      voice_volume?: number;
    }
  ): Promise<ProductDashboardUserSettings> {
    return this.updateUserSettings(productId, voiceSettings);
  }

  /**
   * 更新主题设置
   */
  async updateThemeSettings(
    productId: number,
    themeId: string
  ): Promise<ProductDashboardUserSettings> {
    return this.updateUserSettings(productId, { theme_id: themeId });
  }

  /**
   * 更新显示设置
   */
  async updateDisplaySettings(
    productId: number,
    displaySettings: {
      auto_refresh?: boolean;
      refresh_interval?: number;
    }
  ): Promise<ProductDashboardUserSettings> {
    return this.updateUserSettings(productId, displaySettings);
  }

  /**
   * 更新通知设置
   */
  async updateNotificationSettings(
    productId: number,
    notificationEnabled: boolean
  ): Promise<ProductDashboardUserSettings> {
    return this.updateUserSettings(productId, { notification_enabled: notificationEnabled });
  }
}

export const productDashboardUserSettingsService = new ProductDashboardUserSettingsService();
export default productDashboardUserSettingsService;
