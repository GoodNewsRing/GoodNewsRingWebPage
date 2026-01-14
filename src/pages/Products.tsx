import React, { useState, useEffect } from 'react';
import { Card, Button, Typography, Space, Empty, message, Spin, Table, Tag, Tooltip, Radio } from 'antd';
import { PlusOutlined, AppstoreOutlined, DashboardOutlined, EditOutlined, GithubOutlined, UnorderedListOutlined, BarChartOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import GitHubStarIcon from '../components/GitHubStarIcon';
import './Products.css';
import { API_URL } from '../config/api';

const { Title } = Typography;

interface Product {
  id: number;
  name: string;
  description: string;
  github_repo?: string;
  github_stars?: number;
  created_at: string;
  owner_id: number;
}

type ViewType = 'card' | 'list';

const Products: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  // 从LocalStorage读取用户偏好设置
  const getStoredViewType = (): ViewType => {
    const stored = localStorage.getItem('products-view-type');
    return (stored === 'card' || stored === 'list') ? stored : 'card';
  };

  const getStoredPageSize = (): number => {
    const stored = localStorage.getItem('products-page-size');
    const parsed = parseInt(stored || '10');
    return [10, 20, 50, 100].includes(parsed) ? parsed : 10;
  };

  const [viewType, setViewType] = useState<ViewType>(getStoredViewType());
  const [pageSize, setPageSize] = useState<number>(getStoredPageSize());

  // 获取产品列表
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('products.loginRequired'));
        return;
      }

      const response = await fetch(`${API_URL}/products`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProducts(data.products || []);
      } else {
        message.error(t('products.fetchFailed'));
      }
    } catch (error) {
      console.error('获取产品列表失败:', error);
      message.error(t('products.fetchFailed'));
    } finally {
      setLoading(false);
    }
  };

  // 跳转到创建产品页面
  const handleCreateProduct = () => {
    navigate('/products/create');
  };

  // 处理视图类型变化
  const handleViewTypeChange = (newViewType: ViewType) => {
    setViewType(newViewType);
    localStorage.setItem('products-view-type', newViewType);
  };

  // 处理页码大小变化
  const handlePageSizeChange = (_current: number, size: number) => {
    setPageSize(size);
    localStorage.setItem('products-page-size', size.toString());
  };

  // 表格列定义
  const columns = [
    {
      title: t('products.name'),
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: Product) => (
        <div className="product-name-cell">
          <Button
            type="link"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/products/${record.id}`);
            }}
            className="product-name-link"
          >
            {text}
          </Button>
        </div>
      ),
    },
    {
      title: t('products.description'),
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (text: string) => {
        const displayText = text && text.trim() ? text : t('products.noDescription');
        const isEmptyDescription = !text || !text.trim();
        return (
          <Tooltip title={displayText}>
            <span
              className={`product-description ${isEmptyDescription ? 'empty-description' : ''}`}
            >
              {displayText}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: t('products.githubRepo'),
      dataIndex: 'github_repo',
      key: 'github_repo',
      render: (repo: string, record: Product) => repo ? (
        <div className="github-repo-cell">
          <Tag icon={<GithubOutlined />} color="default" className="github-tag">
            {repo}
          </Tag>
          <GitHubStarIcon count={record.github_stars || 0} size="small" />
        </div>
      ) : (
        <span className="no-repo">-</span>
      ),
    },

    {
      title: t('common.actions'),
      key: 'actions',
      render: (_: any, record: Product) => (
        <Space size="small" className="action-buttons">
          <Tooltip title={t('products.dashboardMonitor')}>
            <Button
              type="primary"
              size="small"
              icon={<DashboardOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/products/${record.id}/dashboard`);
              }}
            />
          </Tooltip>
          <Tooltip title={t('products.metricsManagement')}>
            <Button
              size="small"
              icon={<BarChartOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/products/${record.id}/metrics`);
              }}
            />
          </Tooltip>
          <Tooltip title={t('common.edit')}>
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/products/${record.id}/edit`);
              }}
            />
          </Tooltip>
          <Tooltip title={t('products.viewDetails')}>
            <Button
              size="small"
              type="link"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/products/${record.id}`);
              }}
            >
              {t('products.viewDetails')}
            </Button>
          </Tooltip>
        </Space>
      ),
    },
  ];

  // 组件加载时获取产品列表
  useEffect(() => {
    fetchProducts();
  }, []);

  return (
    <div className="products-page">
      <div className="products-header">
        <div className="header-info">
          <Title level={2}>{t('products.title')}</Title>
          <p className="header-description">{t('products.headerDescription')}</p>
        </div>
        <div className="header-actions">
          <Space size="middle">
            <Radio.Group
              value={viewType}
              onChange={(e) => handleViewTypeChange(e.target.value)}
              className="view-toggle"
            >
              <Radio.Button value="card">
                <AppstoreOutlined /> {t('products.cardView')}
              </Radio.Button>
              <Radio.Button value="list">
                <UnorderedListOutlined /> {t('products.listView')}
              </Radio.Button>
            </Radio.Group>
            {/* 只有当产品列表不为空时才显示创建按钮，避免与空状态的创建按钮重复 */}
            {products.length > 0 && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleCreateProduct}
              >
                {t('products.create')}
              </Button>
            )}
          </Space>
        </div>
      </div>

      <div className="products-content">
        <Spin spinning={loading}>
          {products.length === 0 ? (
            <Card className="empty-state">
              <Empty
                image={<AppstoreOutlined style={{ fontSize: '64px', color: '#d9d9d9' }} />}
                description={
                  <Space direction="vertical">
                    <span>{t('products.noProducts')}</span>
                    <Button
                      type="primary"
                      onClick={handleCreateProduct}
                    >
                      {t('products.createFirst')}
                    </Button>
                  </Space>
                }
              />
            </Card>
          ) : viewType === 'card' ? (
            <div className="products-grid">
              {products.map((product) => (
                <Card
                  key={product.id}
                  className="product-card"
                  hoverable
                  onClick={() => navigate(`/products/${product.id}`)}
                  actions={[
                    <Tooltip title={t('products.dashboardMonitor')} key="dashboard">
                      <Button
                        type="primary"
                        icon={<DashboardOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/products/${product.id}/dashboard`);
                        }}
                      >
                        {t('products.dashboardMonitor')}
                      </Button>
                    </Tooltip>,
                    <Tooltip title={t('products.metricsManagement')} key="metrics">
                      <Button
                        icon={<BarChartOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/products/${product.id}/metrics`);
                        }}
                      >
                        {t('products.metricsManagement')}
                      </Button>
                    </Tooltip>,
                    <Tooltip title={t('common.edit')} key="edit">
                      <Button
                        icon={<EditOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/products/${product.id}/edit`);
                        }}
                      >
                        {t('common.edit')}
                      </Button>
                    </Tooltip>
                  ]}
                >
                  <Card.Meta
                    title={
                      <div className="card-title">
                        <Button
                          type="link"
                          className="product-name-button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/products/${product.id}`);
                          }}
                        >
                          {product.name}
                        </Button>
                      </div>
                    }
                    description={
                      <div className="card-content">
                        {(() => {
                          const displayDescription = product.description && product.description.trim()
                            ? product.description
                            : t('products.noDescription');
                          const isEmptyDescription = !product.description || !product.description.trim();
                          return (
                            <Tooltip title={displayDescription} placement="top">
                              <p className={`product-description ${isEmptyDescription ? 'empty-description' : ''}`}>
                                {displayDescription}
                              </p>
                            </Tooltip>
                          );
                        })()}
                        <div className="product-meta">
                          {product.github_repo && (
                            <div className="github-info" onClick={(e) => {
                              e.stopPropagation();
                              window.open(product.github_repo, '_blank');
                            }}>
                              <GithubOutlined className="github-icon" />
                              <GitHubStarIcon count={product.github_stars || 0} size="small" />
                            </div>
                          )}

                        </div>
                      </div>
                    }
                  />
                </Card>
              ))}
            </div>
          ) : (
            <Table
              columns={columns}
              dataSource={products}
              rowKey="id"
              className="products-table"
              pagination={{
                pageSize: pageSize,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total, range) => t('products.paginationTotal', { start: range[0], end: range[1], total }),
                pageSizeOptions: ['10', '20', '50', '100'],
                onShowSizeChange: handlePageSizeChange,
              }}
              onRow={(record) => ({
                onClick: () => navigate(`/products/${record.id}`),
                style: { cursor: 'pointer' },
              })}
            />
          )}
        </Spin>
      </div>
    </div>
  );
};

export default Products;
