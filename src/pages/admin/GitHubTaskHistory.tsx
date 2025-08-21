import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
      console.error('获取GitHub任务统计信息失败:', error);
      message.error('获取GitHub任务统计信息失败');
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
      console.error('获取GitHub任务日志失败:', error);
      message.error('获取GitHub任务日志失败');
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
  const goToTaskDetail = (taskId: number) => {
    navigate(`/admin/scheduled-tasks/${taskId}`);
  };

  // 清理所有GitHub任务日志
  const handleClearAllLogs = () => {
    Modal.confirm({
      title: '确认清理所有日志',
      icon: <ExclamationCircleOutlined />,
      content: '此操作将删除所有GitHub任务的执行日志，且无法恢复。确定要继续吗？',
      okText: '确定',
      cancelText: '取消',
      okType: 'danger',
      onOk: async () => {
        try {
          const response = await api.delete('/admin/scheduled-tasks/github/logs');
          if (response.data.success) {
            message.success('所有GitHub任务日志清理成功');
            handleRefresh(); // 刷新列表和统计信息
          } else {
            message.error('清理日志失败');
          }
        } catch (error) {
          console.error('清理日志失败:', error);
          message.error('清理日志失败');
        }
      },
    });
  };

  // 清理旧日志（一个月之前的）
  const handleCleanupOldLogs = () => {
    Modal.confirm({
      title: '确认清理旧日志',
      icon: <ExclamationCircleOutlined />,
      content: '此操作将删除一个月之前的所有任务日志，且无法恢复。确定要继续吗？',
      okText: '确定',
      cancelText: '取消',
      okType: 'danger',
      onOk: async () => {
        try {
          const response = await api.post('/admin/scheduled-tasks/cleanup-old-logs');
          if (response.data.success) {
            const deletedCount = response.data.data?.deleted_count || 0;
            message.success(`旧日志清理成功，共删除 ${deletedCount} 条记录`);
            handleRefresh(); // 刷新列表和统计信息
          } else {
            message.error('清理旧日志失败');
          }
        } catch (error) {
          console.error('清理旧日志失败:', error);
          message.error('清理旧日志失败');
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
      title: '任务名称',
      dataIndex: ['task', 'name'],
      key: 'task_name',
      width: 200,
      render: (name: string, record: TaskLog) => (
        <div>
          <div>{name || '未知任务'}</div>
          <Text type="secondary" style={{ fontSize: '12px' }}>
            ID: {record.task_id}
          </Text>
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={getStatusColor(status)} icon={getStatusIcon(status)}>
          {status === 'success' ? '成功' : status === 'error' ? '失败' : '运行中'}
        </Tag>
      ),
    },
    {
      title: '开始时间',
      dataIndex: 'start_time',
      key: 'start_time',
      width: 160,
      render: (time: string) => new Date(time).toLocaleString(),
    },
    {
      title: '结束时间',
      dataIndex: 'end_time',
      key: 'end_time',
      width: 160,
      render: (time: string) => time ? new Date(time).toLocaleString() : '-',
    },
    {
      title: '耗时',
      dataIndex: 'duration',
      key: 'duration',
      width: 80,
      render: (duration: number) => formatDuration(duration),
    },
    {
      title: '执行结果',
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
            <Text type="secondary">无输出</Text>
          )}
        </div>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 80,
      render: (record: TaskLog) => (
        <Tooltip title="查看详情">
          <Button
            type="primary"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => showLogDetail(record)}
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
            返回
          </Button>
          <Title level={2} style={{ margin: 0 }}>
            GitHub定时任务历史记录
          </Title>
        </Space>
        <Space>
          <Button
            icon={<DeleteOutlined />}
            onClick={handleClearAllLogs}
            danger
          >
            清理所有日志
          </Button>
          <Button
            icon={<DeleteOutlined />}
            onClick={handleCleanupOldLogs}
          >
            清理旧日志
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={handleRefresh}
          >
            刷新
          </Button>
        </Space>
      </div>

      {/* 统计信息 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card className="stat-card" loading={statsLoading}>
            <div className="stat-content">
              <div className="stat-value">{stats?.total_executions || 0}</div>
              <div className="stat-label">总执行次数</div>
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card className="stat-card" loading={statsLoading}>
            <div className="stat-content">
              <div className="stat-value success">{stats?.success_count || 0}</div>
              <div className="stat-label">成功次数</div>
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card className="stat-card" loading={statsLoading}>
            <div className="stat-content">
              <div className="stat-value error">{stats?.error_count || 0}</div>
              <div className="stat-label">失败次数</div>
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
              `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
          }}
          onChange={handleTableChange}
          scroll={{ x: 1300 }}
          onRow={(record) => ({
            onClick: () => {
              if (record.task_id) {
                goToTaskDetail(record.task_id);
              }
            },
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      {/* 日志详情模态框 */}
      <Modal
        title="日志详情"
        open={detailModalVisible}
        onCancel={handleDetailModalClose}
        footer={[
          <Button key="close" onClick={handleDetailModalClose}>
            关闭
          </Button>,
        ]}
        width={800}
      >
        {selectedLog && (
          <Descriptions column={1} bordered>
            <Descriptions.Item label="任务名称">
              {selectedLog.task?.name || '未知任务'}
            </Descriptions.Item>
            <Descriptions.Item label="任务ID">
              {selectedLog.task_id}
            </Descriptions.Item>
            <Descriptions.Item label="日志ID">
              {selectedLog.id}
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag color={getStatusColor(selectedLog.status)} icon={getStatusIcon(selectedLog.status)}>
                {selectedLog.status === 'success' ? '成功' : selectedLog.status === 'error' ? '失败' : '运行中'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="开始时间">
              {new Date(selectedLog.start_time).toLocaleString()}
            </Descriptions.Item>
            <Descriptions.Item label="结束时间">
              {selectedLog.end_time ? new Date(selectedLog.end_time).toLocaleString() : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="耗时">
              {formatDuration(selectedLog.duration)}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {new Date(selectedLog.created_at).toLocaleString()}
            </Descriptions.Item>
            {selectedLog.output && (
              <Descriptions.Item label="输出信息">
                <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {selectedLog.output}
                </pre>
              </Descriptions.Item>
            )}
            {selectedLog.error && (
              <Descriptions.Item label="错误信息">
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
