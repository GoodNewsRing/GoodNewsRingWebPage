import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
      console.error('获取管理员统计信息失败:', error);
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
      title: '用户管理',
      description: '管理系统用户，设置权限和状态',
      icon: <UserOutlined />,
      path: '/admin/users',
      color: '#1890ff',
      stats: stats ? `${stats.total_users} 个用户` : '加载中...',
    },
    {
      title: '定时任务',
      description: '管理系统定时任务和调度',
      icon: <ScheduleOutlined />,
      path: '/admin/scheduled-tasks',
      color: '#52c41a',
      stats: stats ? `${stats.total_tasks} 个任务` : '加载中...',
    },
  ];

  return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <Title level={2}>
          <DashboardOutlined /> 管理员控制台
        </Title>
        <Paragraph>
          欢迎回来，{user?.username}！这里是系统管理中心，您可以管理用户、监控任务状态。
        </Paragraph>
      </div>

      {/* 系统状态提醒 */}
      {stats && stats.error_tasks > 0 && (
        <Alert
          message="系统提醒"
          description={`当前有 ${stats.error_tasks} 个定时任务出现错误，请及时处理。`}
          type="warning"
          showIcon
          closable
          style={{ marginBottom: '24px' }}
        />
      )}

      {/* 统计信息概览 */}
      <Card title="系统概览" className="stats-card" loading={loading}>
        <Row gutter={[16, 16]}>
          <Col xs={12} sm={12} md={6} lg={6}>
            <Card className="stat-item">
              <Statistic
                title="总用户数"
                value={stats?.total_users || 0}
                prefix={<TeamOutlined />}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={12} md={6} lg={6}>
            <Card className="stat-item">
              <Statistic
                title="活跃用户"
                value={stats?.active_users || 0}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={12} md={6} lg={6}>
            <Card className="stat-item">
              <Statistic
                title="定时任务"
                value={stats?.total_tasks || 0}
                prefix={<ClockCircleOutlined />}
                valueStyle={{ color: '#722ed1' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={12} md={6} lg={6}>
            <Card className="stat-item">
              <Statistic
                title="今日执行"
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
      <Card title="快速操作" className="quick-actions-card">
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
        <Card title="系统状态详情" className="system-status-card">
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={8}>
              <div className="status-item">
                <div className="status-label">用户状态</div>
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  <div className="status-detail">
                    <span>正常用户：</span>
                    <span className="status-value success">{stats.active_users}</span>
                  </div>
                  <div className="status-detail">
                    <span>封禁用户：</span>
                    <span className="status-value error">{stats.banned_users}</span>
                  </div>
                  <div className="status-detail">
                    <span>管理员：</span>
                    <span className="status-value info">{stats.admin_users}</span>
                  </div>
                </Space>
              </div>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div className="status-item">
                <div className="status-label">任务状态</div>
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  <div className="status-detail">
                    <span>活跃任务：</span>
                    <span className="status-value success">{stats.active_tasks}</span>
                  </div>
                  <div className="status-detail">
                    <span>错误任务：</span>
                    <span className="status-value error">{stats.error_tasks}</span>
                  </div>
                  <div className="status-detail">
                    <span>总任务数：</span>
                    <span className="status-value info">{stats.total_tasks}</span>
                  </div>
                </Space>
              </div>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div className="status-item">
                <div className="status-label">执行统计</div>
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  <div className="status-detail">
                    <span>今日执行：</span>
                    <span className="status-value info">{stats.today_executions}</span>
                  </div>
                  <div className="status-detail">
                    <span>系统状态：</span>
                    <span className="status-value success">正常运行</span>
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
