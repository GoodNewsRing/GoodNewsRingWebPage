import React, { useState, useEffect } from 'react';
import { List, Typography, Tag, Button, Space, message, Spin, Empty } from 'antd';
import { ClockCircleOutlined, CheckOutlined, ReloadOutlined } from '@ant-design/icons';
import { apiService } from '../services/api';
import { useTranslation } from 'react-i18next';
import './EventList.css';

const { Title, Text } = Typography;

interface ScreenEvent {
  id: number;
  product_id: number;
  metric_id: number;
  event_type: string;
  title: string;
  message: string;
  old_value: number;
  new_value: number;
  change: number;
  is_read: boolean;
  audio_file: string;
  created_at: string;
  updated_at: string;
}

interface EventListProps {
  productId: number;
  limit?: number;
  showTitle?: boolean;
  height?: number;
  websocket?: WebSocket | null; // 可选的WebSocket连接
}

const EventList: React.FC<EventListProps> = ({
  productId,
  limit = 20,
  showTitle = true,
  height = 400,
  websocket = null
}) => {
  const { i18n, t } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const [events, setEvents] = useState<ScreenEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // 获取事件列表
  const fetchEvents = async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      const response = await apiService.getProductRecentEvents(productId, limit);
      setEvents(response.events || []);
    } catch (error) {
      console.error('获取事件列表失败:', error);
      message.error(l('获取事件列表失败', 'Failed to fetch events'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // 标记事件为已读
  const markAsRead = async (eventId: number) => {
    try {
      await apiService.markEventAsRead(eventId);
      setEvents(prevEvents => 
        prevEvents.map(event => 
          event.id === eventId ? { ...event, is_read: true } : event
        )
      );
      message.success(l('已标记为已读', 'Marked as read'));
    } catch (error) {
      console.error('标记已读失败:', error);
      message.error(l('标记已读失败', 'Failed to mark as read'));
    }
  };

  // 标记所有事件为已读
  const markAllAsRead = async () => {
    try {
      await apiService.markAllEventsAsRead(productId);
      setEvents(prevEvents => 
        prevEvents.map(event => ({ ...event, is_read: true }))
      );
      message.success(l('已标记所有事件为已读', 'All events marked as read'));
    } catch (error) {
      console.error('标记所有已读失败:', error);
      message.error(l('标记所有已读失败', 'Failed to mark all as read'));
    }
  };

  // 获取事件类型的显示名称
  const getEventTypeDisplay = (eventType: string) => {
    const typeMap: { [key: string]: { name: string; color: string } } = {
      'github_star': { name: 'Star', color: 'gold' },
      'github_fork': { name: 'Fork', color: 'blue' },
      'github_watch': { name: 'Watch', color: 'green' },
      'github_issue': { name: 'Issue', color: 'orange' },
      'github_pr': { name: 'PR', color: 'purple' },
      'custom': { name: l('自定义', 'Custom'), color: 'default' },
      'http_api': { name: 'API', color: 'cyan' }
    };
    return typeMap[eventType] || { name: eventType, color: 'default' };
  };

  // 格式化时间
  const formatTime = (timeStr: string) => {
    const time = new Date(timeStr);
    const now = new Date();
    const diff = now.getTime() - time.getTime();
    
    if (diff < 60000) { // 1分钟内
      return l('刚刚', 'Just now');
    } else if (diff < 3600000) { // 1小时内
      return l(`${Math.floor(diff / 60000)}分钟前`, `${Math.floor(diff / 60000)} min ago`);
    } else if (diff < 86400000) { // 24小时内
      return l(`${Math.floor(diff / 3600000)}小时前`, `${Math.floor(diff / 3600000)} h ago`);
    } else {
      return time.toLocaleDateString() + ' ' + time.toLocaleTimeString();
    }
  };

  // 处理WebSocket事件消息
  const handleWebSocketMessage = (data: any) => {
    if (data.type === 'screen_event' && data.product_id === productId) {
      // 创建新的事件对象
      const newEvent: ScreenEvent = {
        id: data.event_id,
        product_id: data.product_id,
        metric_id: data.metric_id || 0,
        event_type: data.event_type,
        title: data.title,
        message: data.message,
        old_value: data.old_value,
        new_value: data.new_value,
        change: data.change,
        is_read: false,
        audio_file: data.audio_file || '',
        created_at: data.timestamp,
        updated_at: data.timestamp
      };

      // 将新事件添加到列表顶部
      setEvents(prevEvents => {
        const updatedEvents = [newEvent, ...prevEvents];
        // 如果有限制，保持在限制范围内
        return limit > 0 ? updatedEvents.slice(0, limit) : updatedEvents;
      });
    }
  };

  // 监听WebSocket消息
  useEffect(() => {
    if (websocket) {
      const handleMessage = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          handleWebSocketMessage(data);
        } catch (error) {
          console.error('解析WebSocket事件消息失败:', error);
        }
      };

      websocket.addEventListener('message', handleMessage);

      return () => {
        websocket.removeEventListener('message', handleMessage);
      };
    }
  }, [websocket, productId, limit]);

  useEffect(() => {
    fetchEvents();
  }, [productId, limit]);

  const unreadCount = events.filter(event => !event.is_read).length;

  if (loading) {
    return (
      <div className="event-list-container">
        {showTitle && (
          <div className="event-list-header">
            <Title level={4}>{l('最近事件', 'Recent Events')}</Title>
          </div>
        )}
        <div className="event-list-loading">
          <Spin size="large" />
          <Text>{l('加载事件中...', 'Loading events...')}</Text>
        </div>
      </div>
    );
  }

  return (
    <div className="event-list-container">
      {showTitle && (
        <div className="event-list-header">
          <div className="header-left">
            <Title level={4}>{t('eventList.recentEvents', 'Recent Events')}</Title>
            {unreadCount > 0 && (
              <Tag color="red" className="unread-badge">
                {l(`${unreadCount} 条未读`, `${unreadCount} unread`)}
              </Tag>
            )}
          </div>
          <div className="header-right">
            <Space>
              {unreadCount > 0 && (
                <Button 
                  size="small" 
                  icon={<CheckOutlined />}
                  onClick={markAllAsRead}
                >
                  {t('eventList.markAllRead', 'Mark all read')}
                </Button>
              )}
              <Button 
                size="small" 
                icon={<ReloadOutlined />}
                loading={refreshing}
                onClick={() => fetchEvents(false)}
              >
                {t('eventList.refresh', 'Refresh')}
              </Button>
            </Space>
          </div>
        </div>
      )}
      
      <div className="event-list-content" style={{ height: height }}>
        {events.length === 0 ? (
          <Empty 
            description={t('eventList.noEvents', 'No events')}
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        ) : (
          <List
            dataSource={events}
            renderItem={(event) => {
              const eventTypeInfo = getEventTypeDisplay(event.event_type);
              
              return (
                <List.Item 
                  className={`event-item ${!event.is_read ? 'unread' : ''}`}
                  actions={[
                    !event.is_read && (
                      <Button 
                        type="link" 
                        size="small"
                        onClick={() => markAsRead(event.id)}
                      >
                        {t('eventList.markRead', 'Mark read')}
                      </Button>
                    )
                  ].filter(Boolean)}
                >
                  <List.Item.Meta
                    avatar={
                      <div className="event-avatar">
                        <Tag color={eventTypeInfo.color}>
                          {eventTypeInfo.name}
                        </Tag>
                      </div>
                    }
                    title={
                      <div className="event-title">
                        <Text strong={!event.is_read}>
                          {event.title}
                        </Text>
                        {!event.is_read && <div className="unread-dot" />}
                      </div>
                    }
                    description={
                      <div className="event-description">
                        <Text type="secondary">{event.message}</Text>
                        <div className="event-meta">
                          <Space size="small">
                            <ClockCircleOutlined />
                            <Text type="secondary" className="event-time">
                              {formatTime(event.created_at)}
                            </Text>
                            {event.change !== 0 && (
                              <Text 
                                className={`change-value ${event.change > 0 ? 'positive' : 'negative'}`}
                              >
                                {event.change > 0 ? '+' : ''}{event.change}
                              </Text>
                            )}
                          </Space>
                        </div>
                      </div>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </div>
    </div>
  );
};

export default EventList;
