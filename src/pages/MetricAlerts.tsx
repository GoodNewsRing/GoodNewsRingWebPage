import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Typography,
  message,
  Switch,
  Tag,
  Tooltip,
  Modal,
  Form,
  Input,
  Select,
  Radio,
  Breadcrumb,
  Row,
  Col,
  Statistic,
  Divider,
  Alert
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SettingOutlined,
  HomeOutlined,
  AppstoreOutlined,
  BarChartOutlined,
  SoundOutlined,
  AudioOutlined,
  PlayCircleOutlined,
  BellOutlined
} from '@ant-design/icons';
import AlertForm from '../components/AlertForm';
import './MetricAlerts.css';

const { Title, Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

interface MetricAlert {
  id: number;
  metric_id: number;
  name: string;
  alert_type: string;
  enabled: boolean;
  trigger_condition: string;
  speech_text: string;
  audio_file: string;
  audio_type: string;
  created_at: string;
  updated_at: string;
}

interface Metric {
  id: number;
  name: string;
  description: string;
  product: {
    id: number;
    name: string;
  };
}

interface BuiltinAudio {
  id: string;
  name: string;
  file: string;
}

interface TriggerCondition {
  type: string;
  threshold: number;
  time_window: number;
  description: string;
}

const MetricAlerts: React.FC = () => {
  const { id: productId, metricId } = useParams<{ id: string; metricId: string }>();
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<MetricAlert[]>([]);
  const [metric, setMetric] = useState<Metric | null>(null);
  const [builtinAudios, setBuiltinAudios] = useState<BuiltinAudio[]>([]);
  const [speechTemplates, setSpeechTemplates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [currentAlert, setCurrentAlert] = useState<MetricAlert | null>(null);
  const [form] = Form.useForm();

  // 获取指标信息
  const fetchMetric = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        navigate('/login');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/metrics/${metricId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取指标信息失败');
      }

      const data = await response.json();
      setMetric(data.metric);
    } catch (error) {
      console.error('获取指标信息失败:', error);
      message.error('获取指标信息失败');
    }
  };

  // 获取提醒配置列表
  const fetchAlerts = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }

      const response = await fetch(`http://localhost:58306/api/metrics/${metricId}/alerts`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取提醒配置失败');
      }

      const data = await response.json();
      const alertsList = data.alerts || [];
      setAlerts(alertsList);

      // 如果没有提醒配置，创建默认配置
      // if (alertsList.length === 0 && metric) {
      //   await createDefaultAlert();
      // }
    } catch (error) {
      console.error('获取提醒配置失败:', error);
      message.error('获取提醒配置失败');
    } finally {
      setLoading(false);
    }
  };

  // 创建默认提醒配置
  const createDefaultAlert = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token || !metric) {
        return;
      }

      // 根据指标类型创建默认配置
      const defaultConfig = getDefaultAlertConfig(metric.name);

      const alertData = {
        name: defaultConfig.name,
        alert_type: 'speech',
        enabled: true,
        trigger_condition: JSON.stringify({
          type: 'any',
          threshold: 0,
          time_window: 60,
          description: '任何增长',
        }),
        speech_text: defaultConfig.speechText,
        audio_file: '',
        audio_type: 'builtin',
      };

      const response = await fetch(`http://localhost:58306/api/metrics/${metricId}/alerts`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(alertData),
      });

      if (response.ok) {
        console.log('默认提醒配置创建成功');
        // 重新获取提醒配置列表
        const updatedResponse = await fetch(`http://localhost:58306/api/metrics/${metricId}/alerts`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        if (updatedResponse.ok) {
          const updatedData = await updatedResponse.json();
          setAlerts(updatedData.alerts || []);
        }
      }
    } catch (error) {
      console.error('创建默认提醒配置失败:', error);
    }
  };

  // 获取默认提醒配置
  const getDefaultAlertConfig = (metricName: string) => {
    const lowerName = metricName.toLowerCase();

    if (lowerName.includes('star')) {
      return {
        name: 'GitHub Stars增长提醒',
        speechText: '恭喜！GitHub Stars增加了，当前数值为$current_value个',
      };
    } else if (lowerName.includes('fork')) {
      return {
        name: 'GitHub Forks增长提醒',
        speechText: '太棒了！GitHub Forks增加了，当前数值为$current_value个',
      };
    } else if (lowerName.includes('watch')) {
      return {
        name: 'GitHub Watchers增长提醒',
        speechText: '好消息！GitHub Watchers增加了，当前数值为$current_value个',
      };
    } else if (lowerName.includes('issue')) {
      return {
        name: 'GitHub Issues变化提醒',
        speechText: 'GitHub Issues有新变化，当前数值为$current_value个',
      };
    } else if (lowerName.includes('pr') || lowerName.includes('pull')) {
      return {
        name: 'GitHub Pull Requests变化提醒',
        speechText: 'GitHub Pull Requests有新变化，当前数值为$current_value个',
      };
    } else {
      return {
        name: `${metricName}变化提醒`,
        speechText: `${metricName}有新变化，当前数值为$current_value`,
      };
    }
  };

  // 获取内置音频列表
  const fetchBuiltinAudios = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }

      const response = await fetch('http://localhost:58306/api/builtin-audios', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取内置音频失败');
      }

      const data = await response.json();
      setBuiltinAudios(data.audios || []);
    } catch (error) {
      console.error('获取内置音频失败:', error);
    }
  };

  // 获取语音模板
  const fetchSpeechTemplates = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }

      const response = await fetch('http://localhost:58306/api/speech-templates', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('获取语音模板失败');
      }

      const data = await response.json();
      setSpeechTemplates(data.templates || []);
    } catch (error) {
      console.error('获取语音模板失败:', error);
    }
  };



  // 更新提醒配置
  const handleUpdateAlert = async (values: any) => {
    if (!currentAlert) return;

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      // 构造触发条件
      const triggerCondition: TriggerCondition = {
        type: values.trigger_type,
        threshold: values.threshold || 0,
        time_window: values.time_window || 60,
        description: getTriggerDescription(values.trigger_type, values.threshold),
      };

      const alertData = {
        name: values.name,
        alert_type: values.alert_type,
        enabled: values.enabled !== false,
        trigger_condition: JSON.stringify(triggerCondition),
        speech_text: values.speech_text || '',
        audio_file: values.audio_file || '',
        audio_type: values.audio_type || 'builtin',
      };

      const response = await fetch(`http://localhost:58306/api/alerts/${currentAlert.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(alertData),
      });

      if (!response.ok) {
        throw new Error('更新提醒配置失败');
      }

      message.success('提醒配置更新成功');
      setEditModalVisible(false);
      setCurrentAlert(null);
      form.resetFields();
      fetchAlerts();
    } catch (error) {
      console.error('更新提醒配置失败:', error);
      message.error('更新提醒配置失败');
    }
  };

  // 删除提醒配置
  const handleDeleteAlert = async (alertId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/alerts/${alertId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('删除提醒配置失败');
      }

      message.success('提醒配置删除成功');
      fetchAlerts();
    } catch (error) {
      console.error('删除提醒配置失败:', error);
      message.error('删除提醒配置失败');
    }
  };

  // 切换提醒配置状态
  const handleToggleStatus = async (alertId: number, enabled: boolean) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/alerts/${alertId}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled }),
      });

      if (!response.ok) {
        throw new Error('更新提醒状态失败');
      }

      message.success(`提醒已${enabled ? '启用' : '禁用'}`);
      fetchAlerts();
    } catch (error) {
      console.error('更新提醒状态失败:', error);
      message.error('更新提醒状态失败');
    }
  };

  // 获取触发条件描述
  const getTriggerDescription = (type: string, threshold?: number): string => {
    switch (type) {
      case 'any':
        return '任何增长';
      case 'absolute':
        return `增长超过 ${threshold || 0}`;
      case 'relative':
        return `增长超过 ${threshold || 0}%`;
      default:
        return '未知条件';
    }
  };

  // 测试提醒配置
  const handleTestAlert = async (alertId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error('请先登录');
        return;
      }

      const response = await fetch(`http://localhost:58306/api/alerts/${alertId}/test`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('测试提醒失败');
      }

      const data = await response.json();

      if (data.type === 'speech') {
        // 使用Web Speech API播放语音
        if ('speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(data.text);
          utterance.lang = 'zh-CN';
          speechSynthesis.speak(utterance);
          message.success('语音播报测试完成');
        } else {
          message.warning('浏览器不支持语音播报功能');
        }
      } else if (data.type === 'audio') {
        // 播放音频文件
        const audio = new Audio(data.audio_file);
        audio.play().then(() => {
          message.success('音频播放测试完成');
        }).catch(() => {
          message.error('音频播放失败');
        });
      }
    } catch (error) {
      console.error('测试提醒失败:', error);
      message.error('测试提醒失败');
    }
  };

  // 编辑提醒配置
  const handleEditAlert = (alert: MetricAlert) => {
    setCurrentAlert(alert);

    // 解析触发条件
    let triggerCondition: TriggerCondition = {
      type: 'any',
      threshold: 0,
      time_window: 60,
      description: '任何增长',
    };

    if (alert.trigger_condition) {
      try {
        triggerCondition = JSON.parse(alert.trigger_condition);
      } catch (e) {
        console.error('解析触发条件失败:', e);
      }
    }

    // 设置表单初始值
    form.setFieldsValue({
      name: alert.name,
      alert_type: alert.alert_type,
      enabled: alert.enabled,
      trigger_type: triggerCondition.type,
      threshold: triggerCondition.threshold,
      time_window: triggerCondition.time_window,
      speech_text: alert.speech_text,
      audio_file: alert.audio_file,
      audio_type: alert.audio_type,
    });

    setEditModalVisible(true);
  };

  // 获取提醒类型标签
  const getAlertTypeTag = (type: string) => {
    const typeMap: { [key: string]: { color: string; icon: React.ReactNode; text: string } } = {
      'speech': { color: 'blue', icon: <SoundOutlined />, text: '语音播报' },
      'audio': { color: 'green', icon: <AudioOutlined />, text: '音频播放' },
    };

    const config = typeMap[type] || typeMap['speech'];
    return (
      <Tag color={config.color} icon={config.icon}>
        {config.text}
      </Tag>
    );
  };

  // 表格列定义
  const columns = [
    {
      title: '提醒名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: MetricAlert) => (
        <div>
          <Text strong>{text}</Text>
          <div>
            <Text type="secondary" style={{ fontSize: '12px' }}>
              {record.trigger_condition ?
                JSON.parse(record.trigger_condition).description :
                '任何增长'
              }
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: '提醒方式',
      dataIndex: 'alert_type',
      key: 'alert_type',
      render: (type: string) => getAlertTypeTag(type),
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean, record: MetricAlert) => (
        <Switch
          checked={enabled}
          onChange={(checked) => handleToggleStatus(record.id, checked)}
          checkedChildren="启用"
          unCheckedChildren="禁用"
        />
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: MetricAlert) => (
        <Space size="small">
          <Tooltip title="测试提醒">
            <Button
              type="primary"
              size="small"
              icon={<PlayCircleOutlined />}
              onClick={() => handleTestAlert(record.id)}
            />
          </Tooltip>
          <Tooltip title="编辑">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEditAlert(record)}
            />
          </Tooltip>
          <Tooltip title="删除">
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => {
                Modal.confirm({
                  title: '确定要删除这个提醒配置吗？',
                  content: '删除后将无法恢复。',
                  onOk: () => handleDeleteAlert(record.id),
                  okText: '确定',
                  cancelText: '取消',
                });
              }}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  useEffect(() => {
    if (metricId) {
      fetchMetric();
      fetchBuiltinAudios();
      fetchSpeechTemplates();
    }
  }, [metricId]);

  // 在metric加载完成后获取提醒配置
  useEffect(() => {
    if (metric && metricId) {
      fetchAlerts();
    }
  }, [metric, metricId]);

  return (
    <div className="metric-alerts-page">
      {/* 面包屑导航 */}
      <Breadcrumb style={{ marginBottom: '24px' }}>
        <Breadcrumb.Item>
          <HomeOutlined />
          <span onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer', marginLeft: '8px' }}>
            首页
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <AppstoreOutlined />
          <span onClick={() => navigate('/products')} style={{ cursor: 'pointer', marginLeft: '8px' }}>
            产品管理
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <span onClick={() => navigate(`/products/${productId}`)} style={{ cursor: 'pointer' }}>
            {metric?.product?.name || '产品详情'}
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <BarChartOutlined />
          <span onClick={() => navigate(`/products/${productId}/metrics`)} style={{ cursor: 'pointer', marginLeft: '8px' }}>
            指标管理
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <span onClick={() => navigate(`/products/${productId}/metrics/${metricId}`)} style={{ cursor: 'pointer' }}>
            {metric?.name || '指标详情'}
          </span>
        </Breadcrumb.Item>
        <Breadcrumb.Item>
          <BellOutlined />
          <span style={{ marginLeft: '8px' }}>提醒配置</span>
        </Breadcrumb.Item>
      </Breadcrumb>

      {/* 页面标题和操作 */}
      <div className="page-header">
        <div className="header-content">
          <Title level={2}>
            <BellOutlined /> 提醒配置
          </Title>
          <Text type="secondary">
            为 {metric?.name} 配置增长提醒，支持语音播报和音频播放
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate(`/products/${productId}/metrics/${metricId}/alerts/create`)}
          disabled={alerts.length > 0}
        >
          {alerts.length > 0 ? '已有提醒配置' : '创建提醒'}
        </Button>
      </div>

      {/* 统计卡片 */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="总提醒数"
              value={alerts.length}
              prefix={<BellOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="启用提醒"
              value={alerts.filter(a => a.enabled).length}
              prefix={<BellOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="禁用提醒"
              value={alerts.filter(a => !a.enabled).length}
              prefix={<BellOutlined />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
      </Row>

      {/* 提醒配置列表 */}
      <Card>
        <Table
          columns={columns}
          dataSource={alerts}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
          locale={{
            emptyText: '暂无提醒配置，点击上方按钮创建第一个提醒',
          }}
        />
      </Card>

      {/* 编辑提醒配置模态框 */}
      <AlertForm
        visible={editModalVisible}
        title="编辑提醒配置"
        initialValues={currentAlert ? {
          name: currentAlert.name,
          alert_type: currentAlert.alert_type,
          enabled: currentAlert.enabled,
          speech_text: currentAlert.speech_text,
          audio_file: currentAlert.audio_file,
          audio_type: currentAlert.audio_type,
        } : undefined}
        builtinAudios={builtinAudios}
        speechTemplates={speechTemplates}
        onSubmit={handleUpdateAlert}
        onCancel={() => {
          setEditModalVisible(false);
          setCurrentAlert(null);
          form.resetFields();
        }}
      />
    </div>
  );
};

export default MetricAlerts;
