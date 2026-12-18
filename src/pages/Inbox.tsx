import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Card, Empty, List, Space, Spin, Tag, Typography, message } from 'antd';
import { CheckOutlined, InboxOutlined, RobotOutlined } from '@ant-design/icons';
import { API_URL } from '../config/api';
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
  created_at: string;
};

// triggerSummary 从事件判定摘要里取「响没响」的结论。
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
      default: return null;
    }
  } catch {
    return null;
  }
};

const Inbox: React.FC = () => {
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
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
      message.error(l('加载收件箱失败', 'Failed to load inbox'));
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
      message.success(l('已全部标记为已读', 'All marked as read'));
    } catch {
      message.error(l('操作失败', 'Operation failed'));
    } finally {
      setMarking(false);
    }
  };

  return (
    <div className="inbox-page">
      <div className="inbox-header">
        <Space direction="vertical" size={4}>
          <Title level={2} style={{ margin: 0 }}>
            <InboxOutlined /> {l('收件箱', 'Inbox')}
          </Title>
          <Paragraph type="secondary" style={{ margin: 0 }}>
            {l(
              '所有产品的未读事件。一进来就知道今天发生了什么，不用逐个产品点。',
              'Unread events across all products — see what happened today without clicking each product.',
            )}
          </Paragraph>
        </Space>
        <Button
          icon={<CheckOutlined />}
          loading={marking}
          disabled={events.length === 0}
          onClick={markAllRead}
        >
          {l('全部已读', 'Mark all read')}
        </Button>
      </div>

      <Card>
        {loading ? (
          <Spin />
        ) : events.length === 0 ? (
          <Empty description={l('没有未读事件', 'No unread events')} />
        ) : (
          <List
            dataSource={events}
            renderItem={(event) => {
              const summary = triggerSummary(event.trigger_detail);
              return (
                <List.Item
                  actions={[
                    <Button
                      key="open"
                      type="link"
                      onClick={() => navigate(`/products/${event.product_id}/dashboard`)}
                    >
                      {l('打开大屏', 'Open dashboard')}
                    </Button>,
                    <Button
                      key="ask"
                      type="link"
                      icon={<RobotOutlined />}
                      onClick={() => navigate(`/products/${event.product_id}/ai?event_id=${event.id}`)}
                    >
                      {l('问 AI', 'Ask AI')}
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
                      <Space size={12} wrap>
                        <Text type="secondary">{new Date(event.created_at).toLocaleString()}</Text>
                        {event.trigger_name && (
                          <Text type="secondary">{l('命中', 'Fired')}: {event.trigger_name}</Text>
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
