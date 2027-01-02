import React, { useState, useEffect } from 'react';
import { List, Typography, Tag, Button, Space, message, Spin, Empty } from 'antd';
import { ClockCircleOutlined, CheckOutlined, ReloadOutlined, PlayCircleOutlined, RobotOutlined } from '@ant-design/icons';

import { apiService } from '../services/api';
import { formatMetricNumber } from '../utils/numberFormat';
import { API_URL } from '../config/api';
import { refFromFormValue, runActions, speakWithBrowser } from '../utils/audioPlayback';
import type { ClientAction } from '../utils/audioPlayback';
import { playBuiltinSound } from '../utils/soundSynth';
import { useTranslation } from 'react-i18next';
import { renderAnomaly, renderExplanation, renderExplainItems } from '../utils/eventExplanation';
import type { EventAnomaly, EventExplanation, ExplainItem } from '../utils/eventExplanation';
import './EventList.css';

const { Title, Text } = Typography;

// parseSavedActions 把事件里保存的拍平动作列表（后端 ScreenEvent.ActionsJSON /
// 广播里的 audio_plans）解析成动作数组。为了兼容只有 audio_plans（计划数组）的
// 历史事件，这里两种形态都认：actions_json 是动作数组，audio_plans 是计划数组。
function parseSavedActions(raw?: string): ClientAction[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const first = parsed[0];
    if (first && typeof first === 'object' && Array.isArray((first as { actions?: unknown }).actions)) {
      // 计划数组：拍平每个 plan.actions
      return (parsed as Array<{ actions: ClientAction[] }>).flatMap((p) => p.actions ?? []);
    }
    return parsed as ClientAction[];
  } catch {
    return [];
  }
}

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
  audio_kind?: string;
  audio_id?: string;
  audio_plans?: string;
  actions_json?: string;
  trigger_name?: string;
  trigger_detail?: string;
  explanation?: EventExplanation;
  explanation_items?: ExplainItem[];
  anomaly?: EventAnomaly | null;
  created_at: string;
  updated_at: string;
}

interface EventListProps {
  productId: number;
  limit?: number;
  showTitle?: boolean;
  height?: number;
  websocket?: WebSocket | null; // 可选的WebSocket连接
  // 展示「为什么没响」入口。EventList 本身不依赖 Router（它也被单独渲染在
  // 各种面板与测试里），跳转由调用方决定：传这个回调即显示按钮。
  onExplainEvent?: (eventId: number) => void;
}

