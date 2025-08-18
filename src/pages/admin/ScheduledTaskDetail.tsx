import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
  Divider,
  Row,
  Col,
} from 'antd';
import {
  ArrowLeftOutlined,
  EditOutlined,
  ReloadOutlined,
  EyeOutlined,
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
  success_count: number;
  error_count: number;
  total_executions: number;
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
  const navigate = useNavigate();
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
        message.error('获取任务详情失败');
      }
    } catch (error) {
      console.error('获取任务详情失败:', error);
      message.error('获取任务详情失败');
    } finally {
      setLoading(false);
    }
  };

  // 获取任务日志
  const fetchTaskLogs = async (page: number = 1) => {
    if (!taskId) return;
    
    try {
      setLogsLoading(true);
      const response = await api.get(`/admin/scheduled-tasks/${taskId}/logs`, {
        params: { page, page_size: 10 }
      });
      if (response.data.success) {
        const data: LogsResponse = response.data.data;
        setLogs(data.logs);
        setLogsTotal(data.total);
        setLogsPage(page);
      } else {
        message.error('获取任务日志失败');
      }
    } catch (error) {
      console.error('获取任务日志失败:', error);
      message.error('获取任务日志失败');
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
        message.success('任务执行周期更新成功');
        setCronEditorVisible(false);
        fetchTaskDetail(); // 重新获取任务详情
      } else {
        message.error('更新失败');
      }
    } catch (error) {
      console.error('更新Cron表达式失败:', error);
      message.error('更新失败');
    }
  };

  // 清空任务日志
  const handleClearLogs = async () => {
    if (!taskId) return;

    Modal.confirm({
      title: '确认清空日志',
      content: '此操作将删除该任务的所有执行日志，且无法恢复。确定要继续吗？',
      okText: '确定',
      cancelText: '取消',
      okType: 'danger',
      onOk: async () => {
        try {
          const response = await api.delete(`/admin/scheduled-tasks/${taskId}/logs`);
          if (response.data.success) {
            message.success('任务日志清空成功');
            fetchTaskLogs(1); // 重新获取日志列表
          } else {
            message.error('清空日志失败');
          }
        } catch (error) {
          console.error('清空日志失败:', error);
          message.error('清空日志失败');
        }
      },
    });
  };

  useEffect(() => {
    fetchTaskDetail();
    fetchTaskLogs();
  }, [taskId]);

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
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status: string) => (
        <Tag color={getLogStatusColor(status)}>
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
      title: '输出/错误',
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
          <Title level={4}>任务不存在</Title>
          <Button onClick={() => navigate('/admin/scheduled-tasks')}>
            返回任务列表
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
            返回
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
            编辑周期
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              fetchTaskDetail();
              fetchTaskLogs(logsPage);
            }}
          >
            刷新
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card title="任务信息" className="task-info-card">
            <Descriptions column={2} bordered>
              <Descriptions.Item label="任务名称">{task.name}</Descriptions.Item>
              <Descriptions.Item label="任务类型">{task.type}</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={getStatusColor(task.status)}>
                  {task.status === 'active' ? '活跃' : task.status === 'inactive' ? '非活跃' : '错误'}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Cron表达式">
                <Text code>{task.cron_expr}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="描述" span={2}>
                {task.description}
              </Descriptions.Item>
              <Descriptions.Item label="创建时间">
                {new Date(task.created_at).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label="更新时间">
                {new Date(task.updated_at).toLocaleString()}
              </Descriptions.Item>
              <Descriptions.Item label="上次执行">
                {task.last_run_at ? new Date(task.last_run_at).toLocaleString() : '未执行'}
              </Descriptions.Item>
              <Descriptions.Item label="下次执行">
                {task.next_run_at ? new Date(task.next_run_at).toLocaleString() : '未安排'}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={8}>
          <Card className="stat-card">
            <div className="stat-content">
              <div className="stat-value">{task.total_executions}</div>
              <div className="stat-label">总执行次数</div>
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card className="stat-card">
            <div className="stat-content">
              <div className="stat-value success">{task.success_count}</div>
              <div className="stat-label">成功次数</div>
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card className="stat-card">
            <div className="stat-content">
              <div className="stat-value error">{task.error_count}</div>
              <div className="stat-label">失败次数</div>
            </div>
          </Card>
        </Col>
      </Row>

      <Card
        title="执行日志"
        style={{ marginTop: 16 }}
        extra={
          <Space>
            <Button
              icon={<DeleteOutlined />}
              onClick={handleClearLogs}
              danger
            >
              清空日志
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={() => fetchTaskLogs(logsPage)}
              loading={logsLoading}
            >
              刷新日志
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
            showTotal: (total, range) => `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
            onChange: (page) => fetchTaskLogs(page),
          }}
        />
      </Card>

      {/* Cron编辑器对话框 */}
      <CronEditor
        visible={cronEditorVisible}
        initialValue={task.cron_expr}
        onOk={handleUpdateCron}
        onCancel={() => setCronEditorVisible(false)}
        title={`编辑任务执行周期 - ${task.name}`}
      />
    </div>
  );
};

export default ScheduledTaskDetail;
