import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  EditOutlined,
  PauseCircleOutlined,
  InfoCircleOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import api from '../../services/api';
import CronEditor from '../../components/CronEditor';
import Breadcrumb from '../../components/Breadcrumb';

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
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<ScheduledTask | null>(null);

  // 获取任务统计信息
  const fetchTaskStats = async () => {
    try {
      const response = await api.get('/admin/scheduled-tasks/stats');
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error('获取任务统计失败:', error);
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
      console.error('获取任务列表失败:', error);
      message.error('获取任务列表失败');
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
      console.error('获取任务日志失败:', error);
      message.error('获取任务日志失败');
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
        return <Tag color="green" icon={<CheckCircleOutlined />}>活跃</Tag>;
      case 'inactive':
        return <Tag color="default" icon={<PauseCircleOutlined />}>非活跃</Tag>;
      case 'error':
        return <Tag color="red" icon={<ExclamationCircleOutlined />}>错误</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  // 获取任务类型标签
  const getTypeTag = (type: string) => {
    const typeMap: { [key: string]: { color: string; text: string } } = {
      github_sync: { color: 'blue', text: 'GitHub同步' },
      metric_report: { color: 'green', text: '指标上报' },
      data_cleanup: { color: 'orange', text: '数据清理' },
      system_monitor: { color: 'purple', text: '系统监控' },
      custom: { color: 'default', text: '自定义' },
    };
    const typeInfo = typeMap[type] || { color: 'default', text: type };
    return <Tag color={typeInfo.color}>{typeInfo.text}</Tag>;
  };

  // 计算成功率
  const getSuccessRate = (task: ScheduledTask) => {
    if (task.run_count === 0) return 0;
    return Math.round((task.success_count / task.run_count) * 100);
  };

  // 显示编辑对话框
  const showEditModal = (task: ScheduledTask) => {
    setEditingTask(task);
    setEditModalVisible(true);
  };

  // 处理编辑确认
  const handleEditConfirm = async (cronExpression: string) => {
    if (!editingTask) return;

    try {
      const response = await api.put(`/admin/scheduled-tasks/${editingTask.id}/cron`, {
        cron_expr: cronExpression,
      });

      if (response.data.success) {
        message.success('任务执行周期更新成功');
        setEditModalVisible(false);
        setEditingTask(null);
        fetchTasks(); // 重新加载任务列表
      }
    } catch (error: any) {
      message.error(error.response?.data?.error || '更新失败');
    }
  };

  // 处理编辑取消
  const handleEditCancel = () => {
    setEditModalVisible(false);
    setEditingTask(null);
  };

  // 删除任务
  const handleDeleteTask = async (task: ScheduledTask) => {
    Modal.confirm({
      title: '确认删除任务',
      content: `确定要删除任务 "${task.name}" 吗？此操作不可恢复。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          const response = await api.delete(`/admin/scheduled-tasks/${task.id}`);
          if (response.data.success) {
            message.success('任务删除成功');
            fetchTasks(); // 重新加载任务列表
            fetchTaskStats(); // 重新加载统计信息
          }
        } catch (error: any) {
          message.error(error.response?.data?.error || '删除失败');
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
      title: '任务名称',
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
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => getTypeTag(type),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status),
    },
    {
      title: 'Cron表达式',
      dataIndex: 'cron_expr',
      key: 'cron_expr',
      render: (text: string) => <Text code>{text}</Text>,
    },
    {
      title: '执行统计',
      key: 'stats',
      render: (record: ScheduledTask) => (
        <div>
          <div>总计: {record.run_count}</div>
          <div>成功: {record.success_count}</div>
          <div>失败: {record.error_count}</div>
          <Progress
            percent={getSuccessRate(record)}
            size="small"
            status={getSuccessRate(record) < 80 ? 'exception' : 'success'}
          />
        </div>
      ),
    },
    {
      title: '最后执行',
      dataIndex: 'last_run_at',
      key: 'last_run_at',
      render: (text: string) => text ? new Date(text).toLocaleString() : '-',
    },
    {
      title: '操作',
      key: 'action',
      render: (record: ScheduledTask) => (
        <Space>
          <Tooltip title="查看详情">
            <Button
              size="small"
              icon={<InfoCircleOutlined />}
              onClick={() => navigate(`/admin/scheduled-tasks/${record.id}`)}
            />
          </Tooltip>
          <Tooltip title="编辑执行周期">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => showEditModal(record)}
            />
          </Tooltip>
          <Tooltip title="查看日志">
            <Button
              type="primary"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => showTaskLogs(record.id)}
            />
          </Tooltip>
          <Tooltip title="删除任务">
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
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const color = status === 'success' ? 'green' : status === 'error' ? 'red' : 'orange';
        return <Tag color={color}>{status}</Tag>;
      },
    },
    {
      title: '开始时间',
      dataIndex: 'start_time',
      key: 'start_time',
      render: (text: string) => new Date(text).toLocaleString(),
    },
    {
      title: '结束时间',
      dataIndex: 'end_time',
      key: 'end_time',
      render: (text: string) => new Date(text).toLocaleString(),
    },
    {
      title: '耗时(ms)',
      dataIndex: 'duration',
      key: 'duration',
    },
    {
      title: '输出/错误',
      key: 'output',
      render: (record: TaskLog) => (
        <div style={{ maxWidth: '300px' }}>
          {record.output && (
            <div>
              <Text strong>输出:</Text>
              <div style={{ fontSize: '12px', color: '#666' }}>
                {record.output.length > 100 ? `${record.output.substring(0, 100)}...` : record.output}
              </div>
            </div>
          )}
          {record.error && (
            <div>
              <Text strong style={{ color: 'red' }}>错误:</Text>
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
      <Breadcrumb />
      <Title level={2}>定时任务管理</Title>
      
      {/* 统计信息 */}
      {stats && (
        <Row gutter={16} style={{ marginBottom: '24px' }}>
          <Col span={6}>
            <Card>
              <Statistic title="总任务数" value={stats.total_tasks} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="活跃任务" value={stats.active_tasks} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="错误任务" value={stats.error_tasks} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="今日执行" value={stats.today_executions} />
            </Card>
          </Col>
        </Row>
      )}

      {/* 过滤器 */}
      <Card style={{ marginBottom: '16px' }}>
        <Space>
          <Select
            placeholder="状态过滤"
            value={statusFilter}
            onChange={handleStatusFilter}
            style={{ width: 120 }}
            allowClear
          >
            <Option value="active">活跃</Option>
            <Option value="inactive">非活跃</Option>
            <Option value="error">错误</Option>
          </Select>
          <Select
            placeholder="类型过滤"
            value={typeFilter}
            onChange={handleTypeFilter}
            style={{ width: 150 }}
            allowClear
          >
            <Option value="github_sync">GitHub同步</Option>
            <Option value="metric_report">指标上报</Option>
            <Option value="data_cleanup">数据清理</Option>
            <Option value="system_monitor">系统监控</Option>
            <Option value="custom">自定义</Option>
          </Select>
          <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
            刷新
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
              `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
          }}
          onChange={handleTableChange}
          onRow={(record) => ({
            onClick: () => navigate(`/admin/scheduled-tasks/${record.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      {/* 任务日志模态框 */}
      <Modal
        title="任务执行日志"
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

      {/* Cron编辑器 */}
      <CronEditor
        visible={editModalVisible}
        initialValue={editingTask?.cron_expr}
        onOk={handleEditConfirm}
        onCancel={handleEditCancel}
        title={`编辑任务执行周期 - ${editingTask?.name}`}
      />
    </div>
  );
};

export default ScheduledTaskManagement;
