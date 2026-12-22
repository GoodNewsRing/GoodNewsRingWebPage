import React, { useState, useEffect } from 'react';
import { Row, Col, Typography, Button, Spin, message, List, Avatar, Empty, Card, Tag, Space } from 'antd';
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
import './Dashboard.css';

const { Title, Text } = Typography;

/**
 * 指标变化量是浮点相减的结果，直接渲染会出现 0.0799999999999403 这种尾巴。
 * 统一保留最多两位小数并去掉末尾的 0，整数不显示小数位。
 */
const formatNumber = (value: number): string => {
  if (!Number.isFinite(value)) return String(value);
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
};

interface DashboardStats {
  my_products: number;
  active_metrics: number;
  team_members: number;
  monthly_growth: number;
  recent_activity: RecentActivityItem[];
}

interface MetricTrend {
  metric_id: number;
  metric_name: string;
  product_id: number;
  product_name: string;
  unit: string;
  current_value: number;
  change: number;
  last_report_at: string;
  spark: number[];
}

interface WorkbenchOverview {
  products: Array<{
    id: number;
    name: string;
    description: string;
    github_repo: string;
    metric_count: number;
    alert_count: number;
    notification_count: number;
    last_report_at: string | null;
  }>;
  metric_trends: MetricTrend[];
  today_events: { total: number; increase: number; decrease: number; unread: number };
  notification_health: {
    total: number; verified: number; ok: number;
    degraded: number; broken: number; unknown: number;
  };
}

