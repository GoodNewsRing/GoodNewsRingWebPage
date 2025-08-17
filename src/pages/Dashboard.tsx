import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Typography, Space, Button, Spin, message, List, Avatar } from 'antd';
import { PlusOutlined, TrophyOutlined, RiseOutlined, TeamOutlined, ClockCircleOutlined, ProjectOutlined, BarChartOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';

const { Title, Text } = Typography;

interface DashboardStats {
  my_products: number;
  active_metrics: number;
  team_members: number;
  monthly_growth: number;
  recent_activity: RecentActivityItem[];
}

interface RecentActivityItem {
  id: number;
  type: string;
  title: string;
  description: string;
  product_name: string;
  created_at: string;
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  // 获取仪表板统计数据
  const fetchDashboardStats = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/dashboard/stats`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取统计数据失败');
      }

      const data = await response.json();
      setStats(data.stats);
    } catch (error) {
      console.error('获取仪表板数据失败:', error);
      message.error('获取仪表板数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  // 获取活动类型图标
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'product_created':
        return <ProjectOutlined style={{ color: '#52c41a' }} />;
      case 'metric_created':
        return <BarChartOutlined style={{ color: '#1890ff' }} />;
      case 'metric_reported':
        return <RiseOutlined style={{ color: '#722ed1' }} />;
      default:
        return <ClockCircleOutlined style={{ color: '#666' }} />;
    }
  };

  // 格式化时间
  const formatTime = (timeStr: string) => {
    const date = new Date(timeStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));

    if (days > 0) {
      return `${days}天前`;
    } else if (hours > 0) {
      return `${hours}小时前`;
    } else if (minutes > 0) {
      return `${minutes}分钟前`;
    } else {
      return '刚刚';
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <Title level={2}>仪表板</Title>
        <p style={{ color: '#666' }}>欢迎来到捷音坊，让每一个产品增长都值得庆祝！</p>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={12} md={6}>
          <Card hoverable onClick={() => navigate('/products')} style={{ cursor: 'pointer' }}>
            <Statistic
              title="我的产品"
              value={stats?.my_products || 0}
              prefix={<TrophyOutlined />}
              valueStyle={{ color: '#3f8600' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="活跃指标"
              value={stats?.active_metrics || 0}
              prefix={<RiseOutlined />}
              valueStyle={{ color: '#cf1322' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="团队成员"
              value={stats?.team_members || 0}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="本月增长"
              value={stats?.monthly_growth || 0}
              precision={1}
              suffix="%"
              prefix={<RiseOutlined />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card
            title="最近活动"
            extra={<Button type="link">查看全部</Button>}
          >
            {stats?.recent_activity && stats.recent_activity.length > 0 ? (
              <List
                itemLayout="horizontal"
                dataSource={stats.recent_activity}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={
                        <Avatar
                          icon={getActivityIcon(item.type)}
                          style={{ backgroundColor: '#f0f0f0' }}
                        />
                      }
                      title={
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>{item.title}</span>
                          <Text type="secondary" style={{ fontSize: '12px' }}>
                            {formatTime(item.created_at)}
                          </Text>
                        </div>
                      }
                      description={
                        <div>
                          <Text strong style={{ color: '#1890ff' }}>{item.product_name}</Text>
                          <br />
                          <Text type="secondary" ellipsis style={{ fontSize: '12px' }}>
                            {item.description}
                          </Text>
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
                暂无活动记录
              </div>
            )}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="快速操作">
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                block
                onClick={() => navigate('/products')}
              >
                创建新产品
              </Button>
              <Button
                icon={<RiseOutlined />}
                block
                onClick={() => navigate('/products')}
              >
                添加指标
              </Button>
              <Button
                icon={<TeamOutlined />}
                block
                onClick={() => navigate('/products')}
              >
                邀请成员
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
