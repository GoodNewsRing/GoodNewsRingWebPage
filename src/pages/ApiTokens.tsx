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
        throw new Error('获取API Token列表失败');
      }

      const data = await response.json();
      setTokens(data.tokens || []);
    } catch (error) {
      console.error('获取API Token列表失败:', error);
      message.error('获取API Token列表失败');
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
        throw new Error('获取产品列表失败');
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
        throw new Error('获取指标列表失败');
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
        throw new Error('创建API Token失败');
      }

      const data = await response.json();
      setNewToken(data.token.token);
      setTokenModalVisible(true);
      setModalVisible(false);
      form.resetFields();
      fetchTokens();
      message.success('API Token创建成功');
    } catch (error) {
      console.error('创建API Token失败:', error);
      message.error('创建API Token失败');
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
        throw new Error('重新生成API Token失败');
      }

      const data = await response.json();
      setNewToken(data.token.token);
      setTokenModalVisible(true);
      fetchTokens();
      message.success('API Token重新生成成功');
    } catch (error) {
      console.error('重新生成API Token失败:', error);
      message.error('重新生成API Token失败');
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
        throw new Error('删除API Token失败');
      }

      fetchTokens();
      message.success('API Token删除成功');
    } catch (error) {
      console.error('删除API Token失败:', error);
      message.error('删除API Token失败');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      message.success('已复制到剪贴板');
    }).catch(() => {
      message.error('复制失败');
    });
  };

  const getTokenTypeTag = (type: string) => {
    const colors = {
      user: 'blue',
      product: 'green',
      metric: 'orange',
    };
    const labels = {
      user: '用户级别',
      product: '产品级别',
      metric: '指标级别',
    };
    return <Tag color={colors[type as keyof typeof colors]}>{labels[type as keyof typeof labels]}</Tag>;
  };

  const columns = [
    {
      title: 'Token名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => getTokenTypeTag(type),
    },
    {
      title: '关联资源',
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
      title: 'Token值',
      dataIndex: 'token',
      key: 'token',
      render: (token: string) => (
        <Space>
          <Text code>{token}</Text>
          <Tooltip title="复制Token">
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
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'success' : 'error'}>
          {isActive ? '激活' : '停用'}
        </Tag>
      ),
    },
    {
      title: '最后使用',
      dataIndex: 'last_used_at',
      key: 'last_used_at',
      render: (lastUsedAt: string) => 
        lastUsedAt ? dayjs(lastUsedAt).format('YYYY-MM-DD HH:mm:ss') : '-',
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (createdAt: string) => dayjs(createdAt).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '操作',
      key: 'actions',
      render: (record: ApiToken) => (
        <Space>
          <Tooltip title="重新生成">
            <Button
              type="text"
              size="small"
              icon={<ReloadOutlined />}
              onClick={() => handleRenewToken(record.id)}
            />
          </Tooltip>
          <Popconfirm
            title="确定要删除这个API Token吗？"
            onConfirm={() => handleDeleteToken(record.id)}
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
    <div className="api-tokens-page">
      <Card>
        <div className="page-header">
          <div>
            <Title level={3}>
              <KeyOutlined /> API Token 管理
            </Title>
            <Text type="secondary">
              管理不同级别的API Token，支持用户、产品和指标级别的访问控制
            </Text>
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setModalVisible(true)}
          >
            创建Token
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
            showTotal: (total) => `共 ${total} 条记录`,
          }}
        />
      </Card>

      {/* 创建Token弹窗 */}
      <Modal
        title="创建API Token"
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
            label="Token名称"
            rules={[{ required: true, message: '请输入Token名称' }]}
          >
            <Input placeholder="请输入Token名称" />
          </Form.Item>

          <Form.Item
            name="type"
            label="Token类型"
            rules={[{ required: true, message: '请选择Token类型' }]}
          >
            <Select
              placeholder="请选择Token类型"
              onChange={(value) => {
                if (value === 'product') {
                  fetchProducts();
                }
                form.setFieldsValue({ product_id: undefined, metric_id: undefined });
              }}
            >
              <Option value="user">用户级别 - 可访问用户的所有资源</Option>
              <Option value="product">产品级别 - 只能访问指定产品的资源</Option>
              <Option value="metric">指标级别 - 只能访问指定指标</Option>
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
                    label="选择产品"
                    rules={[{ required: true, message: '请选择产品' }]}
                  >
                    <Select placeholder="请选择产品">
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
                      label="选择产品"
                      rules={[{ required: true, message: '请先选择产品' }]}
                    >
                      <Select
                        placeholder="请先选择产品"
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
                      label="选择指标"
                      rules={[{ required: true, message: '请选择指标' }]}
                    >
                      <Select placeholder="请选择指标">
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

          <Form.Item label="权限设置">
            <Space direction="vertical">
              <Form.Item name="can_read" valuePropName="checked" noStyle>
                <Switch /> 读取权限
              </Form.Item>
              <Form.Item name="can_write" valuePropName="checked" noStyle>
                <Switch /> 写入权限
              </Form.Item>
              <Form.Item name="can_report" valuePropName="checked" noStyle>
                <Switch /> 上报数据权限
              </Form.Item>
            </Space>
          </Form.Item>

          <Form.Item
            name="expires_at"
            label="过期时间（可选）"
          >
            <DatePicker
              showTime
              placeholder="选择过期时间"
              style={{ width: '100%' }}
            />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                创建Token
              </Button>
              <Button onClick={() => {
                setModalVisible(false);
                form.resetFields();
              }}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 显示新Token弹窗 */}
      <Modal
        title="API Token创建成功"
        open={tokenModalVisible}
        onCancel={() => setTokenModalVisible(false)}
        footer={[
          <Button key="copy" onClick={() => copyToClipboard(newToken)}>
            复制Token
          </Button>,
          <Button key="close" type="primary" onClick={() => setTokenModalVisible(false)}>
            关闭
          </Button>,
        ]}
      >
        <div style={{ marginBottom: 16 }}>
          <Text strong>请妥善保存以下Token，关闭后将无法再次查看完整Token：</Text>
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
