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
} from 'antd';
import {
  ArrowLeftOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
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

const GitHubTaskHistory: React.FC = () => {
  const navigate = useNavigate();
  const [logs, setLogs] = useState<TaskLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });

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
    fetchGitHubTaskLogs(pagination.current, pagination.pageSize);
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
  ];

  useEffect(() => {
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
            icon={<ReloadOutlined />}
            onClick={handleRefresh}
          >
            刷新
          </Button>
        </Space>
      </div>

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
          scroll={{ x: 1200 }}
        />
      </Card>
    </div>
  );
};

export default GitHubTaskHistory;
