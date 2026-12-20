import React, { createContext, useContext, useState, useEffect, ReactNode, useRef } from 'react';
import { pinnedProductService, PinnedProduct, PinnedProductDisplay } from '../services/pinnedProductService';
import { useAuth } from './AuthContext';

interface PinnedProductContextType {
  pinnedProducts: PinnedProduct[];
  loading: boolean;
  refreshPinnedProducts: () => Promise<void>;
  pinProduct: (productId: number) => Promise<void>;
  unpinProduct: (productId: number) => Promise<void>;
  checkPinStatus: (productId: number) => Promise<boolean>;
  updatePinnedProductsOrder: (productOrders: { product_id: number; order: number }[]) => Promise<void>;
  updatePinnedProductDisplay: (productId: number, display: PinnedProductDisplay) => Promise<void>;
}

const PinnedProductContext = createContext<PinnedProductContextType | undefined>(undefined);

interface PinnedProductProviderProps {
  children: ReactNode;
}

export const PinnedProductProvider: React.FC<PinnedProductProviderProps> = ({ children }) => {
  const [pinnedProducts, setPinnedProducts] = useState<PinnedProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const refreshTimeoutRef = useRef<number | null>(null);

  // 获取pin的产品列表
  const refreshPinnedProducts = async () => {
    if (!user) {
      setPinnedProducts([]);
      return;
    }

    try {
      setLoading(true);
      const products = await pinnedProductService.getPinnedProducts();
      setPinnedProducts(products);
    } catch (error) {
      console.error('Failed to fetch pinned products:', error);
      setPinnedProducts([]);
    } finally {
      setLoading(false);
    }
  };

  // Pin产品
  const pinProduct = async (productId: number) => {
    try {
      await pinnedProductService.pinProduct(productId);
      await refreshPinnedProducts(); // 刷新列表
    } catch (error) {
      console.error('Failed to pin product:', error);
      throw error;
    }
  };

  // 取消pin产品
  const unpinProduct = async (productId: number) => {
    try {
      await pinnedProductService.unpinProduct(productId);
      await refreshPinnedProducts(); // 刷新列表
    } catch (error) {
      console.error('Failed to unpin product:', error);
      throw error;
    }
  };

  // 检查pin状态
  const checkPinStatus = async (productId: number): Promise<boolean> => {
    try {
      return await pinnedProductService.checkPinStatus(productId);
    } catch (error) {
      console.error('Failed to check pin status:', error);
      return false;
    }
  };

  // 更新pin产品顺序
  const updatePinnedProductsOrder = async (productOrders: { product_id: number; order: number }[]) => {
    try {
      await pinnedProductService.updatePinnedProductsOrder(productOrders);
      await refreshPinnedProducts(); // 刷新列表
    } catch (error) {
      console.error('Failed to update pinned products order:', error);
      throw error;
    }
  };

  // 更新 pin 的展示设置（简称 / 图标 / 颜色）
  const updatePinnedProductDisplay = async (productId: number, display: PinnedProductDisplay) => {
    try {
      await pinnedProductService.updatePinnedProductDisplay(productId, display);
      await refreshPinnedProducts();
    } catch (error) {
      console.error('Failed to update pinned product display:', error);
      throw error;
    }
  };

  // 防抖刷新函数
  const debouncedRefresh = () => {
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
    }
    refreshTimeoutRef.current = setTimeout(() => {
      refreshPinnedProducts();
    }, 300); // 300ms防抖
  };

  // 当用户登录状态变化时，刷新pin列表
  useEffect(() => {
    if (user?.id) {
      debouncedRefresh();
    } else {
      setPinnedProducts([]);
    }

    // 清理定时器
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [user?.id]); // 只监听用户ID变化，避免token刷新时的频繁调用

  const value: PinnedProductContextType = {
    pinnedProducts,
    loading,
    refreshPinnedProducts,
    pinProduct,
    unpinProduct,
    checkPinStatus,
    updatePinnedProductsOrder,
    updatePinnedProductDisplay,
  };

  return (
    <PinnedProductContext.Provider value={value}>
      {children}
    </PinnedProductContext.Provider>
  );
};

export const usePinnedProducts = (): PinnedProductContextType => {
  const context = useContext(PinnedProductContext);
  if (context === undefined) {
    throw new Error('usePinnedProducts must be used within a PinnedProductProvider');
  }
  return context;
};
