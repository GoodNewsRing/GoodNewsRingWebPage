import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Row,
  Col,
  Statistic,
  Typography,
  Space,
  Divider,
  Alert,
} from 'antd';
import {
  UserOutlined,
  ScheduleOutlined,
  DashboardOutlined,
  TeamOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import './AdminDashboard.css';

const { Title, Paragraph } = Typography;

interface AdminStats {
  total_users: number;
  active_users: number;
  banned_users: number;
  admin_users: number;
  total_tasks: number;
  active_tasks: number;
  error_tasks: number;
  today_executions: number;
}

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  // 获取管理员统计信息
  const fetchAdminStats = async () => {
    setLoading(true);
    try {
      const [userStatsResponse, taskStatsResponse] = await Promise.all([
        api.get('/admin/users/stats'),
        api.get('/admin/scheduled-tasks/stats'),
      ]);

      if (userStatsResponse.data.success && taskStatsResponse.data.success) {
        const userStats = userStatsResponse.data.data;
        const taskStats = taskStatsResponse.data.data;
        
        setStats({
          total_users: userStats.total_users,
          active_users: userStats.active_users,
          banned_users: userStats.banned_users,
          admin_users: userStats.admin_users,
          total_tasks: taskStats.total_tasks,
          active_tasks: taskStats.active_tasks,
          error_tasks: taskStats.error_tasks,
          today_executions: taskStats.today_executions,
        });
      }
    } catch (error) {
      console.error('Failed to fetch admin stats:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminStats();
  }, []);

  // 快速导航卡片数据
  const quickActions = [
    {
      title: t('adminDashboard.quickAction.users.title'),
      description: t('adminDashboard.quickAction.users.description'),
      icon: <UserOutlined />,
      path: '/admin/users',
      color: '#1890ff',
      stats: stats ? t('adminDashboard.quickAction.users.stats', { count: stats.total_users }) : t('adminDashboard.loading'),
    },
    {
      title: t('adminDashboard.quickAction.tasks.title'),
      description: t('adminDashboard.quickAction.tasks.description'),
      icon: <ScheduleOutlined />,
      path: '/admin/scheduled-tasks',
      color: '#52c41a',
      stats: stats ? t('adminDashboard.quickAction.tasks.stats', { count: stats.total_tasks }) : t('adminDashboard.loading'),
    },
  ];

  return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <Title level={2}>
          <DashboardOutlined /> {t('adminDashboard.title')}
        </Title>
        <Paragraph>
          {t('adminDashboard.welcome', { username: user?.username })}
        </Paragraph>
      </div>

      {/* 系统状态提醒 */}
      {stats && stats.error_tasks > 0 && (
        <Alert
          message={t('adminDashboard.systemAlert')}
          description={t('adminDashboard.errorTasksAlert', { count: stats.error_tasks })}
          type="warning"
          showIcon
          closable
          style={{ marginBottom: '24px' }}
        />
      )}

      {/* 统计信息概览 */}
      <Card title={t('adminDashboard.systemOverview')} className="stats-card" loading={loading}>
        <Row gutter={[16, 16]}>
          <Col xs={12} sm={12} md={6} lg={6}>
            <Card className="stat-item">
              <Statistic
                title={t('adminDashboard.stats.totalUsers')}
                value={stats?.total_users || 0}
                prefix={<TeamOutlined />}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={12} md={6} lg={6}>
            <Card className="stat-item">
              <Statistic
                title={t('adminDashboard.stats.activeUsers')}
                value={stats?.active_users || 0}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={12} md={6} lg={6}>
            <Card className="stat-item">
              <Statistic
                title={t('adminDashboard.stats.totalTasks')}
                value={stats?.total_tasks || 0}
                prefix={<ClockCircleOutlined />}
                valueStyle={{ color: '#722ed1' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={12} md={6} lg={6}>
            <Card className="stat-item">
              <Statistic
                title={t('adminDashboard.stats.todayExecutions')}
                value={stats?.today_executions || 0}
                prefix={<ScheduleOutlined />}
                valueStyle={{ color: '#fa8c16' }}
              />
            </Card>
          </Col>
        </Row>
      </Card>

      <Divider />

      {/* 快速操作 */}
      <Card title={t('adminDashboard.quickActions')} className="quick-actions-card">
        <Row gutter={[16, 16]}>
          {quickActions.map((action, index) => (
            <Col xs={24} sm={12} md={12} lg={12} key={index}>
              <Card
                className="action-card"
                hoverable
                onClick={() => navigate(action.path)}
              >
                <div className="action-content">
                  <div className="action-icon" style={{ color: action.color }}>
                    {action.icon}
                  </div>
                  <div className="action-info">
                    <Title level={4} style={{ margin: 0, color: action.color }}>
                      {action.title}
                    </Title>
                    <Paragraph style={{ margin: '8px 0', color: '#666' }}>
                      {action.description}
                    </Paragraph>
                    <div className="action-stats">
                      {action.stats}
                    </div>
                  </div>
                  <div className="action-arrow">
                    <RightOutlined />
                  </div>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>

      {/* 系统状态详情 */}
      {stats && (
        <Card title={t('adminDashboard.systemStatusDetail')} className="system-status-card">
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={8}>
              <div className="status-item">
                <div className="status-label">{t('adminDashboard.statusDetail.userStatus')}</div>
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  <div className="status-detail">
                    <span>{t('adminDashboard.statusDetail.normalUsers')}</span>
                    <span className="status-value success">{stats.active_users}</span>
                  </div>
                  <div className="status-detail">
                    <span>{t('adminDashboard.statusDetail.bannedUsersLabel')}</span>
                    <span className="status-value error">{stats.banned_users}</span>
                  </div>
                  <div className="status-detail">
                    <span>{t('adminDashboard.statusDetail.adminUsersLabel')}</span>
                    <span className="status-value info">{stats.admin_users}</span>
                  </div>
                </Space>
              </div>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div className="status-item">
                <div className="status-label">{t('adminDashboard.statusDetail.taskStatus')}</div>
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  <div className="status-detail">
                    <span>{t('adminDashboard.statusDetail.activeTasksLabel')}</span>
                    <span className="status-value success">{stats.active_tasks}</span>
                  </div>
                  <div className="status-detail">
                    <span>{t('adminDashboard.statusDetail.errorTasksLabel')}</span>
                    <span className="status-value error">{stats.error_tasks}</span>
                  </div>
                  <div className="status-detail">
                    <span>{t('adminDashboard.statusDetail.totalTasksLabel')}</span>
                    <span className="status-value info">{stats.total_tasks}</span>
                  </div>
                </Space>
              </div>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div className="status-item">
                <div className="status-label">{t('adminDashboard.statusDetail.executionStats')}</div>
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  <div className="status-detail">
                    <span>{t('adminDashboard.statusDetail.todayExecutionsLabel')}</span>
                    <span className="status-value info">{stats.today_executions}</span>
                  </div>
                  <div className="status-detail">
                    <span>{t('adminDashboard.statusDetail.systemStatus')}</span>
                    <span className="status-value success">{t('adminDashboard.statusDetail.systemRunning')}</span>
                  </div>
                </Space>
              </div>
            </Col>
          </Row>
        </Card>
      )}
    </div>
  );
};

export default AdminDashboard;
