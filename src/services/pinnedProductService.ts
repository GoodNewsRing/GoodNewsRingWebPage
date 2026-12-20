const API_BASE_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:58306'}/api`;

export interface PinnedProduct {
  id: number;
  user_id: number;
  product_id: number;
  order: number;
  /** 顶栏显示用的简短名称，空则回落产品名 */
  alias?: string;
  /** 顶栏图标 key（见 components/PinIconPicker 的 PIN_ICON_OPTIONS），空则用默认产品图标 */
  icon?: string;
  /** 图标主题色，空则用主题主色 */
  color?: string;
  created_at: string;
  updated_at: string;
  product: {
    id: number;
    name: string;
    description: string;
    github_repo?: string;
    created_at: string;
    owner_id: number;
  };
}

/** pin 展示设置：三项都是可选覆盖值，传空表示回落到默认 */
export interface PinnedProductDisplay {
  alias: string;
  icon: string;
  color: string;
}

export interface ProductOrderUpdate {
  product_id: number;
  order: number;
}

class PinnedProductService {
  private getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    };
  }

  // 获取用户pin的产品列表
  async getPinnedProducts(): Promise<PinnedProduct[]> {
    const response = await fetch(`${API_BASE_URL}/pinned-products`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error('Failed to fetch pinned products');
    }

    const data = await response.json();
    return data.pinned_products || [];
  }

  // Pin一个产品
  async pinProduct(productId: number): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/products/${productId}/pin`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to pin product');
    }
  }

  // 取消pin一个产品
  async unpinProduct(productId: number): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/products/${productId}/pin`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to unpin product');
    }
  }

  // 检查产品是否被pin
  async checkPinStatus(productId: number): Promise<boolean> {
    const response = await fetch(`${API_BASE_URL}/products/${productId}/pin-status`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error('Failed to check pin status');
    }

    const data = await response.json();
    return data.is_pinned;
  }

  // 更新pin产品的顺序
  async updatePinnedProductsOrder(productOrders: ProductOrderUpdate[]): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/pinned-products/order`, {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ product_orders: productOrders }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to update order');
    }
  }

  // 更新 pin 的展示设置（简称 / 图标 / 颜色）。只影响当前用户自己的 pin。
  async updatePinnedProductDisplay(productId: number, display: PinnedProductDisplay): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/pinned-products/${productId}/display`, {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(display),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: '' }));
      throw new Error(error.error || 'Failed to update pin display');
    }
  }
}

export const pinnedProductService = new PinnedProductService();
