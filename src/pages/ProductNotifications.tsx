import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import {
  Card,
  Button,
  Typography,
  Space,
  Spin,
  message,
  Table,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Popconfirm,
  Tag,
  Divider,
} from 'antd';
import {
  ArrowLeftOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  NotificationOutlined,
  ExperimentOutlined,
} from '@ant-design/icons';
import Breadcrumb from '../components/Breadcrumb';
import './ProductNotifications.css';

const { Title, Text } = Typography;
const { TextArea } = Input;

// interface NotificationConfig {
//   webhook_url?: string;
//   secret?: string;
//   send_key?: string;
// }

interface ProductNotification {
  id: number;
  product_id: number;
  name: string;
  type: 'work_wechat' | 'dingtalk' | 'feishu' | 'serverchan';
  enabled: boolean;
  config: string;
  description: string;
  created_at: string;
  updated_at: string;
}

interface Product {
  id: number;
  name: string;
}

const ProductNotifications: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [notifications, setNotifications] = useState<ProductNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingNotification, setEditingNotification] = useState<ProductNotification | null>(null);
  const [testingNotification, setTestingNotification] = useState(false);
  const [form] = Form.useForm();

  const notificationTypes = [
    { value: 'work_wechat', label: '企业微信', color: 'green' },
    { value: 'dingtalk', label: '钉钉群', color: 'blue' },
    { value: 'feishu', label: '飞书群', color: 'purple' },
    { value: 'serverchan', label: 'Server酱', color: 'orange' },
  ];

  // 获取产品信息
  const fetchProduct = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProduct(data.product);
      } else {
        message.error('获取产品信息失败');
        navigate('/products');
      }
    } catch (error) {
      console.error('获取产品信息失败:', error);
      message.error('获取产品信息失败');
    }
  };

  // 获取通知配置列表
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}/notifications`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setNotifications(data.notifications || []);
      } else {
        message.error('获取通知配置失败');
      }
    } catch (error) {
      console.error('获取通知配置失败:', error);
      message.error('获取通知配置失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchProduct();
      fetchNotifications();
    }
  }, [id]);

  // 返回产品详情页
  const handleBack = () => {
    navigate(`/products/${id}`);
  };

  // 打开创建/编辑模态框
  const handleOpenModal = (notification?: ProductNotification) => {
    setEditingNotification(notification || null);
    if (notification) {
      const config = JSON.parse(notification.config);
      form.setFieldsValue({
        name: notification.name,
        type: notification.type,
        enabled: notification.enabled,
        description: notification.description,
        ...config,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ enabled: true });
    }
    setModalVisible(true);
  };

  // 关闭模态框
  const handleCloseModal = () => {
    setModalVisible(false);
    setEditingNotification(null);
    form.resetFields();
  };

  // 保存通知配置
  const handleSave = async (values: any) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const { name, type, enabled, description, ...configFields } = values;
      const config = JSON.stringify(configFields);

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const url = editingNotification
        ? `${apiBaseUrl}/api/notifications/${editingNotification.id}`
        : `${apiBaseUrl}/api/products/${id}/notifications`;
      
      const method = editingNotification ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          type,
          enabled,
          config: JSON.parse(config),
          description,
        }),
      });

      if (response.ok) {
        message.success(editingNotification ? '通知配置更新成功' : '通知配置创建成功');
        handleCloseModal();
        fetchNotifications();
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '操作失败');
      }
    } catch (error) {
      console.error('保存通知配置失败:', error);
      message.error('保存通知配置失败');
    }
  };

  // 删除通知配置
  const handleDelete = async (notificationId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/notifications/${notificationId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        message.success('通知配置删除成功');
        fetchNotifications();
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '删除失败');
      }
    } catch (error) {
      console.error('删除通知配置失败:', error);
      message.error('删除通知配置失败');
    }
  };

  // 测试通知
  const handleTest = async (notificationId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/notifications/${notificationId}/test`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        message.success('测试通知发送成功');
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '测试通知发送失败');
      }
    } catch (error) {
      console.error('测试通知失败:', error);
      message.error('测试通知失败');
    }
  };

  // 在弹窗内测试通知（无需保存）
  const handleTestInModal = async () => {
    try {
      // 验证必填字段
      await form.validateFields(['type', 'webhook_url']);
      
      const formValues = form.getFieldsValue();
      const { type, webhook_url, secret, send_key } = formValues;

      // 构建配置对象
      const config: any = {};
      if (type === 'work_wechat') {
        config.webhook_url = webhook_url;
      } else if (type === 'dingtalk') {
        config.webhook_url = webhook_url;
        if (secret) config.secret = secret;
      } else if (type === 'feishu') {
        config.webhook_url = webhook_url;
        if (secret) config.secret = secret;
      } else if (type === 'serverchan') {
        config.send_key = send_key;
      }

      setTestingNotification(true);

      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/notifications/test-config`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type,
          config,
        }),
      });

      if (response.ok) {
        message.success('测试通知发送成功，请检查接收终端');
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '测试通知发送失败');
      }
    } catch (error: any) {
      if (error.errorFields) {
        message.error('请先填写必填字段');
      } else {
        console.error('测试通知失败:', error);
        message.error('测试通知失败');
      }
    } finally {
      setTestingNotification(false);
    }
  };

  // 渲染配置字段
  const renderConfigFields = (type: string) => {
    switch (type) {
      case 'work_wechat':
        return (
          <Form.Item
            name="webhook_url"
            label="Webhook URL"
            rules={[{ required: true, message: '请输入企业微信机器人Webhook URL' }]}
          >
            <Input placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..." />
          </Form.Item>
        );
      case 'dingtalk':
        return (
          <>
            <Form.Item
              name="webhook_url"
              label="Webhook URL"
              rules={[{ required: true, message: '请输入钉钉群机器人Webhook URL' }]}
            >
              <Input placeholder="https://oapi.dingtalk.com/robot/send?access_token=..." />
            </Form.Item>
            <Form.Item
              name="secret"
              label="密钥"
              help="可选，用于加签验证"
            >
              <Input placeholder="SEC..." />
            </Form.Item>
          </>
        );
      case 'feishu':
        return (
          <>
            <Form.Item
              name="webhook_url"
              label="Webhook URL"
              rules={[{ required: true, message: '请输入飞书群机器人Webhook URL' }]}
            >
              <Input placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/..." />
            </Form.Item>
            <Form.Item
              name="secret"
              label="密钥"
              help="可选，用于签名验证"
            >
              <Input placeholder="密钥" />
            </Form.Item>
          </>
        );
      case 'serverchan':
        return (
          <Form.Item
            name="send_key"
            label="SendKey"
            rules={[{ required: true, message: '请输入Server酱SendKey' }]}
          >
            <Input placeholder="SCT..." />
          </Form.Item>
        );
      default:
        return null;
    }
  };

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: ProductNotification) => (
        <div>
          <Text strong>{text}</Text>
          {record.description && (
            <div>
              <Text type="secondary" style={{ fontSize: '12px' }}>
                {record.description}
              </Text>
            </div>
          )}
        </div>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => {
        const typeInfo = notificationTypes.find(t => t.value === type);
        return (
          <Tag color={typeInfo?.color}>
            {typeInfo?.label}
          </Tag>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean) => (
        <Tag color={enabled ? 'green' : 'red'}>
          {enabled ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (time: string) => new Date(time).toLocaleString(),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: ProductNotification) => (
        <Space>
          <Button
            type="link"
            icon={<ExperimentOutlined />}
            onClick={() => handleTest(record.id)}
            size="small"
          >
            测试
          </Button>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleOpenModal(record)}
            size="small"
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个通知配置吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="link"
              danger
              icon={<DeleteOutlined />}
              size="small"
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="product-notifications-loading">
        <Spin size="large" />
        <p>加载中...</p>
      </div>
    );
  }

  return (
    <div className="product-notifications">
      <Breadcrumb
        items={[
          { title: '产品列表', path: '/products' },
          { title: product?.name || '产品详情', path: `/products/${id}` },
          { title: '外部通知' },
        ]}
      />

      <div className="product-notifications-header">
        <div className="header-left">
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={handleBack}
            className="back-button"
          >
            返回
          </Button>
          <div className="header-info">
            <Title level={2} className="page-title">
              <NotificationOutlined style={{ marginRight: 8 }} />
              外部通知配置
            </Title>
            <Text type="secondary">
              为产品 "{product?.name}" 配置指标变更通知
            </Text>
          </div>
        </div>
        <div className="header-actions">
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => handleOpenModal()}
            size="large"
          >
            添加通知
          </Button>
        </div>
      </div>

      <Card className="notifications-card">
        <Table
          columns={columns}
          dataSource={notifications}
          rowKey="id"
          pagination={false}
          locale={{
            emptyText: '暂无通知配置，点击上方"添加通知"按钮开始配置',
          }}
        />
      </Card>

      <Modal
        title={editingNotification ? '编辑通知配置' : '添加通知配置'}
        open={modalVisible}
        onCancel={handleCloseModal}
        footer={null}
        width={600}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
          initialValues={{ enabled: true }}
        >
          <Form.Item
            name="name"
            label="配置名称"
            rules={[{ required: true, message: '请输入配置名称' }]}
          >
            <Input placeholder="例如：开发群通知" />
          </Form.Item>

          <Form.Item
            name="type"
            label="通知类型"
            rules={[{ required: true, message: '请选择通知类型' }]}
          >
            <Select
              placeholder="选择通知类型"
              onChange={(_: any) => {
                // 清空配置字段
                const configFields = ['webhook_url', 'secret', 'send_key'];
                const currentValues = form.getFieldsValue();
                configFields.forEach(field => {
                  delete currentValues[field];
                });
                form.setFieldsValue(currentValues);
              }}
            >
              {notificationTypes.map(type => (
                <Select.Option key={type.value} value={type.value}>
                  <Tag color={type.color}>{type.label}</Tag>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item dependencies={['type']}>
            {({ getFieldValue }) => {
              const type = getFieldValue('type');
              return type ? renderConfigFields(type) : null;
            }}
          </Form.Item>

          <Form.Item
            name="description"
            label="描述"
          >
            <TextArea
              placeholder="可选，描述这个通知配置的用途"
              rows={3}
            />
          </Form.Item>

          <Form.Item
            name="enabled"
            label="启用状态"
            valuePropName="checked"
          >
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>

          <Divider />

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                {editingNotification ? '更新' : '创建'}
              </Button>
              <Button 
                icon={<ExperimentOutlined />}
                onClick={handleTestInModal}
                loading={testingNotification}
              >
                测试通知
              </Button>
              <Button onClick={handleCloseModal}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ProductNotifications;