const EventList: React.FC<EventListProps> = ({
  productId,
  limit = 20,
  showTitle = true,
  height = 400,
  websocket = null,
  onExplainEvent
}) => {
  const canExplain = Boolean(onExplainEvent);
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

  // 获取事件类型的显示名称。
  // 后端 ScreenEvent 的 event_type 是增长/下降（metric_increase / metric_decrease），
  // 只有历史数据里才出现过 github_star 之类的指标类型；两种都要能显示。
  const getEventTypeDisplay = (eventType: string) => {
    const typeMap: { [key: string]: { name: string; color: string } } = {
      'metric_increase': { name: l('增长', 'Increase'), color: 'green' },
      'metric_decrease': { name: l('下降', 'Decrease'), color: 'red' },
      'metric_update': { name: l('更新', 'Update'), color: 'blue' },
      'github_star': { name: 'Star', color: 'gold' },
      'github_fork': { name: 'Fork', color: 'blue' },
      'github_watch': { name: 'Watch', color: 'green' },
      'github_issue': { name: 'Issue', color: 'orange' },
      'github_pr': { name: 'PR', color: 'purple' },
      'github_release': { name: l('发布', 'Release'), color: 'magenta' },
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
  // 线上后端把 screen_event 赋给外层消息的 payload；测试与旧数据可能是拍平形态，
  // 两种都兼容。
  const handleWebSocketMessage = (raw: any) => {
    const data = raw && raw.type === 'screen_event' && raw.payload && typeof raw.payload === 'object'
      ? { ...raw.payload, type: 'screen_event', product_id: raw.payload.product_id ?? raw.product_id }
      : raw;
    if (data?.type === 'screen_event' && data.product_id === productId) {
      // 创建新的事件对象
      const newEvent: ScreenEvent = {
        id: data.event_id,
        product_id: data.product_id,
        metric_id: data.metric_id || 0,
        event_type: data.event_type,
        title: data.title,
        message: data.message || data.content,
        old_value: data.old_value,
        new_value: data.new_value,
        change: data.change,
        is_read: false,
        audio_file: data.audio_file || '',
        audio_kind: data.audio_kind,
        audio_id: data.audio_id,
        audio_plans: data.audio_plans,
        actions_json: data.actions_json,
        trigger_name: data.trigger_name,
        trigger_detail: data.trigger_detail,
        explanation: data.explanation,
        explanation_items: data.explanation_items,
        anomaly: data.anomaly,
        created_at: data.timestamp || data.created_at,
        updated_at: data.timestamp || data.created_at,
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

  // 回放事件当时的声音：内置音效现场合成，自定义/历史音频走后端源。
  // 优先按当时保存的完整动作列表回放（与现场执行时完全一致），
  // 老事件没有动作列表时退回 audio_kind/audio_id/audio_file。
  const replayEventAudio = (event: ScreenEvent) => {
    const savedActions = parseSavedActions(event.audio_plans || event.actions_json);
    if (savedActions.length > 0) {
      void runActions(savedActions, {
        speak: (text, voice) => speakWithBrowser(text, voice),
        playBuiltin: (id) => playBuiltinSound(id),
        playSound: (url) => new Promise<void>((resolve, reject) => {
          const audio = new Audio(url);
          audio.onended = () => resolve();
          audio.onerror = () => reject(new Error('audio failed'));
          void audio.play();
        }),
      }).catch(() => message.error(l('音频播放失败', 'Failed to play audio')));
      return;
    }

    if (event.audio_kind === 'builtin' && event.audio_id) {
      playBuiltinSound(event.audio_id);
      return;
    }
    const ref = refFromFormValue(event.audio_file);
    if (!ref) return;
    if (ref.kind === 'builtin' && ref.id) {
      playBuiltinSound(ref.id);
      return;
    }
    // 历史 audio_file 是后端源上的相对路径，这里必须用 API_URL 原样拼（已含 /api），
    // 此前去掉 /api 再拼前缀，回放会 404。
    const url = event.audio_file.startsWith('http')
      ? event.audio_file
      : `${API_URL.replace(/\/+$/, '')}${event.audio_file.startsWith('/') ? '' : '/'}${event.audio_file}`;
    new Audio(url).play().catch(() => message.error(l('音频播放失败', 'Failed to play audio')));
  };

  // 触发判定摘要（后端 TriggerOutcome）。用来回答「这次为什么响 / 为什么没响」：
  // 例如配了提醒但被静默期抑制时，事件仍会建档，动作为空。
  const parseTriggerDetail = (raw?: string): { status?: string; fired?: string[]; suppressed?: string[]; not_matched?: string[]; action_count?: number } | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  };

  const triggerStatusLabel = (status?: string) => {
    switch (status) {
      case 'fired': return t('eventList.statusFired', 'Fired');
      case 'not_matched': return t('eventList.statusNotMatched', 'Condition not met');
      case 'cooldown': return t('eventList.statusCooldown', 'Suppressed by cooldown');
      case 'fallback': return t('eventList.statusFallback', 'Default fallback');
      case 'config_error': return t('eventList.statusConfigError', 'Config read failed');
      default: return '';
    }
  };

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
                    (parseSavedActions(event.audio_plans || event.actions_json).length > 0 ||
                      event.audio_file || event.audio_id) && (
                      <Button
                        type="link"
                        size="small"
                        icon={<PlayCircleOutlined />}
                        onClick={() => replayEventAudio(event)}
                      >
                        {t('eventList.replayAudio', 'Replay')}
                      </Button>
                    ),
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
                        {(() => {
                          const detail = parseTriggerDetail(event.trigger_detail);
                          if (!detail?.status) return null;
                          const badgeColor =
                            detail.status === 'fired' ? 'success'
                              : detail.status === 'cooldown' ? 'warning'
                                : detail.status === 'config_error' ? 'error'
                                  : 'default';
                          return (
                            <div className="event-trigger-detail">
                              <Space size="small" wrap>
                                <Tag color={badgeColor}>
                                  {t('eventList.triggerReason', 'Trigger decision')}: {triggerStatusLabel(detail.status)}
                                </Tag>
                                {event.trigger_name && (
                                  <Text type="secondary">
                                    {t('eventList.firedBy', 'Fired')}: {event.trigger_name}
                                  </Text>
                                )}
                                {detail.suppressed && detail.suppressed.length > 0 && (
                                  <Text type="secondary">
                                    {t('eventList.suppressedBy', 'Suppressed')}: {detail.suppressed.join(', ')}
                                  </Text>
                                )}
                                {canExplain && (
                                  <Button
                                    size="small"
                                    type="link"
                                    icon={<RobotOutlined />}
                                    onClick={() => onExplainEvent?.(event.id)}
                                  >
                                    {t('eventList.explainWithAI', 'Ask AI why')}
                                  </Button>
                                )}
                              </Space>
                              {(() => {
                                // 人话解释：把「fired / cooldown」这类判定位翻成一句结论，
                                // 用户不必点「问 AI」才知道为什么响 / 为什么没响。
                                const explain = renderExplanation(event.explanation, t);
                                if (!explain) return null;
                                const whyNot = renderExplainItems(event.explanation_items, t);
                                const anomalyLine = renderAnomaly(event.anomaly, t, formatMetricNumber);
                                return (
                                  <div style={{ marginTop: 4 }}>
                                    {anomalyLine && (
                                      <div>
                                        <Text type="secondary" style={{ fontSize: 12 }}>{anomalyLine}</Text>
                                      </div>
                                    )}
                                    <Text type="secondary">{explain}</Text>
                                    {whyNot.length > 0 && (
                                      <div style={{ marginTop: 2 }}>
                                        <Text type="secondary" style={{ fontSize: 12 }}>
                                          {t('eventList.whyNot')}
                                        </Text>
                                        {whyNot.map((line) => (
                                          <div key={line}>
                                            <Text type="secondary" style={{ fontSize: 12 }}>· {line}</Text>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          );
                        })()}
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
