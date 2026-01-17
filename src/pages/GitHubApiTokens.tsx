import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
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
      message.error(t('githubApiTokens.fetchFailed'));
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
        message.success(t('githubApiTokens.updateSuccess'));
      } else {
        await api.post('/github-api-tokens', {
          name: values.name,
          token: values.token,
        });
        message.success(t('githubApiTokens.createSuccess'));
      }
      setModalVisible(false);
      fetchTokens();
    } catch (error: any) {
      message.error(error.response?.data?.error || t('githubApiTokens.operationFailed'));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/github-api-tokens/${id}`);
      message.success(t('githubApiTokens.deleteSuccess'));
      fetchTokens();
    } catch (error: any) {
      message.error(error.response?.data?.error || t('githubApiTokens.deleteFailed'));
    }
  };

  const handleTest = async (id: number) => {
    try {
      await api.post(`/github-api-tokens/${id}/test`);
      message.success(t('githubApiTokens.testSuccess'));
      fetchTokens();
    } catch (error: any) {
      message.error(error.response?.data?.error || t('githubApiTokens.testFailed'));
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
        return <Tag color="success" icon={<CheckCircleOutlined />}>{t('githubApiTokens.status.valid')}</Tag>;
      case 'failed':
        return <Tag color="error" icon={<CloseCircleOutlined />}>{t('githubApiTokens.status.invalid')}</Tag>;
      case 'pending':
        return <Tag color="processing" icon={<ClockCircleOutlined />}>{t('githubApiTokens.status.testing')}</Tag>;
      case 'never':
      default:
        return <Tag color="default" icon={<QuestionCircleOutlined />}>{t('githubApiTokens.status.untested')}</Tag>;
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
      title: t('githubApiTokens.table.name'),
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (text: string, record: GitHubApiToken) => (
        <div className="token-name-cell">
          <Text strong>{text}</Text>
          <div className="token-meta">
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t('githubApiTokens.table.createdAt')} {new Date(record.created_at).toLocaleDateString()}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: t('githubApiTokens.table.token'),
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
      title: t('githubApiTokens.table.status'),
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
      title: t('githubApiTokens.table.rateLimit'),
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
      title: t('githubApiTokens.table.lastUsed'),
      dataIndex: 'last_used_at',
      key: 'last_used_at',
      width: 160,
      render: (date: string) => (
        <Text type="secondary">
          {date ? new Date(date).toLocaleString() : t('githubApiTokens.table.neverUsed')}
        </Text>
      ),
    },
    {
      title: t('githubApiTokens.table.actions'),
      key: 'actions',
      width: 140,
      fixed: 'right' as const,
      render: (record: GitHubApiToken) => (
        <Space size="small">
          <Tooltip title={t('githubApiTokens.actions.test')}>
            <Button
              type="text"
              size="small"
              icon={<ExperimentOutlined />}
              onClick={() => handleTest(record.id)}
            />
          </Tooltip>
          <Tooltip title={t('githubApiTokens.actions.edit')}>
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          <Popconfirm
            title={t('githubApiTokens.actions.confirmDelete')}
            description={t('githubApiTokens.actions.deleteDescription')}
            onConfirm={() => handleDelete(record.id)}
            okText={t('common.confirm')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
          >
            <Tooltip title={t('githubApiTokens.actions.delete')}>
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
            <Title level={3} style={{ margin: 0 }}>{t('githubApiTokens.pageTitle')}</Title>
            <Paragraph type="secondary" style={{ margin: '8px 0 0 0' }}>
              {t('githubApiTokens.pageDescription')}
            </Paragraph>
          </div>
        </div>
        <Button
          type="primary"
          size="large"
          icon={<PlusOutlined />}
          onClick={handleCreate}
        >
          {t('githubApiTokens.addToken')}
        </Button>
      </div>

      {/* 统计卡片 */}
      <Row gutter={[16, 16]} className="stats-section">
        <Col xs={12} sm={6}>
          <Card className="stat-card">
            <Statistic
              title={t('githubApiTokens.stats.totalTokens')}
              value={totalTokens}
              prefix={<SafetyCertificateOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="stat-card">
            <Statistic
              title={t('githubApiTokens.stats.activeTokens')}
              value={activeTokens}
              prefix={<ThunderboltOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="stat-card">
            <Statistic
              title={t('githubApiTokens.stats.validTokens')}
              value={validTokens}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#13c2c2' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="stat-card">
            <Statistic
              title={t('githubApiTokens.stats.apiQuotaUsage')}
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
          <Text strong>{t('githubApiTokens.usage.title')}</Text>
        </div>
        <Row gutter={[24, 12]} className="info-content">
          <Col xs={24} md={12}>
            <div className="info-item">
              <CheckCircleOutlined className="info-icon" />
              <Text>{t('githubApiTokens.usage.item1')}</Text>
            </div>
            <div className="info-item">
              <CheckCircleOutlined className="info-icon" />
              <Text>{t('githubApiTokens.usage.item2')}</Text>
            </div>
          </Col>
          <Col xs={24} md={12}>
            <div className="info-item">
              <CheckCircleOutlined className="info-icon" />
              <Text>{t('githubApiTokens.usage.item3')}</Text>
            </div>
            <div className="info-item">
              <LinkOutlined className="info-icon" />
              <Text>
                {t('githubApiTokens.usage.item4')}
                <Button
                  type="link"
                  size="small"
                  onClick={() => window.open('https://github.com/settings/tokens/new', '_blank')}
                  style={{ padding: '0 4px' }}
                >
                  {t('githubApiTokens.usage.createNow')}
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
                description={t('githubApiTokens.empty.description')}
              >
                <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
                  {t('githubApiTokens.empty.addFirst')}
                </Button>
              </Empty>
            )
          }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => t('githubApiTokens.pagination.total', { total }),
          }}
        />
      </Card>

      {/* 添加/编辑 Modal */}
      <Modal
        title={
          <Space>
            <GithubOutlined />
            {editingToken ? t('githubApiTokens.modal.editTitle') : t('githubApiTokens.modal.addTitle')}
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
            label={t('githubApiTokens.modal.tokenName')}
            name="name"
            rules={[{ required: true, message: t('githubApiTokens.modal.tokenNameRequired') }]}
          >
            <Input 
              placeholder={t('githubApiTokens.modal.tokenNamePlaceholder')} 
              size="large"
            />
          </Form.Item>

          {!editingToken && (
            <>
              <Form.Item
                label={
                  <Space>
                    <span>{t('githubApiTokens.modal.tokenLabel')}</span>
                    <Button
                      type="link"
                      size="small"
                      icon={<GithubOutlined />}
                      onClick={() => window.open('https://github.com/settings/tokens/new', '_blank')}
                      style={{ padding: 0, height: 'auto' }}
                    >
                      {t('githubApiTokens.modal.goToGitHub')}
                    </Button>
                  </Space>
                }
                name="token"
                rules={[{ required: true, message: t('githubApiTokens.modal.tokenRequired') }]}
              >
                <Input.Password
                  placeholder={t('githubApiTokens.modal.tokenPlaceholder')}
                  autoComplete="off"
                  size="large"
                />
              </Form.Item>
              
              <Alert
                message={t('githubApiTokens.modal.permissionsTitle')}
                description={
                  <ul style={{ margin: '8px 0 0 0', paddingLeft: 20 }}>
                    <li><code>repo</code> - {t('githubApiTokens.modal.permissionRepo')}</li>
                    <li><code>public_repo</code> - {t('githubApiTokens.modal.permissionPublicRepo')}</li>
                    <li><code>read:org</code> - {t('githubApiTokens.modal.permissionReadOrg')}</li>
                    <li><code>read:user</code> - {t('githubApiTokens.modal.permissionReadUser')}</li>
                  </ul>
                }
                type="info"
                showIcon
                style={{ marginBottom: 24 }}
              />
            </>
          )}

          <Form.Item
            label={t('githubApiTokens.modal.enabledStatus')}
            name="is_active"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch 
              checkedChildren={t('githubApiTokens.modal.enabled')} 
              unCheckedChildren={t('githubApiTokens.modal.disabled')} 
            />
          </Form.Item>

          <Divider style={{ margin: '16px 0' }} />

          <Form.Item style={{ marginBottom: 0 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button size="large" onClick={() => setModalVisible(false)}>
                {t('githubApiTokens.modal.cancel')}
              </Button>
              <Button type="primary" size="large" htmlType="submit">
                {editingToken ? t('githubApiTokens.modal.save') : t('githubApiTokens.modal.create')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default GitHubApiTokens;
