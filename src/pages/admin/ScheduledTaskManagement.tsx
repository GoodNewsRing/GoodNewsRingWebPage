import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Table,
  Card,
  Button,
  Space,
  Tag,
  Modal,
  message,
  Select,
  Statistic,
  Row,
  Col,
  Typography,
  Progress,
  Tooltip,
} from 'antd';
import {
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  EyeOutlined,

  PauseCircleOutlined,
  InfoCircleOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import api from '../../services/api';

const { Option } = Select;
const { Title, Text } = Typography;

interface ScheduledTask {
  id: number;
  name: string;
  type: string;
  description: string;
  cron_expr: string;
  status: 'active' | 'inactive' | 'error';
  config: string;
  last_run_at?: string;
  next_run_at?: string;
  run_count: number;
  success_count: number;
  error_count: number;
  last_error?: string;
  created_at: string;
  updated_at: string;
}

interface TaskStats {
  total_tasks: number;
  active_tasks: number;
  error_tasks: number;
  today_executions: number;
  today_successes: number;
}

interface TaskListResponse {
  tasks: ScheduledTask[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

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
}

const ScheduledTaskManagement: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<ScheduledTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<TaskStats | null>(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [logsModalVisible, setLogsModalVisible] = useState(false);
  const [taskLogs, setTaskLogs] = useState<TaskLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // 获取任务统计信息
  const fetchTaskStats = async () => {
    try {
      const response = await api.get('/admin/scheduled-tasks/stats');
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch task statistics:', error);
    }
  };

  // 获取任务列表
  const fetchTasks = async (page = 1, pageSize = 20, status = '', type = '') => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: pageSize,
        status: status || undefined,
        type: type || undefined,
      };

      const response = await api.get('/admin/scheduled-tasks', { params });
      if (response.data.success) {
        const data: TaskListResponse = response.data.data;
        setTasks(data.tasks);
        setPagination({
          current: data.page,
          pageSize: data.page_size,
          total: data.total,
        });
      }
    } catch (error) {
      console.error('Failed to fetch task list:', error);
      message.error(t('scheduledTasks.management.messages.fetchTasksFailed'));
    } finally {
      setLoading(false);
    }
  };

  // 获取任务日志
  const fetchTaskLogs = async (taskId: number, page = 1, pageSize = 20) => {
    setLogsLoading(true);
    try {
      const response = await api.get(`/admin/scheduled-tasks/${taskId}/logs`, {
        params: { page, page_size: pageSize },
      });
      if (response.data.success) {
        setTaskLogs(response.data.data.logs);
      }
    } catch (error) {
      console.error('Failed to fetch task logs:', error);
      message.error(t('scheduledTasks.management.messages.fetchLogsFailed'));
    } finally {
      setLogsLoading(false);
    }
  };

  // 显示任务日志
  const showTaskLogs = (taskId: number) => {
    setLogsModalVisible(true);
    fetchTaskLogs(taskId);
  };

  // 处理状态过滤
  const handleStatusFilter = (value: string) => {
    setStatusFilter(value);
    fetchTasks(1, pagination.pageSize, value, typeFilter);
  };

  // 处理类型过滤
  const handleTypeFilter = (value: string) => {
    setTypeFilter(value);
    fetchTasks(1, pagination.pageSize, statusFilter, value);
  };

  // 处理分页变化
  const handleTableChange = (paginationInfo: any) => {
    fetchTasks(paginationInfo.current, paginationInfo.pageSize, statusFilter, typeFilter);
  };

  // 刷新数据
  const handleRefresh = () => {
    fetchTasks(pagination.current, pagination.pageSize, statusFilter, typeFilter);
    fetchTaskStats();
  };

  // 获取状态标签
  const getStatusTag = (status: string) => {
    switch (status) {
      case 'active':
        return <Tag color="green" icon={<CheckCircleOutlined />}>{t('scheduledTasks.status.active')}</Tag>;
      case 'inactive':
        return <Tag color="default" icon={<PauseCircleOutlined />}>{t('scheduledTasks.status.inactive')}</Tag>;
      case 'error':
        return <Tag color="red" icon={<ExclamationCircleOutlined />}>{t('scheduledTasks.status.error')}</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  // 获取任务类型标签
  const getTypeTag = (type: string) => {
    const typeMap: { [key: string]: { color: string; key: string } } = {
      github_sync: { color: 'blue', key: 'github_sync' },
      metric_report: { color: 'green', key: 'metric_report' },
      data_cleanup: { color: 'orange', key: 'data_cleanup' },
      system_monitor: { color: 'purple', key: 'system_monitor' },
      custom: { color: 'default', key: 'custom' },
    };
    const typeInfo = typeMap[type];
    if (typeInfo) {
      return <Tag color={typeInfo.color}>{t(`scheduledTasks.types.${typeInfo.key}`)}</Tag>;
    }
    return <Tag color="default">{type}</Tag>;
  };

  // 计算成功率
  const getSuccessRate = (task: ScheduledTask) => {
    if (task.run_count === 0) return 0;
    return Math.round((task.success_count / task.run_count) * 100);
  };



  // 删除任务
  const handleDeleteTask = async (task: ScheduledTask) => {
    Modal.confirm({
      title: t('scheduledTasks.management.messages.deleteConfirm'),
      content: t('scheduledTasks.management.messages.deleteDescription', { name: task.name }),
      okText: t('scheduledTasks.management.messages.deleteOk'),
      okType: 'danger',
      cancelText: t('scheduledTasks.management.messages.deleteCancel'),
      onOk: async () => {
        try {
          const response = await api.delete(`/admin/scheduled-tasks/${task.id}`);
          if (response.data.success) {
            message.success(t('scheduledTasks.management.messages.deleteSuccess'));
            fetchTasks(); // 重新加载任务列表
            fetchTaskStats(); // 重新加载统计信息
          }
        } catch (error: any) {
          message.error(error.response?.data?.error || t('scheduledTasks.management.messages.deleteFailed'));
        }
      },
    });
  };

  useEffect(() => {
    fetchTasks();
    fetchTaskStats();
  }, []);

  const columns = [
    {
      title: t('scheduledTasks.management.table.taskName'),
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: ScheduledTask) => (
        <div>
          <div style={{ fontWeight: 'bold' }}>{text}</div>
          <div style={{ fontSize: '12px', color: '#666' }}>{record.description}</div>
        </div>
      ),
    },
    {
      title: t('scheduledTasks.management.table.type'),
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => getTypeTag(type),
    },
    {
      title: t('scheduledTasks.management.table.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status),
    },
    {
      title: t('scheduledTasks.management.table.cronExpr'),
      dataIndex: 'cron_expr',
      key: 'cron_expr',
      render: (text: string) => <Text code>{text}</Text>,
    },
    {
      title: t('scheduledTasks.management.table.executionStats'),
      key: 'stats',
      render: (record: ScheduledTask) => (
        <div>
          <div>{t('scheduledTasks.management.table.total')}: {record.run_count}</div>
          <div>{t('scheduledTasks.management.table.success')}: {record.success_count}</div>
          <div>{t('scheduledTasks.management.table.failed')}: {record.error_count}</div>
          <Progress
            percent={getSuccessRate(record)}
            size="small"
            status={getSuccessRate(record) < 80 ? 'exception' : 'success'}
          />
        </div>
      ),
    },
    {
      title: t('scheduledTasks.management.table.lastRun'),
      dataIndex: 'last_run_at',
      key: 'last_run_at',
      render: (text: string) => text ? new Date(text).toLocaleString() : '-',
    },
    {
      title: t('scheduledTasks.management.table.actions'),
      key: 'action',
      render: (record: ScheduledTask) => (
        // 行点击会跳详情，操作列整体停住冒泡，按钮才落到自己的目标上。
        <Space onClick={(e) => e.stopPropagation()}>
          <Tooltip title={record.type === 'github_sync' ? t('scheduledTasks.management.actions.viewHistory') : t('scheduledTasks.management.actions.viewDetails')}>
            <Button
              size="small"
              icon={<InfoCircleOutlined />}
              onClick={() => {
                if (record.type === 'github_sync') {
                  navigate('/admin/scheduled-tasks/github/history');
                } else {
                  navigate(`/admin/scheduled-tasks/${record.id}`);
                }
              }}
            />
          </Tooltip>
          <Tooltip title={t('scheduledTasks.management.actions.viewLogs')}>
            <Button
              type="primary"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => showTaskLogs(record.id)}
            />
          </Tooltip>
          <Tooltip title={t('scheduledTasks.management.actions.delete')}>
            <Button
              danger
              size="small"
              icon={<DeleteOutlined />}
              onClick={() => handleDeleteTask(record)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const logColumns = [
    {
      title: t('scheduledTasks.management.logs.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const color = status === 'success' ? 'green' : status === 'error' ? 'red' : 'orange';
        const statusKey = status === 'success' ? 'success' : status === 'error' ? 'failed' : 'running';
        return <Tag color={color}>{t(`scheduledTasks.status.${statusKey}`)}</Tag>;
      },
    },
    {
      title: t('scheduledTasks.management.logs.startTime'),
      dataIndex: 'start_time',
      key: 'start_time',
      render: (text: string) => new Date(text).toLocaleString(),
    },
    {
      title: t('scheduledTasks.management.logs.endTime'),
      dataIndex: 'end_time',
      key: 'end_time',
      render: (text: string) => new Date(text).toLocaleString(),
    },
    {
      title: t('scheduledTasks.management.logs.duration'),
      dataIndex: 'duration',
      key: 'duration',
    },
    {
      title: t('scheduledTasks.management.logs.outputError'),
      key: 'output',
      render: (record: TaskLog) => (
        <div style={{ maxWidth: '300px' }}>
          {record.output && (
            <div>
              <Text strong>{t('scheduledTasks.management.logs.output')}:</Text>
              <div style={{ fontSize: '12px', color: '#666' }}>
                {record.output.length > 100 ? `${record.output.substring(0, 100)}...` : record.output}
              </div>
            </div>
          )}
          {record.error && (
            <div>
              <Text strong style={{ color: 'red' }}>{t('scheduledTasks.management.logs.error')}:</Text>
              <div style={{ fontSize: '12px', color: 'red' }}>
                {record.error.length > 100 ? `${record.error.substring(0, 100)}...` : record.error}
              </div>
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>{t('scheduledTasks.management.title')}</Title>
      
      {/* 统计信息 */}
      {stats && (
        <Row gutter={16} style={{ marginBottom: '24px' }}>
          <Col span={6}>
            <Card>
              <Statistic title={t('scheduledTasks.management.stats.totalTasks')} value={stats.total_tasks} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title={t('scheduledTasks.management.stats.activeTasks')} value={stats.active_tasks} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title={t('scheduledTasks.management.stats.errorTasks')} value={stats.error_tasks} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title={t('scheduledTasks.management.stats.todayExecutions')} value={stats.today_executions} />
            </Card>
          </Col>
        </Row>
      )}

      {/* 过滤器 */}
      <Card style={{ marginBottom: '16px' }}>
        <Space>
          <Select
            placeholder={t('scheduledTasks.management.filters.statusPlaceholder')}
            value={statusFilter}
            onChange={handleStatusFilter}
            style={{ width: 120 }}
            allowClear
          >
            <Option value="active">{t('scheduledTasks.status.active')}</Option>
            <Option value="inactive">{t('scheduledTasks.status.inactive')}</Option>
            <Option value="error">{t('scheduledTasks.status.error')}</Option>
          </Select>
          <Select
            placeholder={t('scheduledTasks.management.filters.typePlaceholder')}
            value={typeFilter}
            onChange={handleTypeFilter}
            style={{ width: 150 }}
            allowClear
          >
            <Option value="github_sync">{t('scheduledTasks.types.github_sync')}</Option>
            <Option value="metric_report">{t('scheduledTasks.types.metric_report')}</Option>
            <Option value="data_cleanup">{t('scheduledTasks.types.data_cleanup')}</Option>
            <Option value="system_monitor">{t('scheduledTasks.types.system_monitor')}</Option>
            <Option value="custom">{t('scheduledTasks.types.custom')}</Option>
          </Select>
          <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
            {t('scheduledTasks.management.actions.refresh')}
          </Button>
        </Space>
      </Card>

      {/* 任务列表 */}
      <Card>
        <Table
          columns={columns}
          dataSource={tasks}
          rowKey="id"
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) =>
              t('scheduledTasks.management.pagination.total', { start: range[0], end: range[1], total }),
          }}
          onChange={handleTableChange}
          onRow={(record) => ({
            onClick: () => {
              // 如果是GitHub同步任务，跳转到历史记录页面
              if (record.type === 'github_sync') {
                navigate('/admin/scheduled-tasks/github/history');
              } else {
                navigate(`/admin/scheduled-tasks/${record.id}`);
              }
            },
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      {/* 任务日志模态框 */}
      <Modal
        title={t('scheduledTasks.management.logs.modalTitle')}
        open={logsModalVisible}
        onCancel={() => setLogsModalVisible(false)}
        footer={null}
        width={1000}
      >
        <Table
          columns={logColumns}
          dataSource={taskLogs}
          rowKey="id"
          loading={logsLoading}
          size="small"
          pagination={{
            pageSize: 10,
            showSizeChanger: false,
          }}
        />
      </Modal>
    </div>
  );
};

export default ScheduledTaskManagement;
