import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import {
  Card,
  Button,
  Typography,
  Space,
  Spin,
  message,
  Descriptions,
  Row,
  Col,
  Statistic,

  Empty,
  Modal
} from 'antd';
import {
  ArrowLeftOutlined,
  DashboardOutlined,
  EditOutlined,
  DeleteOutlined,
  BarChartOutlined,
  CalendarOutlined,
  UserOutlined,
  TeamOutlined,
  PushpinOutlined,
  PushpinFilled,
  CopyOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import { usePinnedProducts } from '../contexts/PinnedProductContext';
import './ProductDetail.css';

const { Title, Text, Paragraph } = Typography;

interface Product {
  id: number;
  name: string;
  description: string;
  github_repo?: string;
  homepage_url?: string;
  created_at: string;
  owner_id: number;
  owner?: {
    id: number;
    username: string;
    email: string;
  };
  members?: Array<{
    id: number;
    user: {
      id: number;
      username: string;
      email: string;
    };
  }>;
  metrics?: Array<{
    id: number;
    name: string;
    description: string;
    unit: string;
    current_value: number;
  }>;
}

const ProductDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPinned, setIsPinned] = useState(false);
  const [pinLoading, setPinLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState<string>('');
  const [webhookLoading, setWebhookLoading] = useState(false);
  const { pinProduct, unpinProduct, checkPinStatus } = usePinnedProducts();

  // 获取产品详情
  const fetchProductDetail = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProduct(data.product);
      } else if (response.status === 404) {
        message.error('产品不存在');
        navigate('/products');
      } else {
        message.error('获取产品详情失败');
      }
    } catch (error) {
      console.error('获取产品详情失败:', error);
      message.error('获取产品详情失败');
    } finally {
      setLoading(false);
    }
  };

  // 检查pin状态
  const checkProductPinStatus = async () => {
    if (id) {
      try {
        const pinStatus = await checkPinStatus(parseInt(id));
        setIsPinned(pinStatus);
      } catch (error) {
        console.error('Failed to check pin status:', error);
      }
    }
  };

  // 获取webhook URL
  const fetchWebhookUrl = async () => {
    if (!id || !product?.github_repo) return;

    try {
      setWebhookLoading(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}/webhook-url`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setWebhookUrl(data.webhook_url);
      }
    } catch (error) {
      console.error('Failed to fetch webhook URL:', error);
    } finally {
      setWebhookLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchProductDetail();
      checkProductPinStatus();
    }
  }, [id]);

  useEffect(() => {
    if (product?.github_repo) {
      fetchWebhookUrl();
    }
  }, [product?.github_repo]);

  // 返回产品列表
  const handleBack = () => {
    navigate('/products');
  };

  // 跳转到大屏监控（在新标签页打开）
  const handleGoToDashboard = () => {
    const dashboardUrl = `/products/${id}/dashboard`;
    // 在新标签页打开大屏监控页面
    window.open(dashboardUrl, '_blank');
  };

  // 处理pin/unpin操作
  const handlePinToggle = async () => {
    if (!id) return;

    try {
      setPinLoading(true);
      const productId = parseInt(id);

      if (isPinned) {
        await unpinProduct(productId);
        setIsPinned(false);
        message.success('已取消固定到导航栏');
      } else {
        await pinProduct(productId);
        setIsPinned(true);
        message.success('已固定到导航栏');
      }
    } catch (error: any) {
      message.error(error.message || '操作失败');
    } finally {
      setPinLoading(false);
    }
  };

  // 编辑产品
  const handleEdit = () => {
    navigate(`/products/${id}/edit`);
  };

  // 删除产品
  const handleDelete = () => {
    Modal.confirm({
      title: '确认删除产品',
      content: `确定要删除产品"${product?.name}"吗？此操作不可恢复。`,
      okText: '确认删除',
      cancelText: '取消',
      okType: 'danger',
      onOk: async () => {
        try {
          setDeleteLoading(true);
          const token = localStorage.getItem('token');
          if (!token) {
            message.error('请先登录');
            navigate('/login');
            return;
          }

          const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
          const response = await fetch(`${apiBaseUrl}/api/products/${id}`, {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${token}`,
            },
          });

          if (response.ok) {
            message.success('产品删除成功');
            navigate('/products');
          } else {
            const errorData = await response.json();
            message.error(errorData.error || '删除产品失败');
          }
        } catch (error) {
          console.error('删除产品失败:', error);
          message.error('删除产品失败');
        } finally {
          setDeleteLoading(false);
        }
      },
    });
  };

  // 复制webhook URL
  const handleCopyWebhookUrl = async () => {
    if (!webhookUrl) return;

    try {
      await navigator.clipboard.writeText(webhookUrl);
      message.success('Webhook URL 已复制到剪贴板');
    } catch (error) {
      console.error('复制失败:', error);
      message.error('复制失败，请手动复制');
    }
  };

  if (loading) {
    return (
      <div className="product-detail-loading">
        <Spin size="large" />
        <p>加载中...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="product-detail-error">
        <Empty
          description="产品不存在"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        >
          <Button type="primary" onClick={handleBack}>
            返回产品列表
          </Button>
        </Empty>
      </div>
    );
  }

  return (
    <div className="product-detail">
      <div className="product-detail-header">
        <div className="header-left">
          <Button 
            icon={<ArrowLeftOutlined />} 
            onClick={handleBack}
            className="back-button"
          >
            返回
          </Button>
          <div className="header-info">
            <Title level={2} className="product-title">{product.name}</Title>
            <Text type="secondary" className="product-id">ID: {product.id}</Text>
          </div>
        </div>
        <div className="header-actions">
          <Space>
            <Button
              type="primary"
              icon={<DashboardOutlined />}
              onClick={handleGoToDashboard}
              size="large"
            >
              大屏监控
            </Button>

            <Button
              icon={<BarChartOutlined />}
              onClick={() => navigate(`/products/${id}/metrics`)}
            >
              指标管理
            </Button>

            <Button
              icon={<TeamOutlined />}
              onClick={() => navigate(`/products/${id}/team`)}
            >
              团队管理
            </Button>

            <Button
              icon={<EditOutlined />}
              onClick={handleEdit}
            >
              编辑
            </Button>
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={handleDelete}
              loading={deleteLoading}
            >
              删除
            </Button>
          </Space>
        </div>
      </div>

      <Row gutter={[24, 24]}>
        <Col xs={24} lg={16}>
          <Card
            title="基本信息"
            className="info-card"
            extra={
              <Button
                type="default"
                icon={isPinned ? <PushpinFilled /> : <PushpinOutlined />}
                onClick={handlePinToggle}
                loading={pinLoading}
                size="small"
                className={`pin-button ${isPinned ? 'pinned' : 'unpinned'}`}
              />
            }
          >
            <Descriptions column={1} size="middle">
              <Descriptions.Item label="产品名称">
                <Text strong>{product.name}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="产品描述">
                <Paragraph>{product.description}</Paragraph>
              </Descriptions.Item>
              {product.homepage_url && (
                <Descriptions.Item label="产品首页">
                  <div className="homepage-container">
                    <a
                      href={product.homepage_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="homepage-link"
                    >
                      <span className="homepage-icon">🏠</span>
                      <span className="homepage-text">访问首页</span>
                    </a>
                    <div className="homepage-url">{product.homepage_url}</div>
                  </div>
                </Descriptions.Item>
              )}
              {product.github_repo && (
                <Descriptions.Item label="GitHub 仓库">
                  <div className="github-repo-container">
                    <a
                      href={product.github_repo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="github-url"
                    >
                      {product.github_repo}
                    </a>
                  </div>
                </Descriptions.Item>
              )}
              {product.github_repo && (
                <Descriptions.Item label="GitHub Webhook">
                  <div className="webhook-container">
                    {webhookLoading ? (
                      <Spin size="small" />
                    ) : webhookUrl ? (
                      <div className="webhook-url-container">
                        <div className="webhook-url-display">
                          <LinkOutlined style={{ marginRight: 8, color: '#1890ff' }} />
                          <Text code copyable={false} className="webhook-url-text">
                            {webhookUrl}
                          </Text>
                        </div>
                        <div className="webhook-actions">
                          <Button
                            type="primary"
                            size="small"
                            icon={<CopyOutlined />}
                            onClick={handleCopyWebhookUrl}
                            style={{ marginTop: 8 }}
                          >
                            复制 Webhook URL
                          </Button>
                        </div>
                        <div className="webhook-instructions">
                          <Text type="secondary" style={{ fontSize: '12px' }}>
                            将此URL配置到GitHub仓库的Webhook设置中，选择'application/json'格式，
                            并选择您需要监听的事件（如star、fork、issues、pull_request等）。
                          </Text>
                        </div>
                      </div>
                    ) : (
                      <Text type="secondary">无法获取 Webhook URL</Text>
                    )}
                  </div>
                </Descriptions.Item>
              )}
              <Descriptions.Item label="创建时间">
                <Space>
                  <CalendarOutlined />
                  {new Date(product.created_at).toLocaleString()}
                </Space>
              </Descriptions.Item>
              {product.owner && (
                <Descriptions.Item label="创建者">
                  <Space>
                    <UserOutlined />
                    <Text>{product.owner.username}</Text>
                    <Text type="secondary">({product.owner.email})</Text>
                  </Space>
                </Descriptions.Item>
              )}
            </Descriptions>
          </Card>

          {product.metrics && product.metrics.length > 0 && (
            <Card title="产品指标" className="metrics-card">
              <Row gutter={[16, 16]}>
                {product.metrics.map((metric) => (
                  <Col xs={12} sm={8} md={6} key={metric.id}>
                    <Card
                      size="small"
                      className="metric-item clickable"
                      onClick={() => navigate(`/products/${product.id}/metrics/${metric.id}`)}
                      hoverable
                    >
                      <Statistic
                        title={metric.name}
                        value={metric.current_value}
                        suffix={metric.unit}
                        valueStyle={{ fontSize: '18px' }}
                      />
                      {metric.description && (
                        <Text type="secondary" className="metric-desc">
                          {metric.description}
                        </Text>
                      )}
                    </Card>
                  </Col>
                ))}
              </Row>
            </Card>
          )}
        </Col>

        <Col xs={24} lg={8}>
          <Card title="团队成员" className="members-card">
            {product.members && product.members.length > 0 ? (
              <div className="members-list">
                {product.members.map((member) => (
                  <div key={member.id} className="member-item">
                    <Space>
                      <TeamOutlined />
                      <div>
                        <Text strong>{member.user.username}</Text>
                        <br />
                        <Text type="secondary" className="member-email">
                          {member.user.email}
                        </Text>
                      </div>
                    </Space>
                  </div>
                ))}
              </div>
            ) : (
              <Empty 
                description="暂无团队成员" 
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                className="empty-members"
              />
            )}
          </Card>

          <Card title="快速操作" className="actions-card">
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button
                type="primary"
                icon={<DashboardOutlined />}
                onClick={handleGoToDashboard}
                block
                size="large"
              >
                进入大屏监控
              </Button>

              <Button
                icon={<BarChartOutlined />}
                onClick={() => navigate(`/products/${id}/metrics`)}
                block
              >
                指标管理
              </Button>

              <Button
                icon={<TeamOutlined />}
                onClick={() => navigate(`/products/${id}/team`)}
                block
              >
                团队管理
              </Button>

              <Button
                icon={<EditOutlined />}
                onClick={handleEdit}
                block
              >
                编辑产品信息
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default ProductDetail;

// 添加样式
const styles = `
.webhook-container {
  width: 100%;
}

.webhook-url-container {
  background: #f5f5f5;
  border: 1px solid #d9d9d9;
  border-radius: 6px;
  padding: 12px;
  margin-top: 8px;
}

.webhook-url-display {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.webhook-url-text {
  flex: 1;
  word-break: break-all;
  font-size: 12px;
  background: #fff !important;
  border: 1px solid #d9d9d9 !important;
  padding: 4px 8px !important;
  border-radius: 4px !important;
}

.webhook-actions {
  margin-bottom: 8px;
}

.webhook-instructions {
  border-top: 1px solid #e8e8e8;
  padding-top: 8px;
  line-height: 1.4;
}
`;

// 注入样式
if (typeof document !== 'undefined') {
  const styleElement = document.createElement('style');
  styleElement.textContent = styles;
  document.head.appendChild(styleElement);
}
