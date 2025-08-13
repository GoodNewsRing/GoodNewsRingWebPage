import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
  Divider,
  Empty
} from 'antd';
import {
  ArrowLeftOutlined,
  DashboardOutlined,
  EditOutlined,
  DeleteOutlined,
  GithubOutlined,
  CalendarOutlined,
  UserOutlined,
  TeamOutlined,
  PushpinOutlined,
  PushpinFilled,
} from '@ant-design/icons';
import { usePinnedProducts } from '../contexts/PinnedProductContext';
import './ProductDetail.css';

const { Title, Text, Paragraph } = Typography;

interface Product {
  id: number;
  name: string;
  description: string;
  github_repo?: string;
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

      const response = await fetch(`http://localhost:58306/api/products/${id}`, {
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

  useEffect(() => {
    if (id) {
      fetchProductDetail();
      checkProductPinStatus();
    }
  }, [id]);

  // 返回产品列表
  const handleBack = () => {
    navigate('/products');
  };

  // 跳转到大屏监控
  const handleGoToDashboard = () => {
    navigate(`/products/${id}/dashboard`);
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
    message.info('删除功能开发中...');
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
              type={isPinned ? "default" : "primary"}
              icon={isPinned ? <PushpinFilled /> : <PushpinOutlined />}
              onClick={handlePinToggle}
              loading={pinLoading}
              style={{
                backgroundColor: isPinned ? '#f6ffed' : undefined,
                borderColor: isPinned ? '#52c41a' : undefined,
                color: isPinned ? '#52c41a' : undefined
              }}
            >
              {isPinned ? '取消固定' : '固定到导航栏'}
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
            >
              删除
            </Button>
          </Space>
        </div>
      </div>

      <Row gutter={[24, 24]}>
        <Col xs={24} lg={16}>
          <Card title="基本信息" className="info-card">
            <Descriptions column={1} size="middle">
              <Descriptions.Item label="产品名称">
                <Text strong>{product.name}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="产品描述">
                <Paragraph>{product.description}</Paragraph>
              </Descriptions.Item>
              {product.github_repo && (
                <Descriptions.Item label="GitHub 仓库">
                  <a 
                    href={product.github_repo} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="github-link"
                  >
                    <GithubOutlined /> {product.github_repo}
                  </a>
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
                    <Card size="small" className="metric-item">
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
                type={isPinned ? "default" : "primary"}
                icon={isPinned ? <PushpinFilled /> : <PushpinOutlined />}
                onClick={handlePinToggle}
                loading={pinLoading}
                block
                style={{
                  backgroundColor: isPinned ? '#f6ffed' : undefined,
                  borderColor: isPinned ? '#52c41a' : undefined,
                  color: isPinned ? '#52c41a' : undefined
                }}
              >
                {isPinned ? '取消固定到导航栏' : '固定到导航栏'}
              </Button>

              <Button
                icon={<EditOutlined />}
                onClick={handleEdit}
                block
              >
                编辑产品信息
              </Button>
              <Divider />
              <Button
                danger
                icon={<DeleteOutlined />}
                onClick={handleDelete}
                block
              >
                删除产品
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default ProductDetail;
