import React, { useState, useEffect } from 'react';
import { Row, Col, Typography, Button, Spin, message, List, Avatar, Empty, Card } from 'antd';
import { 
  PlusOutlined, 
  TrophyOutlined, 
  RiseOutlined, 
  TeamOutlined, 
  ClockCircleOutlined, 
  ProjectOutlined, 
  BarChartOutlined, 
  ArrowRightOutlined,
  BulbOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '../config/api';
import { useTheme } from '../hooks/useTheme';
import './Dashboard.css';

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
  const { t } = useTranslation();
  const { currentTheme } = useTheme();

  const fetchDashboardStats = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('common.error'));
        navigate('/login');
        return;
      }
      const response = await fetch(`${API_BASE_URL}/api/dashboard/stats`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) throw new Error(t('common.error'));
      const data = await response.json();
      setStats(data.stats);
    } catch (error) {
      console.error('获取仪表板数据失败:', error);
      message.error(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDashboardStats(); }, []);

  const getActivityIcon = (type: string) => {
    const iconStyle = { color: currentTheme.colors.chart.primary };
    switch (type) {
      case 'product_created': return <ProjectOutlined style={{ color: currentTheme.colors.status.connected }} />;
      case 'metric_created': return <BarChartOutlined style={iconStyle} />;
      case 'metric_reported': return <RiseOutlined style={{ color: currentTheme.colors.chart.info }} />;
      default: return <ClockCircleOutlined style={{ color: currentTheme.colors.textSecondary }} />;
    }
  };

  const formatTime = (timeStr: string) => {
    const date = new Date(timeStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));
    if (days > 0) return t('dashboard.daysAgo', { count: days });
    if (hours > 0) return t('dashboard.hoursAgo', { count: hours });
    if (minutes > 0) return t('dashboard.minutesAgo', { count: minutes });
    return t('dashboard.justNow');
  };

  // 应用主题CSS变量
  const themeStyles: React.CSSProperties = {
    '--theme-background-gradient': currentTheme.colors.backgroundGradient,
    '--theme-text-primary': currentTheme.colors.textPrimary,
    '--theme-text-secondary': currentTheme.colors.textSecondary,
    '--theme-text-accent': currentTheme.colors.textAccent,
    '--theme-border-primary': currentTheme.colors.borderPrimary,
    '--theme-bg-secondary': currentTheme.colors.bgSecondary,
    '--theme-metric-card-background': currentTheme.colors.metricCard.background,
    '--theme-metric-card-border': currentTheme.colors.metricCard.border,
    '--theme-metric-card-shadow': currentTheme.colors.metricCard.shadow,
    '--theme-card-shadow': currentTheme.styles.cardShadow,
    '--theme-card-shadow-hover': currentTheme.styles.cardShadowHover,
    '--theme-backdrop-filter': currentTheme.styles.backdropFilter,
    '--theme-border-radius': currentTheme.styles.borderRadius,
    '--theme-button-secondary': currentTheme.colors.button.secondary,
  } as React.CSSProperties;

  if (loading) {
    return (
      <div className="dashboard-container dashboard-loading" style={themeStyles}>
        <Spin size="large" />
        <p>{t('common.loading')}</p>
      </div>
    );
  }

  const statItems = [
    { 
      title: t('dashboard.myProducts'), 
      value: stats?.my_products || 0, 
      icon: <TrophyOutlined />, 
      color: currentTheme.colors.status.connected, 
      onClick: () => navigate('/products') 
    },
    { 
      title: t('dashboard.activeMetrics'), 
      value: stats?.active_metrics || 0, 
      icon: <BarChartOutlined />, 
      color: currentTheme.colors.chart.primary 
    },
    { 
      title: t('dashboard.teamMembers'), 
      value: stats?.team_members || 0, 
      icon: <TeamOutlined />, 
      color: currentTheme.colors.chart.info 
    },
    { 
      title: t('dashboard.monthlyGrowth'), 
      value: `${stats?.monthly_growth?.toFixed(1) || 0}%`, 
      icon: <RiseOutlined />, 
      color: currentTheme.colors.chart.warning 
    },
  ];

  const quickActions = [
    { icon: <PlusOutlined />, title: t('dashboard.createProduct'), desc: t('dashboard.createProductDesc'), path: '/products/create' },
    { icon: <BarChartOutlined />, title: t('dashboard.viewProducts'), desc: t('dashboard.viewProductsDesc'), path: '/products' },
    { icon: <TeamOutlined />, title: t('dashboard.teamCollaboration'), desc: t('dashboard.teamCollaborationDesc'), path: '/products' },
  ];

  return (
    <div className="dashboard-container" style={themeStyles}>
      {/* 页面头部 */}
      <div className="dashboard-page-header">
        <div className="header-title">
          <Title level={4}>{t('dashboard.title')}</Title>
          <Text>{t('dashboard.welcome')}</Text>
        </div>
      </div>

      {/* 统计卡片区域 */}
      <div className="dashboard-stats-section">
        <Row gutter={[16, 16]}>
          {statItems.map((item, index) => (
            <Col xs={12} sm={12} md={6} key={index}>
              <Card 
                className="dashboard-stat-card"
                hoverable={!!item.onClick} 
                onClick={item.onClick}
                style={{ cursor: item.onClick ? 'pointer' : 'default' }}
              >
                <div className="stat-card-content">
                  <div className="stat-card-info">
                    <Text className="stat-title">{item.title}</Text>
                    <div className="stat-value" style={{ color: item.color }}>
                      {item.value}
                    </div>
                  </div>
                  <div className="stat-card-icon" style={{ color: item.color }}>
                    {item.icon}
                  </div>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      </div>

      {/* 内容区域 */}
      <div className="dashboard-content-section">
        <Row gutter={[16, 16]}>
          {/* 最近活动 */}
          <Col xs={24} lg={16}>
            <Card 
              className="dashboard-activity-card"
              title={t('dashboard.recentActivity')} 
              extra={<Button type="link">{t('common.viewAll')}</Button>}
            >
              {stats?.recent_activity && stats.recent_activity.length > 0 ? (
                <List
                  itemLayout="horizontal"
                  dataSource={stats.recent_activity}
                  renderItem={(item) => (
                    <List.Item>
                      <List.Item.Meta
                        avatar={<Avatar icon={getActivityIcon(item.type)} />}
                        title={
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ color: currentTheme.colors.textPrimary }}>{item.title}</span>
                            <Text className="activity-time">{formatTime(item.created_at)}</Text>
                          </div>
                        }
                        description={
                          <div>
                            <Text className="activity-product">{item.product_name}</Text>
                            <Text style={{ marginLeft: 8, color: currentTheme.colors.textSecondary }}>
                              {item.description}
                            </Text>
                          </div>
                        }
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <Empty description={t('dashboard.noActivity')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
              )}
            </Card>
          </Col>

          {/* 快捷操作 */}
          <Col xs={24} lg={8}>
            <Card className="dashboard-actions-card" title={t('dashboard.quickActions')}>
              <List
                itemLayout="horizontal"
                dataSource={quickActions}
                renderItem={(item) => (
                  <List.Item onClick={() => navigate(item.path)}>
                    <List.Item.Meta
                      avatar={<Avatar icon={item.icon} />}
                      title={item.title}
                      description={item.desc}
                    />
                    <ArrowRightOutlined />
                  </List.Item>
                )}
              />
            </Card>

            {/* 提示卡片 */}
            <Card className="dashboard-tip-card">
              <div className="tip-title">
                <BulbOutlined />
                {t('dashboard.tip')}
              </div>
              <div className="tip-content">
                {t('dashboard.tipContent')}
              </div>
            </Card>
          </Col>
        </Row>
      </div>
    </div>
  );
};

export default Dashboard;
