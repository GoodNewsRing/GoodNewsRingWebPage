import React, { useState, useEffect } from 'react';
import { Card, Button, Typography, Space, Empty, message, Spin, Table, Tag, Tooltip, Radio } from 'antd';
import { PlusOutlined, AppstoreOutlined, DashboardOutlined, EditOutlined, GithubOutlined, UnorderedListOutlined, BarChartOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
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
        message.error('请先登录');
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
        message.error('获取产品列表失败');
      }
    } catch (error) {
      console.error('获取产品列表失败:', error);
      message.error('获取产品列表失败');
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
      title: '产品名称',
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
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (text: string) => {
        const displayText = text && text.trim() ? text : '暂无产品描述';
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
      title: 'GitHub仓库',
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
      title: '操作',
      key: 'actions',
      render: (_: any, record: Product) => (
        <Space size="small" className="action-buttons">
          <Tooltip title="大屏监控">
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
          <Tooltip title="指标管理">
            <Button
              size="small"
              icon={<BarChartOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/products/${record.id}/metrics`);
              }}
            />
          </Tooltip>
          <Tooltip title="编辑">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/products/${record.id}/edit`);
              }}
            />
          </Tooltip>
          <Tooltip title="查看详情">
            <Button
              size="small"
              type="link"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/products/${record.id}`);
              }}
            >
              详情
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
          <Title level={2}>产品列表</Title>
          <p className="header-description">管理您的产品和增长指标</p>
        </div>
        <div className="header-actions">
          <Space size="middle">
            <Radio.Group
              value={viewType}
              onChange={(e) => handleViewTypeChange(e.target.value)}
              className="view-toggle"
            >
              <Radio.Button value="card">
                <AppstoreOutlined /> 卡片视图
              </Radio.Button>
              <Radio.Button value="list">
                <UnorderedListOutlined /> 列表视图
              </Radio.Button>
            </Radio.Group>
            {/* 只有当产品列表不为空时才显示创建按钮，避免与空状态的创建按钮重复 */}
            {products.length > 0 && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleCreateProduct}
              >
                创建产品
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
                    <span>还没有产品</span>
                    <Button
                      type="primary"
                      onClick={handleCreateProduct}
                    >
                      创建第一个产品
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
                    <Tooltip title="大屏监控" key="dashboard">
                      <Button
                        type="primary"
                        icon={<DashboardOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/products/${product.id}/dashboard`);
                        }}
                      >
                        大屏监控
                      </Button>
                    </Tooltip>,
                    <Tooltip title="指标管理" key="metrics">
                      <Button
                        icon={<BarChartOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/products/${product.id}/metrics`);
                        }}
                      >
                        指标管理
                      </Button>
                    </Tooltip>,
                    <Tooltip title="编辑" key="edit">
                      <Button
                        icon={<EditOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/products/${product.id}/edit`);
                        }}
                      >
                        编辑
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
                            : '暂无产品描述';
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
                showTotal: (total, range) => `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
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
