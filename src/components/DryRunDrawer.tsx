import React, { useState } from 'react';
import { Alert, Button, Drawer, Space, Table, Tag, Typography, message } from 'antd';
import { PlayCircleOutlined, RobotOutlined, SoundOutlined } from '@ant-design/icons';
import api from '../services/api';
import { useTranslation } from 'react-i18next';

const { Text, Paragraph } = Typography;

type ClientAction = {
  kind: string;
  audio?: { kind?: string; id?: string; url?: string };
  text?: string;
  intensity?: string;
  title?: string;
  body?: string;
};

type AlertResult = {
  alert_id: number;
  alert_name: string;
  alert_type: string;
  matched: boolean;
  reason?: string;
  actions?: ClientAction[];
  speech_text?: string;
};

type NotificationResult = {
  notification_id: number;
  name: string;
  type: string;
  matched: boolean;
  reason?: string;
  title?: string;
  content?: string;
};

type DryRunResult = {
  metric_id: number;
  metric_name: string;
  unit: string;
  old_value: number;
  new_value: number;
  change: number;
  event_type: string;
  event_title: string;
  alerts: AlertResult[];
  notifications: NotificationResult[];
  warnings?: string[];
};

interface Props {
  metricId?: number;
  // 试用期间默认不发外部通知，避免用户只是想看效果就把消息发到群里。
  open: boolean;
  onClose: () => void;
}

// 试响的定位：在真实增长到来之前，告诉用户「配的这套会不会响」。
// 它不写上报记录、不占静默期；默认只渲染外部通知的内容，不发真消息。
const DryRunDrawer: React.FC<Props> = ({ metricId, open, onClose }) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DryRunResult | null>(null);
  const [sendNotifications, setSendNotifications] = useState(false);

  const run = async () => {
    if (!metricId) {
      message.error(t('dryRun.noMetric', '请先在指标页打开试响'));
      return;
    }
    setLoading(true);
    try {
      const response = await api.post(`/metrics/${metricId}/dry-run`, {
        send_notifications: sendNotifications,
      });
      setResult(response.data.dry_run as DryRunResult);
    } catch (err) {
      const detail = typeof err === 'object' && err && 'response' in err
        ? String((err as { response?: { data?: { error?: string } } }).response?.data?.error || '')
        : '';
      message.error(detail || t('dryRun.failed', '试响失败'));
    } finally {
      setLoading(false);
    }
  };

  const reasonLabel = (reason?: string) => {
    switch (reason) {
      case 'disabled': return t('dryRun.reasonDisabled', '已停用');
      case 'not_matched': return t('dryRun.reasonNotMatched', '条件未命中');
      case 'condition': return t('dryRun.reasonCondition', '条件未命中');
      case 'cooldown': return t('dryRun.reasonCooldown', '静默期');
      case 'metric_scope': return t('dryRun.reasonScope', '绑定的是别的指标');
      case 'config_error': return t('dryRun.reasonConfig', '配置读取失败');
      default: return '';
    }
  };

  const matchedAlertCount = result ? result.alerts.filter((a) => a.matched).length : 0;
  const matchedNotifyCount = result ? result.notifications.filter((n) => n.matched).length : 0;

  return (
    <Drawer
      title={t('dryRun.title', '试响：现在增长一次会发生什么')}
      open={open}
      onClose={onClose}
      width={560}
      destroyOnClose
    >
      <Paragraph type="secondary">
        {t('dryRun.desc', '这次试响不会写入上报历史，也不会占用提醒的静默期。外部通知默认只显示内容、不真正发送。')}
      </Paragraph>

      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlayCircleOutlined />} loading={loading} onClick={run}>
          {t('dryRun.run', '模拟一次增长')}
        </Button>
        <Button
          icon={<RobotOutlined />}
          onClick={() => setSendNotifications((v) => !v)}
        >
          {sendNotifications
            ? t('dryRun.sendOn', '将真发通知（点此改为仅预览）')
            : t('dryRun.sendOff', '仅预览（点此改为真发通知）')}
        </Button>
      </Space>

      {result && (
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {result.warnings && result.warnings.length > 0 && (
            <Alert
              type="warning"
              showIcon
              message={<Space direction="vertical">{result.warnings.map((w) => <Text key={w}>{w}</Text>)}</Space>}
            />
          )}

          <Alert
            type={matchedAlertCount + matchedNotifyCount > 0 ? 'success' : 'info'}
            showIcon
            message={t('dryRun.summary', {
              defaultValue: '{{name}} 从 {{old}} 涨到 {{new}}：{{alerts}} 条提醒会响，{{notifications}} 个通知渠道会发',
              name: result.metric_name,
              old: result.old_value,
              new: result.new_value,
              alerts: matchedAlertCount,
              notifications: matchedNotifyCount,
            })}
            description={<Text code>{result.event_title}</Text>}
          />

          <Table
            size="small"
            rowKey="alert_id"
            pagination={false}
            dataSource={result.alerts}
            title={() => <Space><SoundOutlined />{t('dryRun.alerts', '指标提醒')}</Space>}
            columns={[
              { title: t('dryRun.name', '名称'), dataIndex: 'alert_name' },
              { title: t('dryRun.type', '类型'), dataIndex: 'alert_type', width: 90 },
              {
                title: t('dryRun.result', '结果'),
                dataIndex: 'matched',
                width: 120,
                render: (matched: boolean, row: AlertResult) => (
                  matched
                    ? <Tag color="green">{t('dryRun.willPlay', '会响')}</Tag>
                    : <Tag>{reasonLabel(row.reason)}</Tag>
                ),
              },
              {
                title: t('dryRun.detail', '动作'),
                render: (_: unknown, row: AlertResult) => (
                  <Space direction="vertical" size={0}>
                    {(row.actions || []).map((a, i) => (
                      <Text key={i} type="secondary" style={{ fontSize: 12 }}>
                        {a.kind === 'sound' && `音效 ${a.audio?.id || a.audio?.kind || ''}`}
                        {a.kind === 'speech' && `播报：${a.text || ''}`}
                        {a.kind === 'visual' && `视觉：${a.intensity || ''}`}
                        {a.kind === 'toast' && `提示：${a.title || a.body || ''}`}
                        {a.kind === 'browser_ping' && `浏览器通知：${a.title || ''}`}
                      </Text>
                    ))}
                  </Space>
                ),
              },
            ]}
          />

          <Table
            size="small"
            rowKey="notification_id"
            pagination={false}
            dataSource={result.notifications}
            title={() => <Space><RobotOutlined />{t('dryRun.notifications', '外部通知渠道')}</Space>}
            columns={[
              { title: t('dryRun.name', '名称'), dataIndex: 'name' },
              { title: t('dryRun.type', '渠道'), dataIndex: 'type', width: 110 },
              {
                title: t('dryRun.result', '结果'),
                dataIndex: 'matched',
                width: 120,
                render: (matched: boolean, row: NotificationResult) => (
                  matched
                    ? <Tag color={row.reason === 'sent' ? 'green' : 'blue'}>
                        {t('dryRun.willSend', '会发送')}
                      </Tag>
                    : <Tag>{reasonLabel(row.reason)}</Tag>
                ),
              },
            ]}
          />
        </Space>
      )}
    </Drawer>
  );
};

export default DryRunDrawer;
