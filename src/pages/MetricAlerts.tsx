import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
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
  Row,
  Col,
  Statistic
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SoundOutlined,
  AudioOutlined,
  PlayCircleOutlined,
  BellOutlined
} from '@ant-design/icons';

import './MetricAlerts.css';

const { Title, Text } = Typography;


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
  voice_type?: string;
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





const MetricAlerts: React.FC = () => {
  const { t } = useTranslation();
  const { id: productId, metricId } = useParams<{ id: string; metricId: string }>();
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<MetricAlert[]>([]);
  const [metric, setMetric] = useState<Metric | null>(null);

  const [loading, setLoading] = useState(true);


  // 获取指标信息
  const fetchMetric = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricAlerts.loginRequired'));
        navigate('/login');
        return;
      }

      const response = await fetch(`${API_URL}/metrics/${metricId}`, {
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
      message.error(t('metricAlerts.fetchMetricFailed'));
    }
  };

  // 获取提醒配置列表
  const fetchAlerts = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }

      const response = await fetch(`${API_URL}/metrics/${metricId}/alerts`, {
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
      message.error(t('metricAlerts.fetchFailed'));
    } finally {
      setLoading(false);
    }
  };











  // 删除提醒配置
  const handleDeleteAlert = async (alertId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricAlerts.loginRequired'));
        return;
      }

      const response = await fetch(`${API_URL}/alerts/${alertId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('删除提醒配置失败');
      }

      message.success(t('metricAlerts.deleteSuccess'));
      fetchAlerts();
    } catch (error) {
      console.error('删除提醒配置失败:', error);
      message.error(t('metricAlerts.deleteFailed'));
    }
  };

  // 切换提醒配置状态
  const handleToggleStatus = async (alertId: number, enabled: boolean) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricAlerts.loginRequired'));
        return;
      }

      // 如果要启用这个提醒，先检查是否有其他启用的提醒
      if (enabled) {
        const enabledAlerts = alerts.filter(alert => alert.enabled && alert.id !== alertId);
        if (enabledAlerts.length > 0) {
          // 先禁用其他所有启用的提醒
          for (const alert of enabledAlerts) {
            await fetch(`${API_URL}/alerts/${alert.id}/status`, {
              method: 'PATCH',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ enabled: false }),
            });
          }
        }
      }

      const response = await fetch(`${API_URL}/alerts/${alertId}/status`, {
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
      message.error(t('metricAlerts.updateStatusFailed'));
    }
  };



  // 测试提醒配置
  const handleTestAlert = async (alertId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('metricAlerts.loginRequired'));
        return;
      }

      const response = await fetch(`${API_URL}/alerts/${alertId}/test`, {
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
          message.success(t('metricAlerts.testSuccess'));
        } else {
          message.warning(t('metricAlerts.browserTTSNotSupported'));
        }
      } else if (data.type === 'audio') {
        // 播放音频文件
        const audio = new Audio(data.audio_file);
        audio.play().then(() => {
          message.success(t('metricAlerts.testAudioSuccess'));
        }).catch(() => {
          message.error(t('metricAlerts.testAudioFailed'));
        });
      }
    } catch (error) {
      console.error('测试提醒失败:', error);
      message.error(t('metricAlerts.testFailed'));
    }
  };

  // 编辑提醒配置
  const handleEditAlert = (alert: MetricAlert) => {
    navigate(`/products/${productId}/metrics/${metricId}/alerts/${alert.id}/edit`);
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
          disabled={alerts.some(alert => alert.enabled)}
        >
          {alerts.some(alert => alert.enabled) ? '已有启用的提醒' : '创建提醒'}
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


    </div>
  );
};

export default MetricAlerts;
