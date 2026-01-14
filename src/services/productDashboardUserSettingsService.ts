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
  favorite_themes: string[]; // 收藏的主题ID列表
  auto_refresh: boolean;
  refresh_interval: number;
  notification_enabled: boolean;
  // 背景图片设置
  background_image_url: string;
  background_image_enabled: boolean;
  background_opacity: number;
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
  favorite_themes?: string[]; // 收藏的主题ID列表
  auto_refresh?: boolean;
  refresh_interval?: number;
  notification_enabled?: boolean;
  // 背景图片设置
  background_image_url?: string;
  background_image_enabled?: boolean;
  background_opacity?: number;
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

  /**
   * 更新收藏主题列表
   */
  async updateFavoriteThemes(
    productId: number,
    favoriteThemes: string[]
  ): Promise<ProductDashboardUserSettings> {
    return this.updateUserSettings(productId, { favorite_themes: favoriteThemes });
  }

  /**
   * 上传背景图片
   */
  async uploadBackgroundImage(
    productId: number,
    file: File
  ): Promise<{ url: string; settings: ProductDashboardUserSettings }> {
    const formData = new FormData();
    formData.append('image', file);
    const response = await api.post(`/products/${productId}/dashboard/background-image`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  /**
   * 删除背景图片
   */
  async deleteBackgroundImage(
    productId: number
  ): Promise<{ message: string; settings: ProductDashboardUserSettings }> {
    const response = await api.delete(`/products/${productId}/dashboard/background-image`);
    return response.data;
  }

  /**
   * 更新背景图片设置
   */
  async updateBackgroundSettings(
    productId: number,
    backgroundSettings: {
      background_image_url?: string;
      background_image_enabled?: boolean;
      background_opacity?: number;
    }
  ): Promise<ProductDashboardUserSettings> {
    return this.updateUserSettings(productId, backgroundSettings);
  }
}

export const productDashboardUserSettingsService = new ProductDashboardUserSettingsService();
export default productDashboardUserSettingsService;
