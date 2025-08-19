import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Input,
  Switch,
  message,
  Space,
  Tag,
  Tooltip,
  Popconfirm,
  Typography,
  Alert
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ExperimentOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  GithubOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  QuestionCircleOutlined,
  LinkOutlined
} from '@ant-design/icons';
import api from '../services/api';
import './GitHubApiTokens.css';

const { Title, Text, Paragraph } = Typography;

interface GitHubApiToken {
  id: number;
  name: string;
  token: string;
  is_active: boolean;
  test_status: string;
  test_message: string;
  rate_limit: number;
  rate_used: number;
  rate_reset: string;
  last_used_at: string;
  last_test_at: string;
  created_at: string;
  updated_at: string;
}

const GitHubApiTokens: React.FC = () => {
  const [tokens, setTokens] = useState<GitHubApiToken[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingToken, setEditingToken] = useState<GitHubApiToken | null>(null);
  const [form] = Form.useForm();
  const [showToken, setShowToken] = useState<{ [key: number]: boolean }>({});

  useEffect(() => {
    fetchTokens();
  }, []);

  const fetchTokens = async () => {
    setLoading(true);
    try {
      const response = await api.get('/github-api-tokens');
      setTokens(response.data.tokens || []);
    } catch (error) {
      message.error('获取GitHub API Token列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingToken(null);
    setModalVisible(true);
    form.resetFields();
  };

  const handleEdit = (token: GitHubApiToken) => {
    setEditingToken(token);
    setModalVisible(true);
    form.setFieldsValue({
      name: token.name,
      is_active: token.is_active,
    });
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editingToken) {
        // 更新
        await api.put(`/github-api-tokens/${editingToken.id}`, {
          name: values.name,
          is_active: values.is_active,
        });
        message.success('GitHub API Token更新成功');
      } else {
        // 创建
        await api.post('/github-api-tokens', {
          name: values.name,
          token: values.token,
        });
        message.success('GitHub API Token创建成功');
      }
      setModalVisible(false);
      fetchTokens();
    } catch (error: any) {
      message.error(error.response?.data?.error || '操作失败');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/github-api-tokens/${id}`);
      message.success('GitHub API Token删除成功');
      fetchTokens();
    } catch (error: any) {
      message.error(error.response?.data?.error || '删除失败');
    }
  };

  const handleTest = async (id: number) => {
    try {
      await api.post(`/github-api-tokens/${id}/test`);
      message.success('Token测试成功');
      fetchTokens(); // 刷新列表以显示最新的测试结果
    } catch (error: any) {
      message.error(error.response?.data?.error || 'Token测试失败');
      fetchTokens(); // 即使失败也要刷新，因为可能有测试结果更新
    }
  };

  const toggleShowToken = (id: number) => {
    setShowToken(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'success':
        return <Tag color="success" icon={<CheckCircleOutlined />}>有效</Tag>;
      case 'failed':
        return <Tag color="error" icon={<CloseCircleOutlined />}>失效</Tag>;
      case 'pending':
        return <Tag color="processing" icon={<ClockCircleOutlined />}>测试中</Tag>;
      case 'never':
      default:
        return <Tag color="default" icon={<QuestionCircleOutlined />}>未测试</Tag>;
    }
  };

  const formatToken = (token: string, id: number) => {
    if (!token) return '****';
    if (showToken[id]) {
      return token;
    }
    return token;
  };

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string) => <Text strong>{text}</Text>,
    },
    {
      title: 'Token',
      dataIndex: 'token',
      key: 'token',
      render: (token: string, record: GitHubApiToken) => (
        <Space>
          <Text code style={{ fontFamily: 'monospace' }}>
            {formatToken(token, record.id)}
          </Text>
          <Button
            type="text"
            size="small"
            icon={showToken[record.id] ? <EyeInvisibleOutlined /> : <EyeOutlined />}
            onClick={() => toggleShowToken(record.id)}
          />
        </Space>
      ),
    },
    {
      title: '状态',
      key: 'status',
      render: (record: GitHubApiToken) => (
        <Space direction="vertical" size="small">
          <Space>
            {getStatusTag(record.test_status)}
            <Switch
              size="small"
              checked={record.is_active}
              onChange={(checked) => {
                handleEdit({ ...record, is_active: checked });
              }}
            />
          </Space>
          {record.test_message && (
            <Tooltip title={record.test_message}>
              <Text type="secondary" style={{ fontSize: '12px' }}>
                {record.test_message.length > 30 
                  ? record.test_message.substring(0, 30) + '...' 
                  : record.test_message}
              </Text>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: '速率限制',
      key: 'rate_limit',
      render: (record: GitHubApiToken) => {
        if (!record.rate_limit) return '-';
        const percentage = (record.rate_used / record.rate_limit) * 100;
        return (
          <Space direction="vertical" size="small">
            <Text>{record.rate_used} / {record.rate_limit}</Text>
            <div style={{ width: '60px', height: '4px', backgroundColor: '#f0f0f0', borderRadius: '2px' }}>
              <div 
                style={{ 
                  width: `${percentage}%`, 
                  height: '100%', 
                  backgroundColor: percentage > 80 ? '#ff4d4f' : percentage > 60 ? '#faad14' : '#52c41a',
                  borderRadius: '2px'
                }} 
              />
            </div>
          </Space>
        );
      },
    },
    {
      title: '最后使用',
      dataIndex: 'last_used_at',
      key: 'last_used_at',
      render: (date: string) => date ? new Date(date).toLocaleString() : '-',
    },
    {
      title: '操作',
      key: 'actions',
      render: (record: GitHubApiToken) => (
        <Space>
          <Tooltip title="测试Token">
            <Button
              type="text"
              size="small"
              icon={<ExperimentOutlined />}
              onClick={() => handleTest(record.id)}
            />
          </Tooltip>
          <Tooltip title="编辑">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          <Popconfirm
            title="确定要删除这个Token吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Tooltip title="删除">
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="github-api-tokens-page">
      <Card>
        <div className="page-header">
          <div>
            <Title level={3}>
              <GithubOutlined /> GitHub API Token管理
            </Title>
            <Paragraph type="secondary">
              管理您的GitHub API Token，用于访问GitHub API。每个Token都会被加密存储，只有您能看到和使用。
            </Paragraph>
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleCreate}
          >
            添加Token
          </Button>
        </div>

        <Alert
          message="使用说明"
          description={
            <div>
              <p>• GitHub API Token用于访问GitHub API，获取仓库信息等</p>
              <p>• 您可以在GitHub设置中生成Personal Access Token
                <Button
                  type="link"
                  size="small"
                  icon={<LinkOutlined />}
                  onClick={() => window.open('https://github.com/settings/tokens/new', '_blank')}
                  style={{ padding: '0 4px', height: 'auto' }}
                >
                  立即去GitHub创建
                </Button>
              </p>
              <p>• 建议为每个Token设置有意义的名称，方便管理</p>
              <p>• 系统会自动选择可用的Token进行API调用</p>
            </div>
          }
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />

        <Table
          columns={columns}
          dataSource={tokens}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 个Token`,
          }}
        />
      </Card>

      <Modal
        title={editingToken ? '编辑GitHub API Token' : '添加GitHub API Token'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            label="Token名称"
            name="name"
            rules={[{ required: true, message: '请输入Token名称' }]}
          >
            <Input placeholder="例如：主要开发Token" />
          </Form.Item>

          {!editingToken && (
            <>
              <Form.Item
                label={
                  <Space>
                    <span>GitHub Personal Access Token</span>
                    <Button
                      type="link"
                      size="small"
                      icon={<GithubOutlined />}
                      onClick={() => window.open('https://github.com/settings/tokens/new', '_blank')}
                      style={{ padding: 0, height: 'auto' }}
                    >
                      去GitHub创建Token
                    </Button>
                  </Space>
                }
                name="token"
                rules={[{ required: true, message: '请输入GitHub Token' }]}
              >
                <Input.Password
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  autoComplete="off"
                />
              </Form.Item>
              <Alert
                message="创建Token提示"
                description={
                  <div>
                    <p>在GitHub创建Token时，请确保选择以下权限：</p>
                    <ul>
                      <li><strong>repo</strong> - 访问私有仓库</li>
                      <li><strong>public_repo</strong> - 访问公开仓库</li>
                      <li><strong>read:org</strong> - 读取组织信息</li>
                      <li><strong>read:user</strong> - 读取用户信息</li>
                    </ul>
                  </div>
                }
                type="info"
                showIcon
                style={{ marginBottom: 16 }}
              />
            </>
          )}

          <Form.Item
            label="启用状态"
            name="is_active"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                {editingToken ? '更新' : '创建'}
              </Button>
              <Button onClick={() => setModalVisible(false)}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default GitHubApiTokens;
