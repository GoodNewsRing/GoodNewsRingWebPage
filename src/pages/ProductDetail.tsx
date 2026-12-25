import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
  Modal,
  Tooltip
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
  NotificationOutlined,
  ThunderboltOutlined,
  RobotOutlined,
  ShareAltOutlined,
} from '@ant-design/icons';
import { usePinnedProducts } from '../contexts/PinnedProductContext';
import PinDisplayModal from '../components/PinDisplayModal';
import type { PinnedProduct } from '../services/pinnedProductService';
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
  const { t } = useTranslation();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPinned, setIsPinned] = useState(false);
  const [pinLoading, setPinLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState<string>('');
  const [webhookLoading, setWebhookLoading] = useState(false);
  const { pinnedProducts, pinProduct, unpinProduct, checkPinStatus, updatePinnedProductDisplay } = usePinnedProducts();

  // 当前产品对应的 pin 记录：用来在详情页直接改顶栏简称/图标
  const currentPin: PinnedProduct | null =
    pinnedProducts.find((p) => p.product_id === parseInt(id || '0', 10)) || null;
  const [displayModalOpen, setDisplayModalOpen] = useState(false);
  const [savingDisplay, setSavingDisplay] = useState(false);

  const handleSavePinDisplay = async (display: { alias: string; icon: string; color: string }) => {
    if (!currentPin) return;
    setSavingDisplay(true);
    try {
      await updatePinnedProductDisplay(currentPin.product_id, display);
      message.success(t('pinnedProducts.displaySaveSuccess'));
      setDisplayModalOpen(false);
    } catch (error: any) {
      message.error(error.message || t('pinnedProducts.displaySaveFailed'));
    } finally {
      setSavingDisplay(false);
    }
  };

  // 获取产品详情
  const fetchProductDetail = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('products.loginRequired'));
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
        message.error(t('products.notFound'));
        navigate('/products');
      } else {
        message.error(t('products.fetchDetailFailed'));
      }
    } catch (error) {
      console.error('获取产品详情失败:', error);
      message.error(t('products.fetchDetailFailed'));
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
        message.success(t('products.unpinned'));
      } else {
        await pinProduct(productId);
        setIsPinned(true);
        message.success(t('products.pinned'));
      }
    } catch (error: any) {
      message.error(error.message || t('products.pinFailed'));
    } finally {
      setPinLoading(false);
    }
  };

  // 复制对外分享链接。
  // 用当前站点的 origin 拼 /share/:id：分享页是前端路由，跟着部署地址走，
  // 不能写死某个环境的后端地址——否则局域网演示生成的链接在线上打不开。
  const handleCopyShareLink = async () => {
    if (!id) return;
    const url = `${window.location.origin}/share/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      message.success(t('share.linkCopied'));
    } catch {
      // 非 https / 未授权剪贴板时降级：把链接显示出来让用户手抄。
      Modal.info({
        title: t('share.copyLink'),
        content: url,
      });
    }
  };

  // 编辑产品
  const handleEdit = () => {
    navigate(`/products/${id}/edit`);
  };

  // 删除产品
  const handleDelete = () => {
    Modal.confirm({
      title: t('products.confirmDeleteTitle'),
      content: t('products.confirmDeleteContent', { name: product?.name }),
      okText: t('products.confirmDelete'),
      cancelText: t('common.cancel'),
      okType: 'danger',
      onOk: async () => {
        try {
          setDeleteLoading(true);
          const token = localStorage.getItem('token');
          if (!token) {
            message.error(t('products.loginRequired'));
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
            message.success(t('products.deleteSuccess'));
            navigate('/products');
          } else {
            const errorData = await response.json();
            message.error(errorData.error || t('products.deleteFailed'));
          }
        } catch (error) {
          console.error('删除产品失败:', error);
          message.error(t('products.deleteFailed'));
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
      message.success(t('products.webhookCopied'));
    } catch (error) {
      console.error('复制失败:', error);
      message.error(t('products.webhookCopyFailed'));
    }
  };

  if (loading) {
    return (
      <div className="product-detail-loading">
        <Spin size="large" />
        <p>{t('common.loading')}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="product-detail-error">
        <Empty
          description={t('products.notFound')}
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        >
          <Button type="primary" onClick={handleBack}>
            {t('products.backToList')}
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
            {t('common.back')}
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
              {t('products.dashboardMonitor')}
            </Button>

            <Button
              icon={<BarChartOutlined />}
              onClick={() => navigate(`/products/${id}/metrics`)}
            >
              {t('products.metricsManagement')}
            </Button>

            <Button
              icon={<TeamOutlined />}
              onClick={() => navigate(`/products/${id}/team`)}
            >
              {t('products.teamManagement')}
            </Button>

            <Button
              icon={<NotificationOutlined />}
              onClick={() => navigate(`/products/${id}/notifications`)}
            >
              {t('products.externalNotifications')}
            </Button>

            <Button
              icon={<ThunderboltOutlined />}
              onClick={() => navigate(`/products/${id}/scenarios`)}
            >
              {t('products.setupScenario')}
            </Button>

            <Button
              icon={<RobotOutlined />}
              onClick={() => navigate(`/products/${id}/ai`)}
            >
              {t('products.aiAssistant')}
            </Button>

            <Button
              icon={<ShareAltOutlined />}
              onClick={handleCopyShareLink}
            >
              {t('share.copyLink')}
            </Button>

            <Button
              icon={<EditOutlined />}
              onClick={handleEdit}
            >
              {t('common.edit')}
            </Button>
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={handleDelete}
              loading={deleteLoading}
            >
              {t('common.delete')}
            </Button>
          </Space>
        </div>
      </div>

      <Row gutter={[24, 24]}>
        <Col xs={24} lg={16}>
          <Card
            title={t('products.basicInfo')}
            className="info-card"
            extra={
              <Space size="small">
                {isPinned && (
                  <Tooltip title={t('pinnedProducts.editDisplay')}>
                    <Button
                      type="text"
                      size="small"
                      icon={<EditOutlined />}
                      aria-label={t('pinnedProducts.editDisplay')}
                      onClick={() => setDisplayModalOpen(true)}
                    />
                  </Tooltip>
                )}
                <Button
                  type="default"
                  icon={isPinned ? <PushpinFilled /> : <PushpinOutlined />}
                  onClick={handlePinToggle}
                  loading={pinLoading}
                  size="small"
                  className={`pin-button ${isPinned ? 'pinned' : 'unpinned'}`}
                />
              </Space>
            }
          >
            <Descriptions column={1} size="middle">
              <Descriptions.Item label={t('products.name')}>
                <Text strong>{product.name}</Text>
              </Descriptions.Item>
              <Descriptions.Item label={t('products.description')}>
                <Paragraph>{product.description}</Paragraph>
              </Descriptions.Item>
              {product.homepage_url && (
                <Descriptions.Item label={t('products.homepage')}>
                  <div className="homepage-container">
                    <a
                      href={product.homepage_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="homepage-link"
                    >
                      <span className="homepage-icon">🏠</span>
                      <span className="homepage-text">{t('products.visitHomepage')}</span>
                    </a>
                    <div className="homepage-url">{product.homepage_url}</div>
                  </div>
                </Descriptions.Item>
              )}
              {product.github_repo && (
                <Descriptions.Item label={t('products.githubRepo')}>
                  <div className="github-repo-container">
                    <a
                      href={product.github_repo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="github-url"
                    >
                      {product.github_repo}
                    </a>
                    {/* 绑了仓库但没有 GitHub 指标时，最直接的动作是「一键补齐」而不是去指标页找。 */}
                    {!product.metrics?.some((m) => m.name?.startsWith('GitHub')) && (
                      <div className="github-repo-hint">
                        <Text type="secondary" style={{ marginRight: 8 }}>
                          {t('products.githubMetricSyncHint')}
                        </Text>
                        <Button
                          size="small"
                          type="link"
                          onClick={() => navigate(`/products/${id}/scenarios`)}
                        >
                          {t('products.setupScenario')}
                        </Button>
                      </div>
                    )}
                  </div>
                </Descriptions.Item>
              )}
              {product.github_repo && (
                <Descriptions.Item label={t('products.githubWebhook')}>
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
                            {t('products.copyWebhookUrl')}
                          </Button>
                        </div>
                        <div className="webhook-instructions">
                          <Text type="secondary" style={{ fontSize: '12px' }}>
                            {t('products.webhookInstructions')}
                          </Text>
                        </div>
                      </div>
                    ) : (
                      <Text type="secondary">{t('products.webhookUnavailable')}</Text>
                    )}
                  </div>
                </Descriptions.Item>
              )}
              <Descriptions.Item label={t('products.createdAt')}>
                <Space>
                  <CalendarOutlined />
                  {new Date(product.created_at).toLocaleString()}
                </Space>
              </Descriptions.Item>
              {product.owner && (
                <Descriptions.Item label={t('products.createdBy')}>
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
            <Card title={t('products.productMetrics')} className="metrics-card">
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
          <Card title={t('products.teamMembers')} className="members-card">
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
                description={t('products.noTeamMembers')} 
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                className="empty-members"
              />
            )}
          </Card>


        </Col>
      </Row>
      <PinDisplayModal
        pin={currentPin}
        open={displayModalOpen}
        saving={savingDisplay}
        onCancel={() => setDisplayModalOpen(false)}
        onSubmit={handleSavePinDisplay}
      />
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
