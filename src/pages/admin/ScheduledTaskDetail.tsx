import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Descriptions,
  Button,
  Table,
  Tag,
  message,
  Spin,
  Space,
  Modal,
  Typography,

  Row,
  Col,
} from 'antd';
import {
  ArrowLeftOutlined,
  EditOutlined,
  ReloadOutlined,

  DeleteOutlined,
} from '@ant-design/icons';
import api from '../../services/api';
import CronEditor from '../../components/CronEditor/CronEditor';
import './ScheduledTaskDetail.css';

const { Title, Text } = Typography;

interface ScheduledTask {
  id: number;
  name: string;
  type: string;
  description: string;
  cron_expr: string;
  status: string;
  config: string;
  created_at: string;
  updated_at: string;
  last_run_at?: string;
  next_run_at?: string;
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

interface LogsResponse {
  logs: TaskLog[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

const ScheduledTaskDetail: React.FC = () => {
  const { taskId } = useParams<{ taskId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const logId = useMemo(() => {
    const logIdParam = searchParams.get('log_id');
    if (!logIdParam) return undefined;
    const parsedLogId = Number(logIdParam);
    return Number.isFinite(parsedLogId) ? parsedLogId : undefined;
  }, [searchParams]);
  const [task, setTask] = useState<ScheduledTask | null>(null);
  const [logs, setLogs] = useState<TaskLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(false);
  const [cronEditorVisible, setCronEditorVisible] = useState(false);
  const [logsPage, setLogsPage] = useState(1);
  const [logsTotal, setLogsTotal] = useState(0);

  // 获取任务详情
  const fetchTaskDetail = async () => {
    if (!taskId) return;
    
    try {
      setLoading(true);
      const response = await api.get(`/admin/scheduled-tasks/${taskId}`);
      if (response.data.success) {
        setTask(response.data.data);
      } else {
        message.error(t('scheduledTasks.detail.messages.fetchDetailFailed'));
      }
    } catch (error) {
      console.error('Failed to fetch task details:', error);
      message.error(t('scheduledTasks.detail.messages.fetchDetailFailed'));
    } finally {
      setLoading(false);
    }
  };

  // 获取任务日志
  const fetchTaskLogs = async (page: number = 1, logIdFilter?: number) => {
    if (!taskId) return;
    
    try {
      setLogsLoading(true);
      const response = await api.get(`/admin/scheduled-tasks/${taskId}/logs`, {
        params: {
          page,
          page_size: 10,
          ...(Number.isFinite(logIdFilter) ? { log_id: logIdFilter } : {}),
        }
      });
      if (response.data.success) {
        const data: LogsResponse = response.data.data;
        setLogs(data.logs);
        setLogsTotal(data.total);
        setLogsPage(page);
      } else {
        message.error(t('scheduledTasks.detail.messages.fetchLogsFailed'));
      }
    } catch (error) {
      console.error('Failed to fetch task logs:', error);
      message.error(t('scheduledTasks.detail.messages.fetchLogsFailed'));
    } finally {
      setLogsLoading(false);
    }
  };

  // 更新Cron表达式
  const handleUpdateCron = async (cronExpr: string) => {
    if (!taskId) return;

    try {
      const response = await api.put(`/admin/scheduled-tasks/${taskId}/cron`, {
        cron_expr: cronExpr
      });
      if (response.data.success) {
        message.success(t('scheduledTasks.detail.messages.updateCronSuccess'));
        setCronEditorVisible(false);
        fetchTaskDetail(); // 重新获取任务详情
      } else {
        message.error(t('scheduledTasks.detail.messages.updateCronFailed'));
      }
    } catch (error) {
      console.error('Failed to update cron expression:', error);
      message.error(t('scheduledTasks.detail.messages.updateCronFailed'));
    }
  };

  // 清空任务日志
  const handleClearLogs = async () => {
    if (!taskId) return;

    Modal.confirm({
      title: t('scheduledTasks.detail.messages.clearLogsConfirm'),
      content: t('scheduledTasks.detail.messages.clearLogsDescription'),
      okText: t('scheduledTasks.detail.messages.clearLogsOk'),
      cancelText: t('scheduledTasks.detail.messages.clearLogsCancel'),
      okType: 'danger',
      onOk: async () => {
        try {
          const response = await api.delete(`/admin/scheduled-tasks/${taskId}/logs`);
          if (response.data.success) {
            message.success(t('scheduledTasks.detail.messages.clearLogsSuccess'));
            fetchTaskLogs(1); // 重新获取日志列表
          } else {
            message.error(t('scheduledTasks.detail.messages.clearLogsFailed'));
          }
        } catch (error) {
          console.error('Failed to clear logs:', error);
          message.error(t('scheduledTasks.detail.messages.clearLogsFailed'));
        }
      },
    });
  };

  useEffect(() => {
    fetchTaskDetail();
    fetchTaskLogs(1, logId);
  }, [taskId, logId]);

  // 状态标签颜色映射
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'green';
      case 'inactive': return 'default';
      case 'error': return 'red';
      default: return 'default';
    }
  };

  // 日志状态标签颜色映射
  const getLogStatusColor = (status: string) => {
    switch (status) {
      case 'success': return 'green';
      case 'error': return 'red';
      case 'running': return 'blue';
      default: return 'default';
    }
  };

  // 格式化持续时间
  const formatDuration = (duration: number) => {
    if (duration < 1000) {
      return `${duration}ms`;
    } else if (duration < 60000) {
      return `${(duration / 1000).toFixed(2)}s`;
    } else {
      return `${(duration / 60000).toFixed(2)}min`;
    }
  };

  // 日志表格列定义
  const logColumns = [
    {
      title: t('scheduledTasks.detail.logs.status'),
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status: string) => {
        const statusKey = status === 'success' ? 'success' : status === 'error' ? 'failed' : 'running';
        return (
          <Tag color={getLogStatusColor(status)}>
            {t(`scheduledTasks.status.${statusKey}`)}
          </Tag>
        );
      },
    },
    {
      title: t('scheduledTasks.detail.logs.startTime'),
      dataIndex: 'start_time',
      key: 'start_time',
      width: 160,
      render: (time: string) => new Date(time).toLocaleString(),
    },
    {
      title: t('scheduledTasks.detail.logs.endTime'),
      dataIndex: 'end_time',
      key: 'end_time',
      width: 160,
      render: (time: string) => time ? new Date(time).toLocaleString() : '-',
    },
    {
      title: t('scheduledTasks.detail.logs.duration'),
      dataIndex: 'duration',
      key: 'duration',
      width: 80,
      render: (duration: number) => formatDuration(duration),
    },
    {
      title: t('scheduledTasks.detail.logs.outputError'),
      key: 'message',
      render: (record: TaskLog) => (
        <div className="log-message">
          {record.status === 'error' && record.error ? (
            <Text type="danger" ellipsis={{ tooltip: record.error }}>
              {record.error}
            </Text>
          ) : record.output ? (
            <Text ellipsis={{ tooltip: record.output }}>
              {record.output}
            </Text>
          ) : (
            '-'
          )}
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="scheduled-task-detail">
        <div className="loading-container">
          <Spin size="large" />
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="scheduled-task-detail">
        <div className="error-container">
          <Title level={4}>{t('scheduledTasks.detail.messages.taskNotFound')}</Title>
          <Button onClick={() => navigate('/admin/scheduled-tasks')}>
            {t('scheduledTasks.detail.messages.backToList')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="scheduled-task-detail">
      <div className="page-header">
        <Space>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/admin/scheduled-tasks')}
          >
            {t('scheduledTasks.detail.actions.back')}
          </Button>
          <Title level={2} style={{ margin: 0 }}>
            {task.name}
          </Title>
        </Space>
        <Space>
          <Button
            icon={<EditOutlined />}
            type="primary"
            onClick={() => setCronEditorVisible(true)}
          >
            {t('scheduledTasks.detail.actions.editCron')}
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              fetchTaskDetail();
              fetchTaskLogs(logsPage, logId);
            }}
          >
            {t('scheduledTasks.detail.actions.refresh')}
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card title={t('scheduledTasks.detail.taskInfo.title')} className="task-info-card">
            <Descriptions column={2} bordered>
              <Descriptions.Item label={t('scheduledTasks.detail.taskInfo.name')}>{task.name}</Descriptions.Item>
              <Descriptions.Item label={t('scheduledTasks.detail.taskInfo.type')}>{task.type}</Descriptions.Item>
              <Descriptions.Item label={t('scheduledTasks.detail.taskInfo.status')}>
                <Tag color={getStatusColor(task.status)}>
                  {task.status === 'active' ? t('scheduledTasks.status.active') : task.status === 'inactive' ? t('scheduledTasks.status.inactive') : t('scheduledTasks.status.error')}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('scheduledTasks.detail.taskInfo.cronExpr')}>
                <Text code>{task.cron_expr}</Text>
              </Descriptions.Item>
              <Descriptions.Item label={t('scheduledTasks.detail.taskInfo.description')} span={2}>
                {task.description}
              </Descriptions.Item>
              <Descriptions.Item label={t('scheduledTasks.detail.taskInfo.createdAt')}>
                {new Date(task.created_at).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label={t('scheduledTasks.detail.taskInfo.updatedAt')}>
                {new Date(task.updated_at).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label={t('scheduledTasks.detail.taskInfo.lastRun')}>
                {task.last_run_at ? new Date(task.last_run_at).toLocaleString() : t('scheduledTasks.detail.taskInfo.notExecuted')}
              </Descriptions.Item>
              <Descriptions.Item label={t('scheduledTasks.detail.taskInfo.nextRun')}>
                {task.next_run_at ? new Date(task.next_run_at).toLocaleString() : t('scheduledTasks.detail.taskInfo.notScheduled')}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>



      <Card
        title={t('scheduledTasks.detail.logs.title')}
        style={{ marginTop: 16 }}
        extra={
          <Space>
            <Button
              icon={<DeleteOutlined />}
              onClick={handleClearLogs}
              danger
            >
              {t('scheduledTasks.detail.actions.clearLogs')}
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={() => fetchTaskLogs(logsPage, logId)}
              loading={logsLoading}
            >
              {t('scheduledTasks.detail.actions.refreshLogs')}
            </Button>
          </Space>
        }
      >
        <Table
          columns={logColumns}
          dataSource={logs}
          rowKey="id"
          loading={logsLoading}
          pagination={{
            current: logsPage,
            total: logsTotal,
            pageSize: 10,
            showSizeChanger: false,
            showQuickJumper: true,
            showTotal: (total, range) => t('scheduledTasks.detail.pagination.total', { start: range[0], end: range[1], total }),
            onChange: (page) => fetchTaskLogs(page, logId),
          }}
        />
      </Card>

      {/* Cron编辑器对话框 */}
      <CronEditor
        visible={cronEditorVisible}
        initialValue={task.cron_expr}
        onOk={handleUpdateCron}
        onCancel={() => setCronEditorVisible(false)}
        title={t('scheduledTasks.detail.cronEditor.title', { name: task.name })}
      />
    </div>
  );
};

export default ScheduledTaskDetail;
