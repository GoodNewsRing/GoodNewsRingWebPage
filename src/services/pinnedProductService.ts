const API_BASE_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:58306'}/api`;

export interface PinnedProduct {
  id: number;
  user_id: number;
  product_id: number;
  order: number;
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
}

export const pinnedProductService = new PinnedProductService();
