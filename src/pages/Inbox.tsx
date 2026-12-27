import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Card, Empty, List, Space, Spin, Tag, Tooltip, Typography, message } from 'antd';
import { CheckOutlined, InboxOutlined, QuestionCircleOutlined, RobotOutlined } from '@ant-design/icons';
import { API_URL } from '../config/api';
import { renderAnomaly, renderExplanation, renderExplainItems } from '../utils/eventExplanation';
import type { EventAnomaly, EventExplanation, ExplainItem } from '../utils/eventExplanation';
import { formatMetricNumber } from '../utils/numberFormat';
import './Inbox.css';

const { Title, Text, Paragraph } = Typography;

type InboxEvent = {
  id: number;
  product_id: number;
  product_name: string;
  metric_id: number;
  event_type: string;
  title: string;
  old_value: number;
  new_value: number;
  change: number;
  trigger_name?: string;
  trigger_detail?: string;
  explanation?: EventExplanation;
  explanation_items?: ExplainItem[];
  anomaly?: EventAnomaly | null;
  created_at: string;
};

// triggerSummary 从事件判定摘要里取「响没响」的结论标签。
// 与事件列表同一口径：fired 才是真响了，cooldown/not_matched 是「有变化但没响」。
const triggerSummary = (raw?: string): { label: string; color: string } | null => {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as { status?: string; action_count?: number };
    switch (d.status) {
      case 'fired': return { label: `fired · ${d.action_count ?? 0}`, color: 'green' };
      case 'cooldown': return { label: 'cooldown', color: 'orange' };
      case 'not_matched': return { label: 'not_matched', color: 'default' };
      case 'config_error': return { label: 'config_error', color: 'red' };
      case 'fallback': return { label: 'fallback', color: 'blue' };
      default: return null;
    }
  } catch {
    return null;
  }
};

const Inbox: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<InboxEvent[]>([]);
  const [marking, setMarking] = useState(false);

  const load = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/inbox/events?limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('load failed');
      const data = await response.json();
      setEvents(data.events || []);
    } catch {
      message.error(t('inbox.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markAllRead = async () => {
    setMarking(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/inbox/read-all`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('mark failed');
      setEvents([]);
      message.success(t('inbox.allMarkedRead'));
    } catch {
      message.error(t('inbox.operationFailed'));
    } finally {
      setMarking(false);
    }
  };

  return (
    <div className="inbox-page">
      <div className="inbox-header">
        <Space direction="vertical" size={4}>
          <Title level={2} style={{ margin: 0 }}>
            <InboxOutlined /> {t('inbox.title')}
          </Title>
          <Paragraph type="secondary" style={{ margin: 0 }}>
            {t('inbox.subtitle')}
          </Paragraph>
        </Space>
        <Button
          icon={<CheckOutlined />}
          loading={marking}
          disabled={events.length === 0}
          onClick={markAllRead}
        >
          {t('inbox.markAllRead')}
        </Button>
      </div>

      <Card>
        {loading ? (
          <Spin />
        ) : events.length === 0 ? (
          <Empty description={t('inbox.empty')} />
        ) : (
          <List
            dataSource={events}
            renderItem={(event) => {
              const summary = triggerSummary(event.trigger_detail);
              // 人话解释：为什么响 / 为什么没响。后端按已有判定字段派生，这里直接显示，
              // 用户不必再点「问 AI」才知道结论；AI 保留为深挖。
              const explain = renderExplanation(event.explanation, t);
              const whyNot = renderExplainItems(event.explanation_items, t);
              // 「这次算大还是算小」：基线只能说明不寻常，原因留给 AI 深挖。
              const anomalyLine = renderAnomaly(event.anomaly, t, formatMetricNumber);
              return (
                <List.Item
                  actions={[
                    <Button
                      key="open"
                      type="link"
                      onClick={() => navigate(`/products/${event.product_id}/dashboard`)}
                    >
                      {t('inbox.openDashboard')}
                    </Button>,
                    <Button
                      key="ask"
                      type="link"
                      icon={<RobotOutlined />}
                      onClick={() => navigate(`/products/${event.product_id}/ai?event_id=${event.id}`)}
                    >
                      {t('inbox.askAi')}
                    </Button>,
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space wrap size={6}>
                        <Tag color="blue">{event.product_name}</Tag>
                        <Text strong>{event.title}</Text>
                        {summary && <Tag color={summary.color}>{summary.label}</Tag>}
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size={2} style={{ width: '100%' }}>
                        <Space size={12} wrap>
                          <Text type="secondary">{new Date(event.created_at).toLocaleString()}</Text>
                          {event.trigger_name && (
                            <Text type="secondary">{t('inbox.firedBy')}: {event.trigger_name}</Text>
                          )}
                        </Space>
                        {anomalyLine && (
                          <Text type="secondary" className="inbox-anomaly" style={{ fontSize: 12 }}>
                            {anomalyLine}
                          </Text>
                        )}
                        {explain && (
                          <Text
                            className="inbox-explanation"
                            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                          >
                            <Text type="secondary">{explain}</Text>
                            {whyNot.length > 0 && (
                              <Tooltip
                                title={
                                  <div>
                                    <div style={{ marginBottom: 4 }}>{t('eventList.whyNot')}</div>
                                    {whyNot.map((line) => (
                                      <div key={line}>· {line}</div>
                                    ))}
                                  </div>
                                }
                              >
                                <QuestionCircleOutlined style={{ cursor: 'help' }} />
                              </Tooltip>
                            )}
                          </Text>
                        )}
                      </Space>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </Card>
    </div>
  );
};

export default Inbox;
