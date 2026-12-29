import React, { useState, useEffect, useCallback } from 'react';
import { Row, Col, Typography, Button, Spin, message, List, Avatar, Empty, Card, Tag, Space, Modal } from 'antd';
import { 
  PlusOutlined, 
  TrophyOutlined, 
  RiseOutlined, 
  TeamOutlined, 
  ClockCircleOutlined, 
  ProjectOutlined, 
  BarChartOutlined, 
  ArrowRightOutlined,
  BulbOutlined,
  EyeOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '../config/api';
import { type MetricFreshness, freshnessAgeText } from '../utils/freshness';
import DashboardBoard from '../components/DashboardBoard';
import DashboardStoryCard from '../components/DashboardStoryCard';
import type { TodayStory } from '../components/DashboardStoryCard';
import WeekCompareCard from '../components/WeekCompareCard';
import type { WeekCompare } from '../components/WeekCompareCard';
import MomentumCard from '../components/MomentumCard';
import MonthTrendCard, { type MonthTrend } from '../components/MonthTrendCard';
import AdviceCard, { AdviceToday } from '../components/AdviceCard';
import { enableDigest, previewDigest, type DigestPreview } from '../services/digestService';
import type { Momentum } from '../components/MomentumCard';
import OnboardingChecklist from '../components/OnboardingChecklist';
import type { OnboardingChecklistData } from '../components/OnboardingChecklist';
import WidgetConfigDrawer from '../components/WidgetConfigDrawer';
import type { WidgetMetricOption } from '../components/DashboardWidget';
import {
  dashboardWidgetService,
  type DashboardWidgetModel,
  type DashboardWidgetInput,
} from '../services/dashboardWidgetService';
import { formatMetricNumber } from '../utils/numberFormat';
import './Dashboard.css';

const { Title, Text } = Typography;

// 数值格式化统一走 utils/numberFormat，避免看板卡片与首页各写一套。
const formatNumber = formatMetricNumber;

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
  has_data: boolean;
  last_report_at: string;
  // 数据时效：后端在同一个响应里算好（24h 阈值），前端只负责译成一句话。
  freshness?: MetricFreshness;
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
  // 今日战报：后端只给 code + params，句子的本地化在前端完成。
  // 字段可空：老后端还没上战报时首页照常渲染。
  today_story?: TodayStory | null;
  // 与上周同日对比：战报告诉「发生了什么」，这张卡回答「这算好还是不好」。
  // 可空：老后端没有这个字段时首页照常渲染。
  week_compare?: WeekCompare | null;
  // 动量预测：周对比是「比上周好多少」，这张卡回答「这个速度在加速还是失速、
  // 多久到目标」。可空：老后端没有这个字段时首页照常渲染。
  momentum?: Momentum | null;
  // 月度趋势：前几张卡都是日/周尺度，这张回答「这个月比上个月怎么样」。
  // 全无基准时后端给 code=no_data，整卡不渲染（不编 0%）。
  month_trend?: MonthTrend | null;
  // 每日可执行建议：把体检 / 检查表 / 动量合成「今天先做这几件事」。
  // 可空：老后端没有这个字段时首页照常渲染。
  advice_today?: AdviceToday | null;
}

