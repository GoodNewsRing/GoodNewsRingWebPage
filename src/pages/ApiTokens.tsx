import React, { useState, useEffect } from 'react';
import { 
  Card, 
  Table, 
  Button, 
  Modal, 
  Form, 
  Input, 
  Select, 
  Switch, 
  DatePicker, 
  message, 
  Space, 
  Tag, 
  Tooltip,
  Popconfirm,
  Typography
} from 'antd';
import {
  PlusOutlined,
  ReloadOutlined,
  DeleteOutlined,
  CopyOutlined,
  KeyOutlined
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import './ApiTokens.css';
import { API_URL } from '../config/api';

const { Title, Text } = Typography;
const { Option } = Select;

interface ApiToken {
  id: number;
  token: string;
  type: 'user' | 'product' | 'metric';
  name: string;
  user_id: number;
  product_id?: number;
  metric_id?: number;
  permissions: {
    can_read: boolean;
    can_write: boolean;
    can_report: boolean;
  };
  expires_at?: string;
  last_used_at?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  product?: {
    id: number;
    name: string;
  };
  metric?: {
    id: number;
    name: string;
  };
}

interface Product {
  id: number;
  name: string;
}

interface Metric {
  id: number;
  name: string;
  product_id: number;
}

const ApiTokens: React.FC = () => {
  const { t } = useTranslation();
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [tokenModalVisible, setTokenModalVisible] = useState(false);
  const [newToken, setNewToken] = useState<string>('');
  const [form] = Form.useForm();

  useEffect(() => {
    fetchTokens();
    fetchProducts();
  }, []);

  const fetchTokens = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api-tokens`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(t('apiTokens.fetchFailed'));
      }

      const data = await response.json();
      setTokens(data.tokens || []);
    } catch (error) {
      console.error('获取API Token列表失败:', error);
      message.error(t('apiTokens.fetchFailed'));
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/products`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(t('apiTokens.fetchProductsFailed'));
      }

      const data = await response.json();
      setProducts(data.products || []);
    } catch (error) {
      console.error('获取产品列表失败:', error);
    }
  };

  const fetchMetrics = async (productId: number) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/products/${productId}/metrics`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(t('apiTokens.fetchMetricsFailed'));
      }

      const data = await response.json();
      setMetrics(data.metrics || []);
    } catch (error) {
      console.error('获取指标列表失败:', error);
    }
  };

  const handleCreateToken = async (values: any) => {
    try {
      const token = localStorage.getItem('token');
      let url = `${API_URL}/api-tokens/user`;
      
      if (values.type === 'product') {
        url = `${API_URL}/api-tokens/product/${values.product_id}`;
      } else if (values.type === 'metric') {
        url = `${API_URL}/api-tokens/metric/${values.metric_id}`;
      }

      const requestData = {
        name: values.name,
        permissions: {
          can_read: values.can_read || false,
          can_write: values.can_write || false,
          can_report: values.can_report || false,
        },
        expires_at: values.expires_at ? values.expires_at.toISOString() : null,
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      if (!response.ok) {
        throw new Error(t('apiTokens.createFailed'));
      }

      const data = await response.json();
      setNewToken(data.token.token);
      setTokenModalVisible(true);
      setModalVisible(false);
      form.resetFields();
      fetchTokens();
      message.success(t('apiTokens.createSuccess'));
    } catch (error) {
      console.error('创建API Token失败:', error);
      message.error(t('apiTokens.createFailed'));
    }
  };

  const handleRenewToken = async (tokenId: number) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api-tokens/${tokenId}/renew`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(t('apiTokens.renewFailed'));
      }

      const data = await response.json();
      setNewToken(data.token.token);
      setTokenModalVisible(true);
      fetchTokens();
      message.success(t('apiTokens.renewSuccess'));
    } catch (error) {
      console.error('重新生成API Token失败:', error);
      message.error(t('apiTokens.renewFailed'));
    }
  };

  const handleDeleteToken = async (tokenId: number) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api-tokens/${tokenId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(t('apiTokens.deleteFailed'));
      }

      fetchTokens();
      message.success(t('apiTokens.deleteSuccess'));
    } catch (error) {
      console.error('删除API Token失败:', error);
      message.error(t('apiTokens.deleteFailed'));
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      message.success(t('apiTokens.copySuccess'));
    }).catch(() => {
      message.error(t('apiTokens.copyFailed'));
    });
  };

  const getTokenTypeTag = (type: string) => {
    const colors = {
      user: 'blue',
      product: 'green',
      metric: 'orange',
    };
    const labels = {
      user: t('apiTokens.type.user'),
      product: t('apiTokens.type.product'),
      metric: t('apiTokens.type.metric'),
    };
    return <Tag color={colors[type as keyof typeof colors]}>{labels[type as keyof typeof labels]}</Tag>;
  };

  const columns = [
    {
      title: t('apiTokens.tokenName'),
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: t('common.type'),
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => getTokenTypeTag(type),
    },
    {
      title: t('apiTokens.resource'),
      key: 'resource',
      render: (record: ApiToken) => {
        if (record.type === 'product' && record.product) {
          return <Text>{record.product.name}</Text>;
        }
        if (record.type === 'metric' && record.metric) {
          return <Text>{record.metric.name}</Text>;
        }
        return <Text>-</Text>;
      },
    },
    {
      title: t('apiTokens.tokenValue'),
      dataIndex: 'token',
      key: 'token',
      render: (token: string) => (
        <Space>
          <Text code>{token}</Text>
          <Tooltip title={t('apiTokens.copy')}>
            <Button 
              type="text" 
              size="small" 
              icon={<CopyOutlined />}
              onClick={() => copyToClipboard(token)}
            />
          </Tooltip>
        </Space>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'success' : 'error'}>
          {isActive ? t('apiTokens.status.active') : t('apiTokens.status.inactive')}
        </Tag>
      ),
    },
    {
      title: t('apiTokens.lastUsed'),
      dataIndex: 'last_used_at',
      key: 'last_used_at',
      render: (lastUsedAt: string) => 
        lastUsedAt ? dayjs(lastUsedAt).format('YYYY-MM-DD HH:mm:ss') : '-',
    },
    {
      title: t('common.createdAt'),
      dataIndex: 'created_at',
      key: 'created_at',
      render: (createdAt: string) => dayjs(createdAt).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      render: (record: ApiToken) => (
        <Space>
          <Tooltip title={t('apiTokens.renew')}>
            <Button
              type="text"
              size="small"
              icon={<ReloadOutlined />}
              onClick={() => handleRenewToken(record.id)}
            />
          </Tooltip>
          <Popconfirm
            title={t('apiTokens.deleteConfirm')}
            onConfirm={() => handleDeleteToken(record.id)}
            okText={t('common.confirm')}
            cancelText={t('common.cancel')}
          >
            <Tooltip title={t('common.delete')}>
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
    <div className="api-tokens-page">
      <Card>
        <div className="page-header">
          <div>
            <Title level={3}>
              <KeyOutlined /> {t('apiTokens.pageTitle')}
            </Title>
            <Text type="secondary">
              {t('apiTokens.pageDescription')}
            </Text>
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setModalVisible(true)}
          >
            {t('apiTokens.createToken')}
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={tokens}
          rowKey="id"
          loading={loading}
          pagination={{
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => t('apiTokens.totalRecords', { total }),
          }}
        />
      </Card>

      {/* 创建Token弹窗 */}
      <Modal
        title={t('apiTokens.createToken')}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
        }}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateToken}
        >
          <Form.Item
            name="name"
            label={t('apiTokens.tokenName')}
            rules={[{ required: true, message: t('apiTokens.enterTokenName') }]}
          >
            <Input placeholder={t('apiTokens.enterTokenName')} />
          </Form.Item>

          <Form.Item
            name="type"
            label={t('apiTokens.tokenType')}
            rules={[{ required: true, message: t('apiTokens.selectTokenType') }]}
          >
            <Select
              placeholder={t('apiTokens.selectTokenType')}
              onChange={(value) => {
                if (value === 'product') {
                  fetchProducts();
                }
                form.setFieldsValue({ product_id: undefined, metric_id: undefined });
              }}
            >
              <Option value="user">{t('apiTokens.type.userDesc')}</Option>
              <Option value="product">{t('apiTokens.type.productDesc')}</Option>
              <Option value="metric">{t('apiTokens.type.metricDesc')}</Option>
            </Select>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.type !== currentValues.type}
          >
            {({ getFieldValue }) => {
              const tokenType = getFieldValue('type');
              
              if (tokenType === 'product') {
                return (
                  <Form.Item
                    name="product_id"
                    label={t('apiTokens.selectProduct')}
                    rules={[{ required: true, message: t('apiTokens.selectProductPlaceholder') }]}
                  >
                    <Select placeholder={t('apiTokens.selectProductPlaceholder')}>
                      {products.map(product => (
                        <Option key={product.id} value={product.id}>
                          {product.name}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                );
              }
              
              if (tokenType === 'metric') {
                return (
                  <>
                    <Form.Item
                      name="product_id_for_metric"
                      label={t('apiTokens.selectProduct')}
                      rules={[{ required: true, message: t('apiTokens.selectProductFirst') }]}
                    >
                      <Select
                        placeholder={t('apiTokens.selectProductFirst')}
                        onChange={(productId) => {
                          fetchMetrics(productId);
                          form.setFieldsValue({ metric_id: undefined });
                        }}
                      >
                        {products.map(product => (
                          <Option key={product.id} value={product.id}>
                            {product.name}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                    <Form.Item
                      name="metric_id"
                      label={t('apiTokens.selectMetric')}
                      rules={[{ required: true, message: t('apiTokens.selectMetricPlaceholder') }]}
                    >
                      <Select placeholder={t('apiTokens.selectMetricPlaceholder')}>
                        {metrics.map(metric => (
                          <Option key={metric.id} value={metric.id}>
                            {metric.name}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                  </>
                );
              }
              
              return null;
            }}
          </Form.Item>

          <Form.Item label={t('apiTokens.permissions')}>
            <Space direction="vertical">
              {/* Form.Item 只能有一个子节点，否则 antd 不接管字段，开关的值不会进表单。
                  noStyle 去掉后会把 Switch 和文字拆成两个子节点，这里改用 Space 包一层。 */}
              <Form.Item name="can_read" valuePropName="checked" noStyle>
                <Switch />
              </Form.Item>
              <span>{t('apiTokens.readPermission')}</span>
              <Form.Item name="can_write" valuePropName="checked" noStyle>
                <Switch />
              </Form.Item>
              <span>{t('apiTokens.writePermission')}</span>
              <Form.Item name="can_report" valuePropName="checked" noStyle>
                <Switch />
              </Form.Item>
              <span>{t('apiTokens.reportPermission')}</span>
            </Space>
          </Form.Item>

          <Form.Item
            name="expires_at"
            label={t('apiTokens.expiresAt')}
          >
            <DatePicker
              showTime
              placeholder={t('apiTokens.selectExpiresAt')}
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                {t('apiTokens.createToken')}
              </Button>
              <Button onClick={() => {
                setModalVisible(false);
                form.resetFields();
              }}>
                {t('common.cancel')}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 显示新Token弹窗 */}
      <Modal
        title={t('apiTokens.createSuccess')}
        open={tokenModalVisible}
        onCancel={() => setTokenModalVisible(false)}
        footer={[
          <Button key="copy" onClick={() => copyToClipboard(newToken)}>
            {t('apiTokens.copyToken')}
          </Button>,
          <Button key="close" type="primary" onClick={() => setTokenModalVisible(false)}>
            {t('apiTokens.close')}
          </Button>,
        ]}
      >
        <div style={{ marginBottom: 16 }}>
          <Text strong>{t('apiTokens.saveTokenWarning')}</Text>
        </div>
        <Input.TextArea
          value={newToken}
          readOnly
          rows={3}
          style={{ fontFamily: 'monospace' }}
        />
      </Modal>
    </div>
  );
};

export default ApiTokens;
