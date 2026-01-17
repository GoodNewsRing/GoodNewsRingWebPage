import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
  InputNumber,
  Tabs,
  Collapse,
  Statistic,
  Row,
  Col,
  Tooltip,
  Progress,
} from 'antd';
import {
  ArrowLeftOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  NotificationOutlined,
  ExperimentOutlined,
  HistoryOutlined,
  SettingOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import Breadcrumb from '../components/Breadcrumb';
import {
  WebHookConfig,
  EmailConfig,
  TelegramConfig,
  SlackConfig,
  DiscordConfig,
  BrowserPushConfig,
} from '../components/notifications';
import './ProductNotifications.css';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;
const { Panel } = Collapse;

interface ProductNotification {
  id: number;
  product_id: number;
  name: string;
  type: 'work_wechat' | 'dingtalk' | 'feishu' | 'serverchan' | 'webhook' | 'email' | 'telegram' | 'slack' | 'discord' | 'browser_push';
  enabled: boolean;
  config: string;
  description: string;
  trigger_type: string;
  trigger_threshold: number;
  cooldown_minutes: number;
  title_template: string;
  content_template: string;
  max_retries: number;
  retry_interval: number;
  total_sent: number;
  success_count: number;
  failure_count: number;
  last_sent_at: string | null;
  success_rate: number;
  is_healthy: boolean;
  created_at: string;
  updated_at: string;
}

interface NotificationRecord {
  id: number;
  notification_config_id: number;
  metric_id: number;
  status: 'pending' | 'success' | 'failed' | 'retrying';
  request_payload: string;
  response_payload: string;
  error_message: string;
  retry_count: number;
  next_retry_at: string | null;
  created_at: string;
  updated_at: string;
}

interface NotificationStats {
  total_sent: number;
  success_count: number;
  failure_count: number;
  pending_count: number;
  retrying_count: number;
  success_rate: number;
  last_sent_at: string | null;
  is_healthy: boolean;
}

interface Product {
  id: number;
  name: string;
}

const ProductNotifications: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [notifications, setNotifications] = useState<ProductNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingNotification, setEditingNotification] = useState<ProductNotification | null>(null);
  const [testingNotification, setTestingNotification] = useState(false);
  const [form] = Form.useForm();
  
  // 通知记录相关状态
  const [recordsModalVisible, setRecordsModalVisible] = useState(false);
  const [selectedNotificationId, setSelectedNotificationId] = useState<number | null>(null);
  const [records, setRecords] = useState<NotificationRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsTotal, setRecordsTotal] = useState(0);
  const [recordsPage, setRecordsPage] = useState(1);
  const [stats, setStats] = useState<NotificationStats | null>(null);
  
  // 模板预览相关状态
  const [templatePreview, setTemplatePreview] = useState<{ title: string; content: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const notificationTypes = [
    { value: 'work_wechat', label: t('productNotifications.types.workWechat'), color: 'green' },
    { value: 'dingtalk', label: t('productNotifications.types.dingtalk'), color: 'blue' },
    { value: 'feishu', label: t('productNotifications.types.feishu'), color: 'purple' },
    { value: 'serverchan', label: t('productNotifications.types.serverchan'), color: 'orange' },
    { value: 'webhook', label: t('productNotifications.types.webhook'), color: 'cyan' },
    { value: 'email', label: t('productNotifications.types.email'), color: 'magenta' },
    { value: 'telegram', label: t('productNotifications.types.telegram'), color: 'geekblue' },
    { value: 'slack', label: t('productNotifications.types.slack'), color: 'lime' },
    { value: 'discord', label: t('productNotifications.types.discord'), color: 'volcano' },
    { value: 'browser_push', label: t('productNotifications.types.browserPush'), color: 'gold' },
  ];

  const triggerTypes = [
    { value: 'any_change', label: t('productNotifications.triggers.anyChange'), description: t('productNotifications.triggers.anyChangeDesc') },
    { value: 'absolute', label: t('productNotifications.triggers.absolute'), description: t('productNotifications.triggers.absoluteDesc') },
    { value: 'relative', label: t('productNotifications.triggers.relative'), description: t('productNotifications.triggers.relativeDesc') },
  ];

  const statusColors: Record<string, string> = {
    pending: 'processing',
    success: 'success',
    failed: 'error',
    retrying: 'warning',
  };

  const statusLabels: Record<string, string> = {
    pending: t('productNotifications.status.pending'),
    success: t('productNotifications.status.success'),
    failed: t('productNotifications.status.failed'),
    retrying: t('productNotifications.status.retrying'),
  };

  // 获取产品信息
  const fetchProduct = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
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
        message.error(t('productNotifications.fetchProductFailed'));
        navigate('/products');
      }
    } catch (error) {
      console.error('获取产品信息失败:', error);
      message.error(t('productNotifications.fetchProductFailed'));
    }
  };

  // 获取通知配置列表
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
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
        message.error(t('productNotifications.fetchFailed'));
      }
    } catch (error) {
      console.error('获取通知配置失败:', error);
      message.error(t('productNotifications.fetchFailed'));
    } finally {
      setLoading(false);
    }
  };

  // 获取通知记录
  const fetchRecords = async (notificationId: number, page: number = 1) => {
    try {
      setRecordsLoading(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(
        `${apiBaseUrl}/api/notifications/${notificationId}/records?page=${page}&page_size=10`,
        {
          headers: { 'Authorization': `Bearer ${token}` },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setRecords(data.records || []);
        setRecordsTotal(data.total || 0);
      }
    } catch (error) {
      console.error('获取通知记录失败:', error);
    } finally {
      setRecordsLoading(false);
    }
  };

  // 获取通知统计
  const fetchStats = async (notificationId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(
        `${apiBaseUrl}/api/notifications/${notificationId}/stats`,
        {
          headers: { 'Authorization': `Bearer ${token}` },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setStats(data.stats);
      }
    } catch (error) {
      console.error('获取统计信息失败:', error);
    }
  };

  // 预览模板
  const handlePreviewTemplate = async () => {
    try {
      setPreviewLoading(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const values = form.getFieldsValue();
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/notifications/test-template`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title_template: values.title_template,
          content_template: values.content_template,
          product_name: product?.name || '示例产品',
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setTemplatePreview({ title: data.title, content: data.content });
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '模板预览失败');
      }
    } catch (error) {
      console.error('模板预览失败:', error);
    } finally {
      setPreviewLoading(false);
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
    setTemplatePreview(null);
    if (notification) {
      const config = JSON.parse(notification.config);
      form.setFieldsValue({
        name: notification.name,
        type: notification.type,
        enabled: notification.enabled,
        description: notification.description,
        trigger_type: notification.trigger_type || 'any_change',
        trigger_threshold: notification.trigger_threshold || 0,
        cooldown_minutes: notification.cooldown_minutes || 0,
        title_template: notification.title_template || '',
        content_template: notification.content_template || '',
        max_retries: notification.max_retries || 3,
        retry_interval: notification.retry_interval || 30,
        ...config,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        enabled: true,
        trigger_type: 'any_change',
        trigger_threshold: 0,
        cooldown_minutes: 0,
        max_retries: 3,
        retry_interval: 30,
      });
    }
    setModalVisible(true);
  };

  // 关闭模态框
  const handleCloseModal = () => {
    setModalVisible(false);
    setEditingNotification(null);
    setTemplatePreview(null);
    form.resetFields();
  };

  // 打开记录模态框
  const handleOpenRecordsModal = (notificationId: number) => {
    setSelectedNotificationId(notificationId);
    setRecordsPage(1);
    fetchRecords(notificationId, 1);
    fetchStats(notificationId);
    setRecordsModalVisible(true);
  };

  // 关闭记录模态框
  const handleCloseRecordsModal = () => {
    setRecordsModalVisible(false);
    setSelectedNotificationId(null);
    setRecords([]);
    setStats(null);
  };

  // 保存通知配置
  const handleSave = async (values: any) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
        return;
      }

      const {
        name, type, enabled, description,
        trigger_type, trigger_threshold, cooldown_minutes,
        title_template, content_template,
        max_retries, retry_interval,
        ...configFields
      } = values;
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
          trigger_type,
          trigger_threshold: trigger_threshold || 0,
          cooldown_minutes: cooldown_minutes || 0,
          title_template: title_template || '',
          content_template: content_template || '',
          max_retries: max_retries || 3,
          retry_interval: retry_interval || 30,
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
      message.error(t('productNotifications.saveFailed'));
    }
  };

  // 删除通知配置
  const handleDelete = async (notificationId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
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
        message.success(t('productNotifications.deleteSuccess'));
        fetchNotifications();
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '删除失败');
      }
    } catch (error) {
      console.error('删除通知配置失败:', error);
      message.error(t('productNotifications.deleteFailed'));
    }
  };

  // 测试通知
  const handleTest = async (notificationId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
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
        message.success(t('productNotifications.testSuccess'));
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '测试通知发送失败');
      }
    } catch (error) {
      console.error('测试通知失败:', error);
      message.error(t('productNotifications.testFailed'));
    }
  };

  // 在弹窗内测试通知（无需保存）
  const handleTestInModal = async () => {
    try {
      await form.validateFields(['type', 'webhook_url']);
      
      const formValues = form.getFieldsValue();
      const { type, webhook_url, secret, send_key } = formValues;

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
        message.error(t('productNotifications.loginRequired'));
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/notifications/test-config`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type, config }),
      });

      if (response.ok) {
        message.success(t('productNotifications.testSuccessCheck'));
      } else {
        const errorData = await response.json();
        message.error(errorData.error || '测试通知发送失败');
      }
    } catch (error: any) {
      if (error.errorFields) {
        message.error(t('productNotifications.fillRequiredFields'));
      } else {
        console.error('测试通知失败:', error);
        message.error(t('productNotifications.testFailed'));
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
            <Form.Item name="secret" label="密钥" help="可选，用于加签验证">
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
            <Form.Item name="secret" label="密钥" help="可选，用于签名验证">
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
      case 'webhook':
        return (
          <Form.Item name="webhook_config" label="WebHook 配置">
            <WebHookConfig />
          </Form.Item>
        );
      case 'email':
        return (
          <Form.Item name="email_config" label="邮件配置">
            <EmailConfig />
          </Form.Item>
        );
      case 'telegram':
        return (
          <Form.Item name="telegram_config" label="Telegram 配置">
            <TelegramConfig />
          </Form.Item>
        );
      case 'slack':
        return (
          <Form.Item name="slack_config" label="Slack 配置">
            <SlackConfig />
          </Form.Item>
        );
      case 'discord':
        return (
          <Form.Item name="discord_config" label="Discord 配置">
            <DiscordConfig />
          </Form.Item>
        );
      case 'browser_push':
        return (
          <Form.Item name="browser_push_config" label="浏览器推送配置">
            <BrowserPushConfig />
          </Form.Item>
        );
      default:
        return null;
    }
  };

  // 渲染触发条件配置
  const renderTriggerFields = () => (
    <Collapse ghost>
      <Panel header={<><SettingOutlined /> 触发条件配置</>} key="trigger">
        <Form.Item
          name="trigger_type"
          label="触发类型"
          tooltip="选择何时触发通知"
        >
          <Select>
            {triggerTypes.map(t => (
              <Select.Option key={t.value} value={t.value}>
                <div>
                  <div>{t.label}</div>
                  <Text type="secondary" style={{ fontSize: 12 }}>{t.description}</Text>
                </div>
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item dependencies={['trigger_type']}>
          {({ getFieldValue }) => {
            const triggerType = getFieldValue('trigger_type');
            if (triggerType === 'absolute') {
              return (
                <Form.Item
                  name="trigger_threshold"
                  label="绝对阈值"
                  tooltip="变化量超过此值时触发通知"
                >
                  <InputNumber min={0} style={{ width: '100%' }} placeholder="例如: 10" />
                </Form.Item>
              );
            }
            if (triggerType === 'relative') {
              return (
                <Form.Item
                  name="trigger_threshold"
                  label="相对阈值 (%)"
                  tooltip="变化百分比超过此值时触发通知"
                >
                  <InputNumber min={0} max={100} style={{ width: '100%' }} placeholder="例如: 5" />
                </Form.Item>
              );
            }
            return null;
          }}
        </Form.Item>

        <Form.Item
          name="cooldown_minutes"
          label="静默期 (分钟)"
          tooltip="同一指标在静默期内不会重复发送通知"
        >
          <InputNumber min={0} style={{ width: '100%' }} placeholder="0 表示不限制" />
        </Form.Item>
      </Panel>
    </Collapse>
  );

  // 渲染模板配置
  const renderTemplateFields = () => (
    <Collapse ghost>
      <Panel header={<><EditOutlined /> 自定义模板</>} key="template">
        <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
          支持变量: {'${product_name}'}, {'${metric_name}'}, {'${old_value}'}, {'${new_value}'}, 
          {'${change_value}'}, {'${change_percent}'}, {'${unit}'}, {'${timestamp}'}
        </Text>
        
        <Form.Item name="title_template" label="标题模板">
          <Input placeholder="留空使用默认模板，例如: 🔔 ${product_name} - 指标变更通知" />
        </Form.Item>

        <Form.Item name="content_template" label="内容模板">
          <TextArea
            rows={4}
            placeholder="留空使用默认模板"
          />
        </Form.Item>

        <Space>
          <Button onClick={handlePreviewTemplate} loading={previewLoading}>
            预览模板
          </Button>
        </Space>

        {templatePreview && (
          <Card size="small" style={{ marginTop: 16 }} title="模板预览">
            <Paragraph strong>{templatePreview.title}</Paragraph>
            <Paragraph style={{ whiteSpace: 'pre-wrap' }}>{templatePreview.content}</Paragraph>
          </Card>
        )}
      </Panel>
    </Collapse>
  );

  // 渲染重试配置
  const renderRetryFields = () => (
    <Collapse ghost>
      <Panel header={<><SyncOutlined /> 重试配置</>} key="retry">
        <Form.Item
          name="max_retries"
          label="最大重试次数"
          tooltip="发送失败后的最大重试次数"
        >
          <InputNumber min={0} max={10} style={{ width: '100%' }} />
        </Form.Item>

        <Form.Item
          name="retry_interval"
          label="初始重试间隔 (秒)"
          tooltip="首次重试的等待时间，后续重试会指数增长"
        >
          <InputNumber min={10} max={3600} style={{ width: '100%' }} />
        </Form.Item>
      </Panel>
    </Collapse>
  );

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
        return <Tag color={typeInfo?.color}>{typeInfo?.label}</Tag>;
      },
    },
    {
      title: '触发条件',
      key: 'trigger',
      render: (_: any, record: ProductNotification) => {
        const triggerInfo = triggerTypes.find(t => t.value === record.trigger_type);
        return (
          <Tooltip title={triggerInfo?.description}>
            <Tag>
              {triggerInfo?.label || '任意变化'}
              {record.trigger_type !== 'any_change' && ` (${record.trigger_threshold}${record.trigger_type === 'relative' ? '%' : ''})`}
            </Tag>
          </Tooltip>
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
      title: '健康状态',
      key: 'health',
      render: (_: any, record: ProductNotification) => {
        if (record.total_sent === 0) {
          return <Tag>暂无数据</Tag>;
        }
        return (
          <Tooltip title={`成功率: ${record.success_rate.toFixed(1)}%`}>
            <Tag color={record.is_healthy ? 'green' : 'red'} icon={record.is_healthy ? <CheckCircleOutlined /> : <CloseCircleOutlined />}>
              {record.is_healthy ? '健康' : '异常'}
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: ProductNotification) => (
        <Space>
          <Button type="link" icon={<HistoryOutlined />} onClick={() => handleOpenRecordsModal(record.id)} size="small">
            记录
          </Button>
          <Button type="link" icon={<ExperimentOutlined />} onClick={() => handleTest(record.id)} size="small">
            测试
          </Button>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} size="small">
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个通知配置吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />} size="small">
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const recordColumns = [
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={statusColors[status]}>{statusLabels[status]}</Tag>
      ),
    },
    {
      title: '发送时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (time: string) => new Date(time).toLocaleString(),
    },
    {
      title: '重试次数',
      dataIndex: 'retry_count',
      key: 'retry_count',
    },
    {
      title: '错误信息',
      dataIndex: 'error_message',
      key: 'error_message',
      ellipsis: true,
      render: (text: string) => text || '-',
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: NotificationRecord) => (
        <Tooltip title="查看详情">
          <Button
            type="link"
            icon={<EyeOutlined />}
            size="small"
            onClick={() => {
              Modal.info({
                title: '通知记录详情',
                width: 600,
                content: (
                  <div>
                    <Paragraph><Text strong>状态:</Text> {statusLabels[record.status]}</Paragraph>
                    <Paragraph><Text strong>发送时间:</Text> {new Date(record.created_at).toLocaleString()}</Paragraph>
                    <Paragraph><Text strong>重试次数:</Text> {record.retry_count}</Paragraph>
                    {record.error_message && (
                      <Paragraph><Text strong>错误信息:</Text> {record.error_message}</Paragraph>
                    )}
                    {record.next_retry_at && (
                      <Paragraph><Text strong>下次重试:</Text> {new Date(record.next_retry_at).toLocaleString()}</Paragraph>
                    )}
                  </div>
                ),
              });
            }}
          />
        </Tooltip>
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
          <Button icon={<ArrowLeftOutlined />} onClick={handleBack} className="back-button">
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
          <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()} size="large">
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
          locale={{ emptyText: '暂无通知配置，点击上方"添加通知"按钮开始配置' }}
        />
      </Card>

      {/* 创建/编辑模态框 */}
      <Modal
        title={editingNotification ? '编辑通知配置' : '添加通知配置'}
        open={modalVisible}
        onCancel={handleCloseModal}
        footer={null}
        width={860}
        destroyOnClose
        className="notification-config-modal"
      >
        <Form 
          form={form} 
          layout="vertical" 
          onFinish={handleSave} 
          initialValues={{ enabled: true, trigger_type: 'any_change', max_retries: 3, retry_interval: 30 }}
          className="notification-config-form"
        >
          <Tabs defaultActiveKey="basic" items={[
            {
              key: 'basic',
              label: '基本配置',
              children: (
                <div className="form-section">
                  <Row gutter={24}>
                    <Col span={12}>
                      <Form.Item name="name" label="配置名称" rules={[{ required: true, message: '请输入配置名称' }]}>
                        <Input placeholder="例如：开发群通知" size="large" />
                      </Form.Item>
                    </Col>
                    <Col span={12}>
                      <Form.Item name="type" label="通知类型" rules={[{ required: true, message: '请选择通知类型' }]}>
                        <Select
                          placeholder="选择通知类型"
                          size="large"
                          onChange={() => {
                            const configFields = ['webhook_url', 'secret', 'send_key'];
                            const currentValues = form.getFieldsValue();
                            configFields.forEach(field => { delete currentValues[field]; });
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
                    </Col>
                  </Row>

                  <div className="config-fields-section">
                    <Form.Item dependencies={['type']}>
                      {({ getFieldValue }) => {
                        const type = getFieldValue('type');
                        return type ? renderConfigFields(type) : null;
                      }}
                    </Form.Item>
                  </div>

                  <Row gutter={24}>
                    <Col span={18}>
                      <Form.Item name="description" label="描述">
                        <TextArea placeholder="可选，描述这个通知配置的用途" rows={2} />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item name="enabled" label="启用状态" valuePropName="checked">
                        <Switch checkedChildren="启用" unCheckedChildren="禁用" />
                      </Form.Item>
                    </Col>
                  </Row>
                </div>
              ),
            },
            {
              key: 'advanced',
              label: '高级配置',
              children: (
                <div className="form-section advanced-section">
                  {renderTriggerFields()}
                  <Divider style={{ margin: '16px 0' }} />
                  {renderTemplateFields()}
                  <Divider style={{ margin: '16px 0' }} />
                  {renderRetryFields()}
                </div>
              ),
            },
          ]} />

          <div className="modal-footer">
            <Space size="middle">
              <Button onClick={handleCloseModal}>取消</Button>
              <Button icon={<ExperimentOutlined />} onClick={handleTestInModal} loading={testingNotification}>
                测试通知
              </Button>
              <Button type="primary" htmlType="submit" size="large">
                {editingNotification ? '更新配置' : '创建配置'}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* 通知记录模态框 */}
      <Modal
        title="通知发送记录"
        open={recordsModalVisible}
        onCancel={handleCloseRecordsModal}
        footer={null}
        width={900}
        destroyOnClose
      >
        {stats && (
          <Card size="small" style={{ marginBottom: 16 }}>
            <Row gutter={16}>
              <Col span={4}>
                <Statistic title="总发送" value={stats.total_sent} />
              </Col>
              <Col span={4}>
                <Statistic title="成功" value={stats.success_count} valueStyle={{ color: '#3f8600' }} prefix={<CheckCircleOutlined />} />
              </Col>
              <Col span={4}>
                <Statistic title="失败" value={stats.failure_count} valueStyle={{ color: '#cf1322' }} prefix={<CloseCircleOutlined />} />
              </Col>
              <Col span={4}>
                <Statistic title="重试中" value={stats.retrying_count} valueStyle={{ color: '#faad14' }} prefix={<SyncOutlined />} />
              </Col>
              <Col span={8}>
                <div style={{ textAlign: 'center' }}>
                  <Text type="secondary">成功率</Text>
                  <Progress
                    percent={stats.success_rate}
                    status={stats.is_healthy ? 'success' : 'exception'}
                    format={percent => `${percent?.toFixed(1)}%`}
                  />
                </div>
              </Col>
            </Row>
          </Card>
        )}

        <Table
          columns={recordColumns}
          dataSource={records}
          rowKey="id"
          loading={recordsLoading}
          pagination={{
            current: recordsPage,
            total: recordsTotal,
            pageSize: 10,
            onChange: (page) => {
              setRecordsPage(page);
              if (selectedNotificationId) {
                fetchRecords(selectedNotificationId, page);
              }
            },
          }}
          locale={{ emptyText: '暂无发送记录' }}
        />
      </Modal>
    </div>
  );
};

export default ProductNotifications;
