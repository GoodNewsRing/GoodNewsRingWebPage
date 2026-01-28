import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Table,
  Tag,
  message,
  Button,
  Space,
  Typography,
  Tooltip,
  Modal,
  Descriptions,
  Row,
  Col,
} from 'antd';
import {
  ArrowLeftOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  EyeOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import api from '../../services/api';
import './GitHubTaskHistory.css';

const { Title, Text } = Typography;

interface TaskLog {
  id: number;
  task_id: number;
  status: string;
  start_time: string;
  end_time: string;
  duration: number;
  output?: string;
  error?: string;
  created_at: string;
  task?: {
    id: number;
    name: string;
    type: string;
    description: string;
    total_executions?: number;
    success_count?: number;
    error_count?: number;
  };
}

interface LogsResponse {
  logs: TaskLog[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

interface GitHubTaskStats {
  total_executions: number;
  success_count: number;
  error_count: number;
}

const GitHubTaskHistory: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [logs, setLogs] = useState<TaskLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats] = useState<GitHubTaskStats | null>(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const [selectedLog, setSelectedLog] = useState<TaskLog | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  // 获取GitHub任务统计信息
  const fetchGitHubTaskStats = async () => {
    setStatsLoading(true);
    try {
      const response = await api.get('/admin/scheduled-tasks/github/stats');
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch GitHub task statistics:', error);
      message.error(t('githubTaskHistory.messages.fetchStatsFailed'));
    } finally {
      setStatsLoading(false);
    }
  };

  // 获取GitHub任务日志
  const fetchGitHubTaskLogs = async (page = 1, pageSize = 20) => {
    setLoading(true);
    try {
      const response = await api.get('/admin/scheduled-tasks/github/logs', {
        params: { page, page_size: pageSize },
      });
      if (response.data.success) {
        const data: LogsResponse = response.data.data;
        setLogs(data.logs);
        setPagination({
          current: data.page,
          pageSize: data.page_size,
          total: data.total,
        });
      }
    } catch (error) {
      console.error('Failed to fetch GitHub task logs:', error);
      message.error(t('githubTaskHistory.messages.fetchLogsFailed'));
    } finally {
      setLoading(false);
    }
  };

  // 处理表格分页变化
  const handleTableChange = (paginationInfo: any) => {
    fetchGitHubTaskLogs(paginationInfo.current, paginationInfo.pageSize);
  };

  // 刷新数据
  const handleRefresh = () => {
    fetchGitHubTaskStats();
    fetchGitHubTaskLogs(pagination.current, pagination.pageSize);
  };

  // 显示日志详情
  const showLogDetail = (log: TaskLog) => {
    setSelectedLog(log);
    setDetailModalVisible(true);
  };

  // 跳转到任务详情页面
  const goToTaskDetail = (taskId: number, logId?: number) => {
    const query = logId ? `?log_id=${logId}` : '';
    navigate(`/admin/scheduled-tasks/${taskId}${query}`);
  };

  // 清理所有GitHub任务日志
  const handleClearAllLogs = () => {
    Modal.confirm({
      title: t('githubTaskHistory.messages.clearAllLogsConfirm'),
      icon: <ExclamationCircleOutlined />,
      content: t('githubTaskHistory.messages.clearAllLogsDescription'),
      okText: t('githubTaskHistory.messages.clearAllLogsOk'),
      cancelText: t('githubTaskHistory.messages.clearAllLogsCancel'),
      okType: 'danger',
      onOk: async () => {
        try {
          const response = await api.delete('/admin/scheduled-tasks/github/logs');
          if (response.data.success) {
            message.success(t('githubTaskHistory.messages.clearAllLogsSuccess'));
            handleRefresh(); // 刷新列表和统计信息
          } else {
            message.error(t('githubTaskHistory.messages.clearAllLogsFailed'));
          }
        } catch (error) {
          console.error('Failed to clear logs:', error);
          message.error(t('githubTaskHistory.messages.clearAllLogsFailed'));
        }
      },
    });
  };

  // 清理旧日志（一个月之前的）
  const handleCleanupOldLogs = () => {
    Modal.confirm({
      title: t('githubTaskHistory.messages.cleanupOldLogsConfirm'),
      icon: <ExclamationCircleOutlined />,
      content: t('githubTaskHistory.messages.cleanupOldLogsDescription'),
      okText: t('githubTaskHistory.messages.cleanupOldLogsOk'),
      cancelText: t('githubTaskHistory.messages.cleanupOldLogsCancel'),
      okType: 'danger',
      onOk: async () => {
        try {
          const response = await api.post('/admin/scheduled-tasks/cleanup-old-logs');
          if (response.data.success) {
            const deletedCount = response.data.data?.deleted_count || 0;
            message.success(t('githubTaskHistory.messages.cleanupOldLogsSuccess', { count: deletedCount }));
            handleRefresh(); // 刷新列表和统计信息
          } else {
            message.error(t('githubTaskHistory.messages.cleanupOldLogsFailed'));
          }
        } catch (error) {
          console.error('Failed to cleanup old logs:', error);
          message.error(t('githubTaskHistory.messages.cleanupOldLogsFailed'));
        }
      },
    });
  };

  // 关闭详情模态框
  const handleDetailModalClose = () => {
    setDetailModalVisible(false);
    setSelectedLog(null);
  };

  // 获取状态颜色
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'success';
      case 'error':
        return 'error';
      case 'running':
        return 'processing';
      default:
        return 'default';
    }
  };

  // 获取状态图标
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircleOutlined />;
      case 'error':
        return <CloseCircleOutlined />;
      case 'running':
        return <ClockCircleOutlined />;
      default:
        return null;
    }
  };

  // 格式化持续时间
  const formatDuration = (duration: number) => {
    if (duration < 1000) {
      return `${duration}ms`;
    } else if (duration < 60000) {
      return `${(duration / 1000).toFixed(1)}s`;
    } else {
      return `${(duration / 60000).toFixed(1)}m`;
    }
  };

  // 表格列定义
  const columns = [
    {
      title: t('githubTaskHistory.table.taskName'),
      dataIndex: ['task', 'name'],
      key: 'task_name',
      width: 200,
      render: (name: string, record: TaskLog) => (
        <div>
          <div>{name || t('githubTaskHistory.table.unknownTask')}</div>
          <Text type="secondary" style={{ fontSize: '12px' }}>
            ID: {record.task_id}
          </Text>
        </div>
      ),
    },
    {
      title: t('githubTaskHistory.stats.totalExecutions'),
      dataIndex: ['task', 'total_executions'],
      key: 'total_executions',
      width: 120,
      align: 'center' as const,
      render: (value?: number) => value ?? '-',
    },
    {
      title: t('githubTaskHistory.stats.successCount'),
      dataIndex: ['task', 'success_count'],
      key: 'success_count',
      width: 120,
      align: 'center' as const,
      render: (value?: number) => value ?? '-',
    },
    {
      title: t('githubTaskHistory.stats.errorCount'),
      dataIndex: ['task', 'error_count'],
      key: 'error_count',
      width: 120,
      align: 'center' as const,
      render: (value?: number) => value ?? '-',
    },
    {
      title: t('githubTaskHistory.table.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const statusKey = status === 'success' ? 'success' : status === 'error' ? 'failed' : 'running';
        return (
          <Tag color={getStatusColor(status)} icon={getStatusIcon(status)}>
            {t(`githubTaskHistory.status.${statusKey}`)}
          </Tag>
        );
      },
    },
    {
      title: t('githubTaskHistory.table.startTime'),
      dataIndex: 'start_time',
      key: 'start_time',
      width: 160,
      render: (time: string) => new Date(time).toLocaleString(),
    },
    {
      title: t('githubTaskHistory.table.endTime'),
      dataIndex: 'end_time',
      key: 'end_time',
      width: 160,
      render: (time: string) => time ? new Date(time).toLocaleString() : '-',
    },
    {
      title: t('githubTaskHistory.table.duration'),
      dataIndex: 'duration',
      key: 'duration',
      width: 80,
      render: (duration: number) => formatDuration(duration),
    },
    {
      title: t('githubTaskHistory.table.result'),
      key: 'result',
      render: (record: TaskLog) => (
        <div className="execution-result">
          {record.status === 'error' && record.error ? (
            <Tooltip title={record.error} placement="topLeft">
              <Text type="danger" ellipsis style={{ maxWidth: 300 }}>
                {record.error}
              </Text>
            </Tooltip>
          ) : record.output ? (
            <Tooltip title={record.output} placement="topLeft">
              <Text ellipsis style={{ maxWidth: 300 }}>
                {record.output}
              </Text>
            </Tooltip>
          ) : (
            <Text type="secondary">{t('githubTaskHistory.table.noOutput')}</Text>
          )}
        </div>
      ),
    },
    {
      title: t('githubTaskHistory.table.actions'),
      key: 'action',
      width: 80,
      render: (record: TaskLog) => (
        <Tooltip title={t('githubTaskHistory.actions.viewDetails')}>
          <Button
            type="primary"
            size="small"
            icon={<EyeOutlined />}
            onClick={(event) => {
              event.stopPropagation();
              showLogDetail(record);
            }}
          />
        </Tooltip>
      ),
    },
  ];

  useEffect(() => {
    fetchGitHubTaskStats();
    fetchGitHubTaskLogs();
  }, []);

  return (
    <div className="github-task-history">
      <div className="page-header">
        <Space>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/admin/scheduled-tasks')}
          >
            {t('githubTaskHistory.actions.back')}
          </Button>
          <Title level={2} style={{ margin: 0 }}>
            {t('githubTaskHistory.title')}
          </Title>
        </Space>
        <Space>
          <Button
            icon={<DeleteOutlined />}
            onClick={handleClearAllLogs}
            danger
          >
            {t('githubTaskHistory.actions.clearAllLogs')}
          </Button>
          <Button
            icon={<DeleteOutlined />}
            onClick={handleCleanupOldLogs}
          >
            {t('githubTaskHistory.actions.cleanupOldLogs')}
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={handleRefresh}
          >
            {t('githubTaskHistory.actions.refresh')}
          </Button>
        </Space>
      </div>

      {/* 统计信息 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card className="stat-card" loading={statsLoading}>
            <div className="stat-content">
              <div className="stat-value">{stats?.total_executions || 0}</div>
              <div className="stat-label">{t('githubTaskHistory.stats.totalExecutions')}</div>
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card className="stat-card" loading={statsLoading}>
            <div className="stat-content">
              <div className="stat-value success">{stats?.success_count || 0}</div>
              <div className="stat-label">{t('githubTaskHistory.stats.successCount')}</div>
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card className="stat-card" loading={statsLoading}>
            <div className="stat-content">
              <div className="stat-value error">{stats?.error_count || 0}</div>
              <div className="stat-label">{t('githubTaskHistory.stats.errorCount')}</div>
            </div>
          </Card>
        </Col>
      </Row>

      <Card>
        <Table
          columns={columns}
          dataSource={logs}
          rowKey="id"
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) =>
              t('githubTaskHistory.pagination.total', { start: range[0], end: range[1], total }),
          }}
          onChange={handleTableChange}
          scroll={{ x: 1600 }}
          onRow={(record) => ({
            onClick: () => {
              if (record.task_id) {
                goToTaskDetail(record.task_id, record.id);
              }
            },
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      {/* 日志详情模态框 */}
      <Modal
        title={t('githubTaskHistory.detail.title')}
        open={detailModalVisible}
        onCancel={handleDetailModalClose}
        footer={[
          <Button key="close" onClick={handleDetailModalClose}>
            {t('githubTaskHistory.actions.close')}
          </Button>,
        ]}
        width={800}
      >
        {selectedLog && (
          <Descriptions column={1} bordered>
            <Descriptions.Item label={t('githubTaskHistory.detail.taskName')}>
              {selectedLog.task?.name || t('githubTaskHistory.detail.unknownTask')}
            </Descriptions.Item>
            <Descriptions.Item label={t('githubTaskHistory.detail.taskId')}>
              {selectedLog.task_id}
            </Descriptions.Item>
            <Descriptions.Item label={t('githubTaskHistory.detail.logId')}>
              {selectedLog.id}
            </Descriptions.Item>
            <Descriptions.Item label={t('githubTaskHistory.detail.status')}>
              <Tag color={getStatusColor(selectedLog.status)} icon={getStatusIcon(selectedLog.status)}>
                {selectedLog.status === 'success' ? t('githubTaskHistory.status.success') : selectedLog.status === 'error' ? t('githubTaskHistory.status.failed') : t('githubTaskHistory.status.running')}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('githubTaskHistory.detail.startTime')}>
              {new Date(selectedLog.start_time).toLocaleString()}
            </Descriptions.Item>
            <Descriptions.Item label={t('githubTaskHistory.detail.endTime')}>
              {selectedLog.end_time ? new Date(selectedLog.end_time).toLocaleString() : '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t('githubTaskHistory.detail.duration')}>
              {formatDuration(selectedLog.duration)}
            </Descriptions.Item>
            <Descriptions.Item label={t('githubTaskHistory.detail.createdAt')}>
              {new Date(selectedLog.created_at).toLocaleString()}
            </Descriptions.Item>
            {selectedLog.output && (
              <Descriptions.Item label={t('githubTaskHistory.detail.output')}>
                <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {selectedLog.output}
                </pre>
              </Descriptions.Item>
            )}
            {selectedLog.error && (
              <Descriptions.Item label={t('githubTaskHistory.detail.error')}>
                <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#ff4d4f' }}>
                  {selectedLog.error}
                </pre>
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

export default GitHubTaskHistory;
