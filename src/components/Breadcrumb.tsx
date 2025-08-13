import React, { useState, useEffect } from 'react';
import { Breadcrumb as AntBreadcrumb } from 'antd';
import { HomeOutlined, AppstoreOutlined, DashboardOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import './Breadcrumb.css';

interface BreadcrumbItem {
  title: React.ReactNode;
  href?: string;
  onClick?: () => void;
}

interface Product {
  id: number;
  name: string;
}

const CustomBreadcrumb: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const [product, setProduct] = useState<Product | null>(null);


  // 获取产品信息
  const fetchProduct = async (productId: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:58306/api/products/${productId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProduct(data.product);
      }
    } catch (error) {
      console.error('获取产品信息失败:', error);
    }
  };

  // 当路由参数中有产品ID时，获取产品信息
  useEffect(() => {
    const productId = params.id || params.productId;
    if (productId && productId !== 'create') {
      fetchProduct(productId);
    } else {
      setProduct(null);
    }
  }, [params.id, params.productId]);

  // 生成面包屑项目
  const generateBreadcrumbItems = (): BreadcrumbItem[] => {
    const items: BreadcrumbItem[] = [];
    const pathname = location.pathname;

    // 首页
    items.push({
      title: (
        <span className="breadcrumb-item">
          <HomeOutlined />
          <span>首页</span>
        </span>
      ),
      onClick: () => navigate('/dashboard'),
    });

    // 根据路径生成面包屑
    if (pathname === '/dashboard') {
      // 仪表板页面，只显示首页
      return items;
    }

    if (pathname.startsWith('/products')) {
      // 产品管理
      items.push({
        title: (
          <span className="breadcrumb-item">
            <AppstoreOutlined />
            <span>产品管理</span>
          </span>
        ),
        onClick: () => navigate('/products'),
      });

      if (pathname === '/products/create') {
        // 创建产品
        items.push({
          title: (
            <span className="breadcrumb-item">
              <PlusOutlined />
              <span>创建产品</span>
            </span>
          ),
        });
      } else if (params.id || params.productId) {
        // 产品相关页面
        const productName = product?.name || `产品 ${params.id || params.productId}`;
        
        if (pathname === `/products/${params.id}`) {
          // 产品详情
          items.push({
            title: (
              <span className="breadcrumb-item">
                <span>{productName}</span>
              </span>
            ),
          });
        } else if (pathname === `/products/${params.id}/edit`) {
          // 编辑产品
          items.push({
            title: (
              <span className="breadcrumb-item">
                <span>{productName}</span>
              </span>
            ),
            onClick: () => navigate(`/products/${params.id}`),
          });
          items.push({
            title: (
              <span className="breadcrumb-item">
                <EditOutlined />
                <span>编辑</span>
              </span>
            ),
          });
        } else if (pathname === `/products/${params.id}/dashboard`) {
          // 大屏监控
          items.push({
            title: (
              <span className="breadcrumb-item">
                <span>{productName}</span>
              </span>
            ),
            onClick: () => navigate(`/products/${params.id}`),
          });
          items.push({
            title: (
              <span className="breadcrumb-item">
                <DashboardOutlined />
                <span>大屏监控</span>
              </span>
            ),
          });
        }
      }
    }

    return items;
  };

  const breadcrumbItems = generateBreadcrumbItems();

  // 如果只有首页一个项目，不显示面包屑
  if (breadcrumbItems.length <= 1) {
    return null;
  }

  return (
    <div className="custom-breadcrumb">
      <AntBreadcrumb
        items={breadcrumbItems.map((item, index) => ({
          title: item.title,
          onClick: item.onClick,
          className: index === breadcrumbItems.length - 1 ? 'breadcrumb-current' : 'breadcrumb-link',
        }))}
        separator=">"
      />
    </div>
  );
};

export default CustomBreadcrumb;
