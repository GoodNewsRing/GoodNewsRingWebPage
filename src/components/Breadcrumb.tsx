import React, { useState, useEffect } from 'react';
import { Breadcrumb as AntBreadcrumb } from 'antd';
import { HomeOutlined, AppstoreOutlined, DashboardOutlined, EditOutlined, PlusOutlined, BarChartOutlined, BellOutlined, SettingOutlined, UserOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '../config/api';
import './Breadcrumb.css';

interface BreadcrumbItem {
  title: React.ReactNode;
  href?: string;
  path?: string;
  onClick?: () => void;
}

interface Product {
  id: number;
  name: string;
}

interface Metric {
  id: number;
  name: string;
  product?: Product;
}

interface CustomBreadcrumbProps {
  items?: BreadcrumbItem[];
}

const CustomBreadcrumb: React.FC<CustomBreadcrumbProps> = ({ items }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [metric, setMetric] = useState<Metric | null>(null);


  // 获取产品信息
  const fetchProduct = async (productId: string) => {
    try {
      const token = localStorage.getItem('token');
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${productId}`, {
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

  // 获取指标信息
  const fetchMetric = async (metricId: string) => {
    try {
      const token = localStorage.getItem('token');
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/metrics/${metricId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setMetric(data.metric);
        // 如果指标有产品信息，也设置产品信息
        if (data.metric.product) {
          setProduct(data.metric.product);
        }
      }
    } catch (error) {
      console.error('获取指标信息失败:', error);
    }
  };

  // 当路由参数中有产品ID或指标ID时，获取相关信息
  useEffect(() => {
    const productId = params.id || params.productId;
    const metricId = params.metricId;

    // 重置状态
    setProduct(null);
    setMetric(null);

    if (metricId && metricId !== 'create') {
      // 如果有指标ID，获取指标信息（会同时获取产品信息）
      fetchMetric(metricId);
    } else if (productId && productId !== 'create') {
      // 如果只有产品ID，获取产品信息
      fetchProduct(productId);
    }
  }, [params.id, params.productId, params.metricId]);

  // 生成面包屑项目
  const generateBreadcrumbItems = (): BreadcrumbItem[] => {
    const items: BreadcrumbItem[] = [];
    const pathname = location.pathname;

    // 首页
    items.push({
      title: (
        <span className="breadcrumb-item">
          <HomeOutlined />
          <span>{t('breadcrumb.home')}</span>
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
      // 产品列表
      items.push({
        title: (
          <span className="breadcrumb-item">
            <AppstoreOutlined />
            <span>{t('breadcrumb.products')}</span>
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
              <span>{t('breadcrumb.createProduct')}</span>
            </span>
          ),
        });
      } else if (params.id || params.productId) {
        // 产品相关页面
        const productName = product?.name || `${t('breadcrumb.product')} ${params.id || params.productId}`;
        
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
                <span>{t('breadcrumb.edit')}</span>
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
                <span>{t('breadcrumb.dashboard')}</span>
              </span>
            ),
          });
        } else if (pathname === `/products/${params.id}/metrics`) {
          // 指标管理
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
                <BarChartOutlined />
                <span>{t('breadcrumb.metrics')}</span>
              </span>
            ),
          });
        } else if (pathname === `/products/${params.id}/team`) {
          // 团队管理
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
                <UserOutlined />
                <span>{t('breadcrumb.team')}</span>
              </span>
            ),
          });
        } else if (pathname === `/products/${params.id}/metrics/create`) {
          // 创建指标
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
                <BarChartOutlined />
                <span>{t('breadcrumb.metrics')}</span>
              </span>
            ),
            onClick: () => navigate(`/products/${params.id}/metrics`),
          });
          items.push({
            title: (
              <span className="breadcrumb-item">
                <PlusOutlined />
                <span>{t('breadcrumb.createMetric')}</span>
              </span>
            ),
          });
        } else if (params.metricId && pathname.includes('/metrics/')) {
          // 指标相关页面
          const metricName = metric?.name || `${t('breadcrumb.metric')} ${params.metricId}`;

          // 添加产品名称
          items.push({
            title: (
              <span className="breadcrumb-item">
                <span>{productName}</span>
              </span>
            ),
            onClick: () => navigate(`/products/${params.id}`),
          });

          // 添加指标管理
          items.push({
            title: (
              <span className="breadcrumb-item">
                <BarChartOutlined />
                <span>{t('breadcrumb.metrics')}</span>
              </span>
            ),
            onClick: () => navigate(`/products/${params.id}/metrics`),
          });

          if (pathname === `/products/${params.id}/metrics/${params.metricId}`) {
            // 指标详情
            items.push({
              title: (
                <span className="breadcrumb-item">
                  <span>{metricName}</span>
                </span>
              ),
            });
          } else if (pathname === `/products/${params.id}/metrics/${params.metricId}/edit`) {
            // 编辑指标
            items.push({
              title: (
                <span className="breadcrumb-item">
                  <span>{metricName}</span>
                </span>
              ),
              onClick: () => navigate(`/products/${params.id}/metrics/${params.metricId}`),
            });
            items.push({
              title: (
                <span className="breadcrumb-item">
                  <EditOutlined />
                  <span>{t('breadcrumb.editMetric')}</span>
                </span>
              ),
            });
          } else if (pathname === `/products/${params.id}/metrics/${params.metricId}/alerts`) {
            // 提醒配置
            items.push({
              title: (
                <span className="breadcrumb-item">
                  <span>{metricName}</span>
                </span>
              ),
              onClick: () => navigate(`/products/${params.id}/metrics/${params.metricId}`),
            });
            items.push({
              title: (
                <span className="breadcrumb-item">
                  <BellOutlined />
                  <span>{t('breadcrumb.alerts')}</span>
                </span>
              ),
            });
          } else if (pathname === `/products/${params.id}/metrics/${params.metricId}/alerts/create`) {
            // 创建提醒
            items.push({
              title: (
                <span className="breadcrumb-item">
                  <span>{metricName}</span>
                </span>
              ),
              onClick: () => navigate(`/products/${params.id}/metrics/${params.metricId}`),
            });
            items.push({
              title: (
                <span className="breadcrumb-item">
                  <BellOutlined />
                  <span>{t('breadcrumb.alerts')}</span>
                </span>
              ),
              onClick: () => navigate(`/products/${params.id}/metrics/${params.metricId}/alerts`),
            });
            items.push({
              title: (
                <span className="breadcrumb-item">
                  <PlusOutlined />
                  <span>{t('breadcrumb.createAlert')}</span>
                </span>
              ),
            });
          }
        }
      }
    }

    // 管理员页面
    if (pathname.startsWith('/admin')) {
      // 管理员
      items.push({
        title: (
          <span className="breadcrumb-item">
            <SettingOutlined />
            <span>{t('breadcrumb.admin')}</span>
          </span>
        ),
        onClick: () => navigate('/admin'),
      });

      if (pathname === '/admin/users') {
        // 用户管理
        items.push({
          title: (
            <span className="breadcrumb-item">
              <UserOutlined />
              <span>{t('breadcrumb.users')}</span>
            </span>
          ),
        });
      } else if (pathname === '/admin/scheduled-tasks') {
        // 定时任务管理
        items.push({
          title: (
            <span className="breadcrumb-item">
              <ClockCircleOutlined />
              <span>{t('breadcrumb.scheduledTasks')}</span>
            </span>
          ),
        });
      } else if (pathname.startsWith('/admin/scheduled-tasks/') && params.taskId) {
        // 定时任务详情
        items.push({
          title: (
            <span className="breadcrumb-item">
              <ClockCircleOutlined />
              <span>{t('breadcrumb.scheduledTasks')}</span>
            </span>
          ),
          onClick: () => navigate('/admin/scheduled-tasks'),
        });
        // 这里任务名称会在手动模式下传入
      }
    }

    return items;
  };

  // 如果传入了手动items，使用手动items；否则使用自动生成的
  const finalItems = items || generateBreadcrumbItems();

  // 如果只有首页一个项目，不显示面包屑
  if (finalItems.length <= 1) {
    return null;
  }

  return (
    <div className="custom-breadcrumb">
      <AntBreadcrumb
        items={finalItems.map((item, index) => ({
          title: item.title,
          onClick: item.onClick || (item.path ? () => navigate(item.path!) : undefined),
          className: index === finalItems.length - 1 ? 'breadcrumb-current' : 'breadcrumb-link',
        }))}
        separator=">"
      />
    </div>
  );
};

export default CustomBreadcrumb;
