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
  Alert,
  Row,
  Col,
  Statistic,
  Progress,
  Empty,
  Divider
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
  LinkOutlined,
  SafetyCertificateOutlined,
  ApiOutlined,
  ThunderboltOutlined,
  InfoCircleOutlined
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
        await api.put(`/github-api-tokens/${editingToken.id}`, {
          name: values.name,
          is_active: values.is_active,
        });
        message.success('GitHub API Token更新成功');
      } else {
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
      fetchTokens();
    } catch (error: any) {
      message.error(error.response?.data?.error || 'Token测试失败');
      fetchTokens();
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

  // 统计数据
  const totalTokens = tokens.length;
  const activeTokens = tokens.filter(t => t.is_active).length;
  const validTokens = tokens.filter(t => t.test_status === 'success').length;
  const totalRateLimit = tokens.reduce((sum, t) => sum + (t.rate_limit || 0), 0);
  const totalRateUsed = tokens.reduce((sum, t) => sum + (t.rate_used || 0), 0);

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (text: string, record: GitHubApiToken) => (
        <div className="token-name-cell">
          <Text strong>{text}</Text>
          <div className="token-meta">
            <Text type="secondary" style={{ fontSize: 12 }}>
              创建于 {new Date(record.created_at).toLocaleDateString()}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Token',
      dataIndex: 'token',
      key: 'token',
      width: 320,
      render: (token: string, record: GitHubApiToken) => (
        <div className="token-value-cell">
          <code className="token-code">
            {formatToken(token, record.id)}
          </code>
          <Button
            type="text"
            size="small"
            className="token-toggle-btn"
            icon={showToken[record.id] ? <EyeInvisibleOutlined /> : <EyeOutlined />}
            onClick={() => toggleShowToken(record.id)}
          />
        </div>
      ),
    },
    {
      title: '状态',
      key: 'status',
      width: 160,
      render: (record: GitHubApiToken) => (
        <div className="status-cell">
          <div className="status-row">
            {getStatusTag(record.test_status)}
            <Switch
              size="small"
              checked={record.is_active}
              onChange={(checked) => {
                handleEdit({ ...record, is_active: checked });
              }}
            />
          </div>
          {record.test_message && (
            <Tooltip title={record.test_message}>
              <Text type="secondary" className="status-message">
                {record.test_message.length > 25 
                  ? record.test_message.substring(0, 25) + '...' 
                  : record.test_message}
              </Text>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: '速率限制',
      key: 'rate_limit',
      width: 140,
      render: (record: GitHubApiToken) => {
        if (!record.rate_limit) return <Text type="secondary">-</Text>;
        const percentage = Math.round((record.rate_used / record.rate_limit) * 100);
        const status = percentage > 80 ? 'exception' : percentage > 60 ? 'normal' : 'success';
        return (
          <div className="rate-limit-cell">
            <Progress 
              percent={percentage} 
              size="small" 
              status={status}
              format={() => `${record.rate_used}/${record.rate_limit}`}
            />
          </div>
        );
      },
    },
    {
      title: '最后使用',
      dataIndex: 'last_used_at',
      key: 'last_used_at',
      width: 160,
      render: (date: string) => (
        <Text type="secondary">
          {date ? new Date(date).toLocaleString() : '从未使用'}
        </Text>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      fixed: 'right' as const,
      render: (record: GitHubApiToken) => (
        <Space size="small">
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
            description="删除后将无法恢复"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
            okButtonProps={{ danger: true }}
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
      {/* 页面头部 */}
      <div className="page-header-section">
        <div className="page-title-area">
          <div className="page-icon">
            <GithubOutlined />
          </div>
          <div className="page-title-content">
            <Title level={3} style={{ margin: 0 }}>GitHub API Token 管理</Title>
            <Paragraph type="secondary" style={{ margin: '8px 0 0 0' }}>
              管理您的 GitHub Personal Access Token，用于访问 GitHub API 获取仓库信息
            </Paragraph>
          </div>
        </div>
        <Button
          type="primary"
          size="large"
          icon={<PlusOutlined />}
          onClick={handleCreate}
        >
          添加 Token
        </Button>
      </div>

      {/* 统计卡片 */}
      <Row gutter={[16, 16]} className="stats-section">
        <Col xs={12} sm={6}>
          <Card className="stat-card">
            <Statistic
              title="Token 总数"
              value={totalTokens}
              prefix={<SafetyCertificateOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="stat-card">
            <Statistic
              title="已启用"
              value={activeTokens}
              prefix={<ThunderboltOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="stat-card">
            <Statistic
              title="验证通过"
              value={validTokens}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#13c2c2' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="stat-card">
            <Statistic
              title="API 配额使用"
              value={totalRateLimit > 0 ? Math.round((totalRateUsed / totalRateLimit) * 100) : 0}
              suffix="%"
              prefix={<ApiOutlined />}
              valueStyle={{ color: totalRateUsed / totalRateLimit > 0.8 ? '#ff4d4f' : '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      {/* 使用说明 */}
      <Card className="info-card">
        <div className="info-card-header">
          <InfoCircleOutlined />
          <Text strong>使用说明</Text>
        </div>
        <Row gutter={[24, 12]} className="info-content">
          <Col xs={24} md={12}>
            <div className="info-item">
              <CheckCircleOutlined className="info-icon" />
              <Text>GitHub API Token 用于访问 GitHub API，获取仓库信息等</Text>
            </div>
            <div className="info-item">
              <CheckCircleOutlined className="info-icon" />
              <Text>建议为每个 Token 设置有意义的名称，方便管理</Text>
            </div>
          </Col>
          <Col xs={24} md={12}>
            <div className="info-item">
              <CheckCircleOutlined className="info-icon" />
              <Text>系统会自动选择可用的 Token 进行 API 调用</Text>
            </div>
            <div className="info-item">
              <LinkOutlined className="info-icon" />
              <Text>
                在 GitHub 设置中生成 Personal Access Token
                <Button
                  type="link"
                  size="small"
                  onClick={() => window.open('https://github.com/settings/tokens/new', '_blank')}
                  style={{ padding: '0 4px' }}
                >
                  立即创建 →
                </Button>
              </Text>
            </div>
          </Col>
        </Row>
      </Card>

      {/* Token 列表 */}
      <Card className="table-card">
        <Table
          columns={columns}
          dataSource={tokens}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1100 }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无 Token"
              >
                <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
                  添加第一个 Token
                </Button>
              </Empty>
            )
          }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 个 Token`,
          }}
        />
      </Card>

      {/* 添加/编辑 Modal */}
      <Modal
        title={
          <Space>
            <GithubOutlined />
            {editingToken ? '编辑 GitHub API Token' : '添加 GitHub API Token'}
          </Space>
        }
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={560}
        destroyOnClose
      >
        <Divider style={{ margin: '16px 0' }} />
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          className="token-form"
        >
          <Form.Item
            label="Token 名称"
            name="name"
            rules={[{ required: true, message: '请输入 Token 名称' }]}
          >
            <Input 
              placeholder="例如：主要开发 Token、CI/CD Token" 
              size="large"
            />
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
                      去 GitHub 创建
                    </Button>
                  </Space>
                }
                name="token"
                rules={[{ required: true, message: '请输入 GitHub Token' }]}
              >
                <Input.Password
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  autoComplete="off"
                  size="large"
                />
              </Form.Item>
              
              <Alert
                message="创建 Token 时需要的权限"
                description={
                  <ul style={{ margin: '8px 0 0 0', paddingLeft: 20 }}>
                    <li><code>repo</code> - 访问私有仓库</li>
                    <li><code>public_repo</code> - 访问公开仓库</li>
                    <li><code>read:org</code> - 读取组织信息</li>
                    <li><code>read:user</code> - 读取用户信息</li>
                  </ul>
                }
                type="info"
                showIcon
                style={{ marginBottom: 24 }}
              />
            </>
          )}

          <Form.Item
            label="启用状态"
            name="is_active"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>

          <Divider style={{ margin: '16px 0' }} />

          <Form.Item style={{ marginBottom: 0 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button size="large" onClick={() => setModalVisible(false)}>
                取消
              </Button>
              <Button type="primary" size="large" htmlType="submit">
                {editingToken ? '保存修改' : '创建 Token'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default GitHubApiTokens;
