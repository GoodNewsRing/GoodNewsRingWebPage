import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
import {
  runActions,
  speakWithBrowser,
  type ClientAction,
} from '../utils/audioPlayback';
import { playBuiltinSound } from '../utils/soundSynth';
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
        throw new Error(t('metricAlerts.fetchMetricFailed'));
      }

      const data = await response.json();
      setMetric(data.metric);
    } catch (error) {
      console.error('fetch metric failed:', error);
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
        throw new Error(t('metricAlerts.fetchFailed'));
      }

      const data = await response.json();
      const alertsList = data.alerts || [];
      setAlerts(alertsList);

      // 如果没有提醒配置，创建默认配置
      // if (alertsList.length === 0 && metric) {
      //   await createDefaultAlert();
      // }
    } catch (error) {
      console.error('fetch alerts failed:', error);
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
        throw new Error(t('metricAlerts.deleteFailed'));
      }

      message.success(t('metricAlerts.deleteSuccess'));
      fetchAlerts();
    } catch (error) {
      console.error('delete alert failed:', error);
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
        throw new Error(t('metricAlerts.updateStatusFailed'));
      }

      message.success(enabled ? t('metricAlerts.enabledSuccess') : t('metricAlerts.disabledSuccess'));
      fetchAlerts();
    } catch (error) {
      console.error('update status failed:', error);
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
        throw new Error(t('metricAlerts.testFailed'));
      }

      const data = await response.json();

      // 预览与真实触发共用一套动作模型：后端返回 actions，按动作类型执行。
      // 旧字段（type/text/audio_file）保留给还没升级的后端。
      const actions = (data.actions ?? []) as ClientAction[];
      if (actions.length > 0) {
        void runActions(actions, {
          speak: (text, voice) => speakWithBrowser(text, voice),
          playBuiltin: (id) => playBuiltinSound(id),
          playSound: (url) => new Promise<void>((resolve, reject) => {
            const audio = new Audio(url);
            audio.onended = () => resolve();
            audio.onerror = () => reject(new Error('audio failed'));
            void audio.play();
          }),
          visual: () => undefined,
          notify: () => undefined,
          toast: (title, body) => message.info(body || title),
        }).then(() => message.success(t('metricAlerts.testSuccess')));
        return;
      }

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
      console.error('test alert failed:', error);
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
      'speech': { color: 'blue', icon: <SoundOutlined />, text: t('metricAlerts.typeSpeech') },
      'audio': { color: 'green', icon: <AudioOutlined />, text: t('metricAlerts.typeAudio') },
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
      title: t('metricAlerts.columnName'),
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: MetricAlert) => (
        <div>
          <Text strong>{text}</Text>
          <div>
            <Text type="secondary" style={{ fontSize: '12px' }}>
              {record.trigger_condition ?
                JSON.parse(record.trigger_condition).description :
                t('metricAlerts.triggerAny')
              }
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: t('metricAlerts.columnMethod'),
      dataIndex: 'alert_type',
      key: 'alert_type',
      render: (type: string) => getAlertTypeTag(type),
    },
    {
      title: t('metricAlerts.columnStatus'),
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean, record: MetricAlert) => (
        <Switch
          checked={enabled}
          onChange={(checked) => handleToggleStatus(record.id, checked)}
          checkedChildren={t('metricAlerts.enabled')}
          unCheckedChildren={t('metricAlerts.disabled')}
        />
      ),
    },
    {
      title: t('metricAlerts.columnCreatedAt'),
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: t('metricAlerts.columnActions'),
      key: 'actions',
      render: (_: any, record: MetricAlert) => (
        <Space size="small">
          <Tooltip title={t('metricAlerts.actionTest')}>
            <Button
              type="primary"
              size="small"
              icon={<PlayCircleOutlined />}
              onClick={() => handleTestAlert(record.id)}
            />
          </Tooltip>
          <Tooltip title={t('metricAlerts.actionEdit')}>
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEditAlert(record)}
            />
          </Tooltip>
          <Tooltip title={t('metricAlerts.actionDelete')}>
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => {
                Modal.confirm({
                  title: t('metricAlerts.deleteConfirmTitle'),
                  content: t('metricAlerts.deleteConfirmContent'),
                  onOk: () => handleDeleteAlert(record.id),
                  okText: t('common.confirm'),
                  cancelText: t('common.cancel'),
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
            <BellOutlined /> {t('metricAlerts.pageTitle')}
          </Title>
          <Text type="secondary">
            {t('metricAlerts.pageSubtitle', { metricName: metric?.name || '-' })}
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate(`/products/${productId}/metrics/${metricId}/alerts/create`)}
          disabled={alerts.some(alert => alert.enabled)}
        >
          {alerts.some(alert => alert.enabled) ? t('metricAlerts.alreadyHasEnabled') : t('metricAlerts.createAlert')}
        </Button>
      </div>

      {/* 统计卡片 */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t('metricAlerts.statsTotal')}
              value={alerts.length}
              prefix={<BellOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t('metricAlerts.statsEnabled')}
              value={alerts.filter(a => a.enabled).length}
              prefix={<BellOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t('metricAlerts.statsDisabled')}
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
            showTotal: (total) => t('metricAlerts.totalRecords', { total }),
          }}
          locale={{
            emptyText: t('metricAlerts.emptyText'),
          }}
        />
      </Card>


    </div>
  );
};

export default MetricAlerts;