// 新手检查表：可空，老后端没有这条接口时首页照常渲染。
type OnboardingChecklistState = OnboardingChecklistData | null;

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
  // 新手检查表：独立请求、单独失败，失败时整卡不渲染，不影响首页主数据。
  const [onboarding, setOnboarding] = useState<OnboardingChecklistState>(null);
  const [onboardingLoading, setOnboardingLoading] = useState(true);
  const { t } = useTranslation();

  // ---------- 自定义看板 ----------
  const [widgets, setWidgets] = useState<DashboardWidgetModel[]>([]);
  const [widgetsLoading, setWidgetsLoading] = useState(true);
  const [metricOptions, setMetricOptions] = useState<WidgetMetricOption[]>([]);
  const [boardEvents, setBoardEvents] = useState<Array<{ id: number; product_id: number; title: string; event_type: string; created_at: string }>>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingWidget, setEditingWidget] = useState<DashboardWidgetModel | null>(null);
  const [savingWidget, setSavingWidget] = useState(false);

  // 指标全集：看板配置与图表都按 metric_id 取名称、单位与历史
  const loadMetricOptions = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/products`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      const data = await res.json();
      const products: Array<{ id: number; name: string; metrics?: Array<{ id: number; name: string; unit: string; target_value: number }> }> =
        data.products || [];
      const options: WidgetMetricOption[] = [];
      for (const p of products) {
        // 产品列表不一定带指标，缺了就单独拉一次
        let metrics = p.metrics;
        if (!metrics || metrics.length === 0) {
          try {
            const mr = await fetch(`${API_BASE_URL}/api/products/${p.id}/metrics`, { headers: { Authorization: `Bearer ${token}` } });
            if (mr.ok) metrics = (await mr.json()).metrics || [];
          } catch { /* 单个产品失败不影响其它 */ }
        }
        (metrics || []).forEach((m) => {
          options.push({
            id: m.id, name: m.name, unit: m.unit || '', product_id: p.id,
            product_name: p.name, target_value: m.target_value,
          });
        });
      }
      setMetricOptions(options);
    } catch (error) {
      console.error('加载指标失败:', error);
    }
  }, []);

  const loadWidgets = useCallback(async () => {
    setWidgetsLoading(true);
    try {
      const list = await dashboardWidgetService.list();
      setWidgets(list);
    } catch (error) {
      console.error('加载看板失败:', error);
    } finally {
      setWidgetsLoading(false);
    }
  }, []);

  // 事件流卡片用：取各产品最近事件，合并排序后前若干条
  const loadBoardEvents = useCallback(async (products: Array<{ id: number }>) => {
    const token = localStorage.getItem('token');
    if (!token || products.length === 0) return;
    const merged: Array<{ id: number; product_id: number; title: string; event_type: string; created_at: string }> = [];
    await Promise.all(products.map(async (p) => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/screen-events/products/${p.id}/recent?limit=10`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) return;
        const data = await res.json();
        (data.events || []).forEach((e: { id: number; title: string; event_type: string; created_at: string }) => {
          merged.push({ id: e.id, product_id: p.id, title: e.title, event_type: e.event_type, created_at: e.created_at });
        });
      } catch { /* ignore */ }
    }));
    merged.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    setBoardEvents(merged.slice(0, 24));
  }, []);

  useEffect(() => {
    loadWidgets();
    loadMetricOptions();
  }, [loadWidgets, loadMetricOptions]);

  // overview 出来后可以顺带拉事件流
  useEffect(() => {
    if (overview?.products?.length) loadBoardEvents(overview.products);
  }, [overview, loadBoardEvents]);

  const refreshBoard = () => {
    loadWidgets();
  };

  const handleSubmitWidget = async (input: DashboardWidgetInput) => {
    setSavingWidget(true);
    try {
      if (editingWidget) {
        await dashboardWidgetService.update(editingWidget.id, input);
        message.success(t('dashboard.widgetSaved', '卡片已更新'));
      } else {
        await dashboardWidgetService.create({ ...input, order: widgets.length });
        message.success(t('dashboard.widgetSaved', '卡片已更新'));
      }
      setDrawerOpen(false);
      setEditingWidget(null);
      refreshBoard();
    } catch (error: any) {
      message.error(error?.message || t('dashboard.widgetSaveFailed', '保存卡片失败'));
    } finally {
      setSavingWidget(false);
    }
  };

  const handleDeleteWidget = (w: DashboardWidgetModel) => {
    Modal.confirm({
      title: t('dashboard.deleteWidgetTitle', '删除这张卡片？'),
      content: t('dashboard.deleteWidgetDesc', '只会移除看板上的这张卡片，不影响指标与历史数据。'),
      okText: t('common.delete', '删除'),
      okButtonProps: { danger: true },
      cancelText: t('common.cancel'),
      onOk: async () => {
        try {
          await dashboardWidgetService.remove(w.id);
          message.success(t('dashboard.widgetDeleted', '卡片已删除'));
          refreshBoard();
        } catch (error: any) {
          message.error(error?.message || t('dashboard.widgetDeleteFailed', '删除失败'));
        }
      },
    });
  };

  const handleReorder = async (orders: Array<{ id: number; order: number }>) => {
    await dashboardWidgetService.reorder(orders);
    await loadWidgets();
  };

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
      // 四个请求并发：基础统计、桌面聚合、配置体检、新手检查表。
      const [statsRes, overviewRes, healthRes, onboardingRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/dashboard/stats`, { headers }),
        fetch(`${API_BASE_URL}/api/workbench/overview`, { headers }),
        fetch(`${API_BASE_URL}/api/health-check`, { headers }),
        fetch(`${API_BASE_URL}/api/onboarding/checklist`, { headers }),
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
      // 检查表失败时整卡不渲染：首页已有空态引导，不必再叠一条错误提示。
      if (onboardingRes.ok) {
        const onboardingData = await onboardingRes.json();
        setOnboarding(onboardingData.checklist || null);
      }
    } catch (error) {
      console.error('获取仪表板数据失败:', error);
      message.error(t('common.error'));
    } finally {
      setLoading(false);
      setHealthLoading(false);
      setOnboardingLoading(false);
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

  // ---------- 日报一键开启 / 昨日摘要预览 ----------
  /**
   * 建议卡里 digest_off 行的行内动作：开成功后先给一条带「每天几点发给几个渠道」的提示，
   * 再刷新整页数据——刷新会让这张卡消失（建议已解决），所以提示必须先出。
   * 失败原样提示后端原话（例如「产品不存在」「没有可用渠道」），不静默。
   */
  const handleEnableDigest = async (productId: number) => {
    const res = await enableDigest(productId);
    const total = res.enabled + res.already_on;
    message.success(t('dashboard.digestEnabledToast', { time: res.digest_time, channels: total }));
    // 刷新放到下一拍：让建议卡自己先把那一行换成「已开启」，避免刚点完就整块消失。
    setTimeout(() => { void fetchDashboardStats(); }, 600);
    return {
      productId: res.product_id,
      enabled: res.enabled,
      already_on: res.already_on,
      digest_time: res.digest_time,
    };
  };

  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState<DigestPreview | null>(null);
  const [previewProductName, setPreviewProductName] = useState('');

  /**
   * 预览如果多产品：优先给「建议里正被催开日报的那个产品」，否则取第一个。
   * 不做产品选择器——首版只求「能看见长什么样」，选择器会在首页制造第二个下拉。
   */
  const openDigestPreview = async () => {
    const products = overview?.products ?? [];
    if (products.length === 0) return;
    const digestOff = overview?.advice_today?.advices?.find((a) => a.action === 'enable_digest' && a.product_id);
    const product = products.find((p) => p.id === digestOff?.product_id) ?? products[0];
    setPreviewProductName(product.name);
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewData(null);
    try {
      const data = await previewDigest(product.id);
      setPreviewData(data);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('common.error'));
      setPreviewOpen(false);
    } finally {
      setPreviewLoading(false);
    }
  };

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

      {/* 新手检查表：放最前面——对刚注册的用户来说「下一步做什么」比「今天发生了什么」
          更重要。全部完成时不清空整卡，而是收敛成一行完成态：验收要求「全部完成时
          显示完成态」，也让用户知道这套东西确实已经配齐了。 */}
      {!onboardingLoading && onboarding && (
        <div className="dashboard-story-section">
          <Card
            className="dashboard-story-card"
            title={
              <span className="widget-title">
                {t('dashboard.onboardingTitle')}
                <Text className="widget-subtitle">{t('dashboard.onboardingDesc')}</Text>
              </span>
            }
          >
            <OnboardingChecklist checklist={onboarding} onGo={(path) => navigate(path)} />
          </Card>
        </div>
      )}
      {/* 今日战报：后端只给 code + params，句子在这里按 i18n 渲染。
          放在统计卡片之后、自定义看板之前——它是「今天发生了什么」的主叙述，
          比图表更该先被读到；没有数据时也保持一张可读的卡，而不是消失。 */}
      {overview?.today_story && (
        <div className="dashboard-story-section">
          <Card
            className="dashboard-story-card"
            title={
              <span className="widget-title">
                {t('dashboard.storyTitle')}
                <Text className="widget-subtitle">{t('dashboard.storyDesc')}</Text>
              </span>
            }
          >
            <DashboardStoryCard
              story={overview.today_story}
              onGoProducts={() => navigate('/products/create')}
              onSeeBoard={() => navigate('/products')}
            />
          </Card>
        </div>
      )}

      {/* 与上周同日对比：紧跟在战报之后。战报是一句话叙述，这张卡给参照系——
          没有它，「今天 3,100 单」是好是坏读者无从判断。 */}
      {overview?.week_compare && overview.week_compare.metrics && overview.week_compare.metrics.length > 0 && (
        <div className="dashboard-story-section">
          <Card
            className="dashboard-story-card"
            title={
              <span className="widget-title">
                {t('dashboard.weekTitle')}
                <Text className="widget-subtitle">{t('dashboard.weekDesc')}</Text>
              </span>
            }
          >
            <WeekCompareCard
              compare={overview.week_compare}
              onGoProducts={() => navigate('/products/create')}
              onSeeBoard={() => navigate('/products')}
            />
          </Card>
        </div>
      )}

      {/* 动量预测：紧跟在周对比之后。前一张说「比上周同日好多少」，
          这张说「这个速度在加速还是失速、照这样多久到目标」——一个是回看，一个是前瞻。 */}
      {overview?.momentum && overview.momentum.metrics && overview.momentum.metrics.length > 0 && (
        <div className="dashboard-story-section">
          <Card
            className="dashboard-story-card"
            title={
              <span className="widget-title">
                {t('dashboard.momentumTitle')}
                <Text className="widget-subtitle">{t('dashboard.momentumDesc')}</Text>
              </span>
            }
          >
            <MomentumCard
              momentum={overview.momentum}
              onGoProducts={() => navigate('/products/create')}
              onSeeBoard={() => navigate('/products')}
            />
          </Card>
        </div>
      )}

      {/* 月度趋势：放在动量之后、建议之前。它回答的是老板/客户的问题
          「这个月比上个月强不强」，而日/周卡片看不到这个结论。 */}
      {overview?.month_trend && overview.month_trend.code === 'has_data' && overview.month_trend.metrics.length > 0 && (
        <div className="dashboard-story-section">
          <Card
            className="dashboard-story-card"
            title={
              <span className="widget-title">
                {t('dashboard.monthTrendTitle')}
                <Text className="widget-subtitle">{t('dashboard.monthTrendDesc')}</Text>
              </span>
            }
          >
            <MonthTrendCard
              monthTrend={overview.month_trend}
              onSeeBoard={() => navigate('/products')}
            />
          </Card>
        </div>
      )}

      {/* 每日可执行建议：紧跟在动量之后。前面三张卡分别回答「发生了什么」
          「比上周好不好」「速度在变快还是变慢」，这张回答「那我今天该做什么」——
          所有结论最后都要落到一个能动手的下一步，否则看完仍然什么都没变。 */}
      {overview?.advice_today && (
        <div className="dashboard-story-section">
          <Card
            className="dashboard-story-card"
            title={
              <span className="widget-title">
                {t('dashboard.adviceTitle')}
                <Text className="widget-subtitle">{t('dashboard.adviceDesc')}</Text>
              </span>
            }
          >
            <AdviceCard
              advice={overview.advice_today}
              onOpen={(path) => navigate(path)}
              onGoProducts={() => navigate('/products/create')}
              onEnableDigest={handleEnableDigest}
            />
            {/* 摘要预览：日报的价值要先看得见才有人愿意开。
                入口只在首页有产品时出现；打开后展示「昨天的摘要长什么样」。 */}
            {overview.products.length > 0 && (
              <div className="dashboard-digest-preview-entry">
                <Button type="link" icon={<EyeOutlined />} onClick={openDigestPreview}>
                  {t('dashboard.digestPreviewEntry')}
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* 用户自定义看板：Grafana 式可配置卡片 */}
      <DashboardBoard
        widgets={widgets}
        metricOptions={metricOptions}
        events={boardEvents}
        loading={widgetsLoading}
        onAdd={() => { setEditingWidget(null); setDrawerOpen(true); }}
        onEdit={(w) => { setEditingWidget(w); setDrawerOpen(true); }}
        onDelete={handleDeleteWidget}
        onReorder={handleReorder}
        onStartScenario={() => navigate('/scenarios')}
      />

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
                  // 90 秒上手是第一入口：一个名字 + 一个数字就当场响一次；
                  // 场景向导（要更多配置项）降为次入口，留给需要指定仓库/包名的用户。
                  <Empty description={t('dashboard.noMetricData')} image={Empty.PRESENTED_IMAGE_SIMPLE}>
                    <Space direction="vertical" size="small">
                      <Button type="primary" onClick={() => navigate('/quickstart')}>
                        {t('dashboard.emptyQuickstart')}
                      </Button>
                      <Button onClick={() => navigate('/scenarios')}>
                        {t('dashboard.emptyStartScenario')}
                      </Button>
                      <Typography.Text type="secondary">{t('dashboard.emptyQuickstartHint')}</Typography.Text>
                    </Space>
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
                         {/* 这张卡上最容易被忽略、又最要紧的信息：
                              数字是几点的。超过 24 小时没更新时换成警示色，
                              免得把上周的数字当今天的现状。 */}
                          {freshnessAgeText(m.freshness, t) && (
                            <div className={`trend-freshness${m.freshness?.stale ? ' stale' : ''}`}>
                              {freshnessAgeText(m.freshness, t)}
                            </div>
                          )}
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

      <WidgetConfigDrawer
        open={drawerOpen}
        editing={editingWidget}
        metricOptions={metricOptions}
        saving={savingWidget}
        onCancel={() => { setDrawerOpen(false); setEditingWidget(null); }}
        onSubmit={handleSubmitWidget}
      />

      {/* 昨日摘要预览：只读，不发送。规则版摘要的文本由后端渲染，这里原样展示。 */}
      <Modal
        open={previewOpen}
        title={t('dashboard.digestPreviewTitle', { product: previewProductName })}
        footer={<Button onClick={() => setPreviewOpen(false)}>{t('dashboard.digestPreviewClose')}</Button>}
        onCancel={() => setPreviewOpen(false)}
        width={560}
      >
        {previewLoading ? (
          <div className="dashboard-digest-preview-loading">
            <Spin />
          </div>
        ) : previewData ? (
          <div className="dashboard-digest-preview">
            {previewData.stale_metrics ? (
              // 昨天没有新数据的指标不能只藏在正文里：预览是先于发送给人看的，
              // 这里直接给出可点击的修复入口，才回答得「我现在该去做什么」。
              <div className="dashboard-digest-preview-stale">
                <Typography.Text className="dashboard-digest-preview-stale-heading">
                  {t('dashboard.digestPreviewStale', { count: previewData.stale_metrics })}
                </Typography.Text>
                {previewData.stale?.map((s) => (
                  <button
                    key={s.metric_id}
                    type="button"
                    className="dashboard-digest-preview-stale-row"
                    onClick={() => navigate(s.fix_path)}
                  >
                    <span className="dashboard-digest-preview-stale-name">{s.name}</span>
                    <Tag color={s.reason === 'pull_failing' ? 'red' : s.reason === 'never_reported' ? 'orange' : 'default'}>
                      {s.reason === 'pull_failing'
                        ? t('dashboard.digestStalePullFailing')
                        : s.reason === 'never_reported'
                          ? t('dashboard.digestStaleNeverReported')
                          : t('dashboard.digestStaleSilentGap')}
                    </Tag>
                    <span className="dashboard-digest-preview-stale-note">{s.note}</span>
                  </button>
                ))}
              </div>
            ) : null}
            <Typography.Title level={5} className="dashboard-digest-preview-title">
              {previewData.title}
            </Typography.Title>
            <pre className="dashboard-digest-preview-content">{previewData.content}</pre>
            <Typography.Text type="secondary" className="dashboard-digest-preview-note">
              {t('dashboard.digestPreviewNote')}
            </Typography.Text>
          </div>
        ) : (
          <Typography.Text type="secondary">{t('dashboard.digestPreviewEmpty')}</Typography.Text>
        )}
      </Modal>
    </div>
  );
};

export default Dashboard;