type HealthIssue = {
  code: string;
  level: 'warn' | 'info';
  message: string;
  product_name?: string;
  metric_name?: string;
  fix_path?: string;
};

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
  const [overview, setOverview] = useState<WorkbenchOverview | null>(null);
  const [loading, setLoading] = useState(true);
  // 配置体检是增强项：单独请求、单独失败，不影响首页主数据。
  const [healthIssues, setHealthIssues] = useState<HealthIssue[]>([]);
  const [healthScore, setHealthScore] = useState(100);
  const [healthLoading, setHealthLoading] = useState(true);
  const { t } = useTranslation();

  const fetchDashboardStats = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('common.error'));
        navigate('/login');
        return;
      }
      const headers = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      };
      // 两个请求并发：基础统计与桌面聚合。
      const [statsRes, overviewRes, healthRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/dashboard/stats`, { headers }),
        fetch(`${API_BASE_URL}/api/workbench/overview`, { headers }),
        fetch(`${API_BASE_URL}/api/health-check`, { headers }),
      ]);
      if (!statsRes.ok) throw new Error(t('common.error'));
      const statsData = await statsRes.json();
      setStats(statsData.stats);
      // 聚合数据是增强项：失败时页面仍可用，不整体报错。
      if (overviewRes.ok) {
        const overviewData = await overviewRes.json();
        setOverview(overviewData.overview || null);
      }
      // 体检失败时保持空清单 + 满分，不把首页拖进错误态。
      if (healthRes.ok) {
        const healthData = await healthRes.json();
        setHealthIssues(healthData.report?.issues || []);
        setHealthScore(healthData.report?.score ?? 100);
      }
    } catch (error) {
      console.error('获取仪表板数据失败:', error);
      message.error(t('common.error'));
    } finally {
      setLoading(false);
      setHealthLoading(false);
    }
  };

  // 迷你趋势：用原生 SVG 画，避免为一张小卡片引入图表库。
  const renderSpark = (spark: number[]) => {
    if (!spark || spark.length < 2) return null;
    const w = 96, h = 32;
    const min = Math.min(...spark), max = Math.max(...spark);
    const span = max - min || 1;
    const points = spark.map((v, i) => {
      const x = spark.length === 1 ? 0 : (i / (spark.length - 1)) * w;
      const y = h - ((v - min) / span) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    const rising = spark[spark.length - 1] >= spark[0];
    return (
      // width 交给 CSS 管（移动端窄卡里要能收缩）；viewBox 保持原始比例，线条形状不变。
      <svg className="spark-line" width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points} fill="none"
          stroke={rising ? '#c0202a' : '#8c8c8c'} strokeWidth="1.6" />
      </svg>
    );
  };

  useEffect(() => { fetchDashboardStats(); }, []);

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'product_created': return <ProjectOutlined style={{ color: '#52c41a' }} />;
      case 'metric_created': return <BarChartOutlined style={{ color: '#1890ff' }} />;
      case 'metric_reported': return <RiseOutlined style={{ color: '#13c2c2' }} />;
      default: return <ClockCircleOutlined style={{ color: '#8c8c8c' }} />;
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

  const translateActivityTitle = (title: string) => {
    // Backend returns keys like "activity.productCreated", while i18n uses "dashboard.activity.productCreated".
    if (title.startsWith('activity.')) {
      return t(`dashboard.${title}`, { defaultValue: t(title, { defaultValue: title }) });
    }
    return t(title, { defaultValue: title });
  };

  if (loading) {
    return (
      <div className="dashboard-container dashboard-loading">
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
      color: '#52c41a', 
      onClick: () => navigate('/products') 
    },
    { 
      title: t('dashboard.activeMetrics'), 
      value: stats?.active_metrics || 0, 
      icon: <BarChartOutlined />, 
      color: '#1890ff' 
    },
    { 
      title: t('dashboard.teamMembers'), 
      value: stats?.team_members || 0, 
      icon: <TeamOutlined />, 
      color: '#13c2c2' 
    },
    { 
      title: t('dashboard.monthlyGrowth'), 
      value: `${stats?.monthly_growth?.toFixed(1) || 0}%`, 
      icon: <RiseOutlined />, 
      color: '#faad14' 
    },
  ];

  const quickActions = [
    { icon: <PlusOutlined />, title: t('dashboard.createProduct'), desc: t('dashboard.createProductDesc'), path: '/products/create' },
    { icon: <BarChartOutlined />, title: t('dashboard.viewProducts'), desc: t('dashboard.viewProductsDesc'), path: '/products' },
    { icon: <TeamOutlined />, title: t('dashboard.teamCollaboration'), desc: t('dashboard.teamCollaborationDesc'), path: '/products' },
  ];

  return (
    <div className="dashboard-container">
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

      {/* 指标趋势 + 今日事件 + 通知健康度 */}
      {overview && (
        <div className="dashboard-widget-section">
          <Row gutter={[16, 16]}>
            {/* 趋势卡独占整行：它下面已经拆出了独立的三卡行，再与右列并排
                只会在右侧留下一条与卡片等高的空白。 */}
            <Col span={24}>
              <Card
                className="dashboard-trend-card"
                title={
                  <span className="widget-title">
                    {t('dashboard.metricTrends')}
                    <Text className="widget-subtitle">{t('dashboard.metricTrendsDesc')}</Text>
                  </span>
                }
              >
                {!overview.metric_trends || overview.metric_trends.length === 0 ? (
                  // 空态必须给出下一步：新用户最容易卡在「不知道要去哪」。
                  // 一键接入是最短路径，因此把它作为主按钮，而不是只放一句「暂无数据」。
                  <Empty description={t('dashboard.noMetricData')} image={Empty.PRESENTED_IMAGE_SIMPLE}>
                    <Button type="primary" onClick={() => navigate('/scenarios')}>
                      {t('dashboard.emptyStartScenario')}
                    </Button>
                  </Empty>
                ) : (
                  <div className="trend-grid">
                    {overview.metric_trends.map((m) => (
                      <div
                        key={m.metric_id}
                        className="trend-tile"
                        onClick={() => navigate(`/products/${m.product_id}/metrics/${m.metric_id}`)}
                      >
                        <div className="trend-tile-head">
                          <span className="trend-name">{m.metric_name}</span>
                          <span className="trend-product">{m.product_name}</span>
                        </div>
                        <div className="trend-tile-body">
                          <div className="trend-value">
                            {formatNumber(m.current_value)}
                            <span className="trend-unit">{m.unit}</span>
                            <span className={`trend-change ${m.change >= 0 ? 'up' : 'down'}`}>
                              {m.change >= 0 ? '+' : ''}{formatNumber(m.change)}
                            </span>
                          </div>
                          {renderSpark(m.spark)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>
          </Row>
          {/* 今日事件、配置体检、通知健康度：三张同性质的小卡并排一行。
              以前它们和指标趋势挤在同一行的 24 栅格里——右侧纵向叠了三张卡，
              把整行撑到近千像素，左侧趋势卡只有 300 多像素，底下空出一大块。
              拆成两行后，每张卡都按自己的内容高度走，不再互相拉长。 */}
          <Row gutter={[16, 16]} className="dashboard-widget-row">
            <Col xs={24} md={12} lg={8}>
              <Card className="dashboard-today-card" title={t('dashboard.todayEvents')}>
                <div className="today-row">
                  <span>{t('dashboard.todayIncrease')}</span>
                  <strong className="today-num up">{overview.today_events.increase}</strong>
                </div>
                <div className="today-row">
                  <span>{t('dashboard.todayDecrease')}</span>
                  <strong className="today-num down">{overview.today_events.decrease}</strong>
                </div>
                <div className="today-row">
                  <span>{t('dashboard.todayUnread')}</span>
                  <strong className="today-num">{overview.today_events.unread}</strong>
                </div>
              </Card>
            </Col>

            <Col xs={24} md={12} lg={8}>
              <Card
                className="dashboard-health-card"
                loading={healthLoading}
                title={
                  <span className="widget-title">
                    {t('dashboard.healthCheck')}
                    <Text className="widget-subtitle">{t('dashboard.healthCheckDesc')}</Text>
                  </span>
                }
                extra={<Tag color={healthScore >= 80 ? 'green' : healthScore >= 50 ? 'orange' : 'red'}>{healthScore}分</Tag>}
              >
                {healthIssues.length === 0 ? (
                  <Empty
                    description={t('dashboard.healthCheckClean')}
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                ) : (
                  <List
                    size="small"
                    dataSource={healthIssues.slice(0, 6)}
                    renderItem={(issue) => (
                      <List.Item
                        actions={issue.fix_path ? [
                          <Button
                            key="fix"
                            type="link"
                            size="small"
                            onClick={() => navigate(issue.fix_path!)}
                          >
                            {t('dashboard.healthFix')}
                          </Button>,
                        ] : undefined}
                      >
                        <List.Item.Meta
                          title={
                            <Space size={6}>
                              <Tag color={issue.level === 'warn' ? 'orange' : 'default'}>
                                {issue.level === 'warn' ? '⚠' : 'i'}
                                </Tag>
                              <Text>{issue.message}</Text>
                            </Space>
                          }
                        />
                      </List.Item>
                    )}
                  />
                )}
                {healthIssues.length > 6 && (
                  <Text type="secondary">{t('dashboard.healthMore', { count: healthIssues.length - 6 })}</Text>
                )}
              </Card>
            </Col>

            <Col xs={24} md={24} lg={8}>
              <Card
                className="dashboard-notify-card"
                title={
                  <span className="widget-title">
                    {t('dashboard.notificationHealth')}
                    <Text className="widget-subtitle">{t('dashboard.notificationHealthDesc')}</Text>
                  </span>
                }
              >
                {overview.notification_health.total === 0 ? (
                  <Empty description={t('dashboard.noNotifications')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ) : (
                  <div className="health-rows">
                    {[
                      ['notifyVerified', overview.notification_health.verified, 'good'],
                      ['notifyOK', overview.notification_health.ok, 'good'],
                      ['notifyDegraded', overview.notification_health.degraded, 'warn'],
                      ['notifyBroken', overview.notification_health.broken, 'bad'],
                      ['notifyUnknown', overview.notification_health.unknown, 'muted'],
                    ].map(([labelKey, count, tone]) => (
                      <div className="health-row" key={String(labelKey)}>
                        <span className={`health-dot ${tone}`} />
                        <span className="health-label">{t(`dashboard.${labelKey}`)}</span>
                        <strong className="health-count">{count as number}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>
          </Row>
        </div>
      )}

      {/* 内容区域 */}
      <div className="dashboard-content-section">
        <Row gutter={[16, 16]}>
          {/* 最近活动 */}
          <Col xs={24} lg={16}>
            <Card 
              className="dashboard-activity-card"
              title={t('dashboard.recentActivity')}
              extra={
                // 以前这个按钮没有 onClick，点上去毫无反应。接入最近活动的是产品页，
                // 那里才是活动/指标的去处。
                <Button type="link" onClick={() => navigate('/products')}>
                  {t('common.viewAll')}
                </Button>
              }
            >
              {stats?.recent_activity && stats.recent_activity.length > 0 ? (
                <List
                  itemLayout="horizontal"
                  // 活动可能几十上百条：整张卡片跟着长会让页面无限高，
                  // 只展示最近 6 条，其余交给「查看全部」。
                  dataSource={stats.recent_activity.slice(0, 6)}
                  renderItem={(item) => (
                    <List.Item>
                      <List.Item.Meta
                        avatar={<Avatar icon={getActivityIcon(item.type)} />}
                        title={
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ color: '#262626' }}>{translateActivityTitle(item.title)}</span>
                            <Text className="activity-time">{formatTime(item.created_at)}</Text>
                          </div>
                        }
                        description={
                          <div>
                            <Text className="activity-product">{item.product_name}</Text>
                            <Text style={{ marginLeft: 8, color: '#8c8c8c' }}>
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
