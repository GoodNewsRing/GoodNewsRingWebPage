import React, { useState, useEffect, useRef } from 'react';
import { Card, List, Badge, Button, message, Typography, Space, Statistic, Row, Col } from 'antd';
import { useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import './ScreenDashboard.css';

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
  audio_file?: string;
  created_at: string;
}

interface EventStats {
  total_events: number;
  unread_events: number;
  by_type: Array<{ event_type: string; count: number }>;
  by_date: Array<{ date: string; count: number }>;
}

const ScreenDashboard: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const { user } = useAuth();
  const [events, setEvents] = useState<ScreenEvent[]>([]);
  const [stats, setStats] = useState<EventStats | null>(null);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const wsRef = useRef<WebSocket | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // 获取JWT token
  const getToken = () => {
    return localStorage.getItem('token') || '';
  };

  // 建立WebSocket连接
  const connectWebSocket = () => {
    if (!productId || !user) return;

    const token = getToken();
    const wsUrl = `ws://localhost:58306/ws/products/${productId}?token=${token}`;
    
    try {
      wsRef.current = new WebSocket(wsUrl);
      
      wsRef.current.onopen = () => {
        console.log('WebSocket连接已建立');
        setConnected(true);
        message.success('实时连接已建立');
      };
      
      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('收到WebSocket消息:', data);
          
          if (data.type === 'screen_event') {
            // 新的大屏事件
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
              audio_file: data.audio_file,
              created_at: data.timestamp,
            };
            
            // 添加到事件列表顶部
            setEvents(prev => [newEvent, ...prev]);
            
            // 播放音频提醒
            if (data.audio_file) {
              playAudio(data.audio_file);
            } else {
              // 默认提醒音
              playDefaultSound();
            }
            
            // 显示通知
            message.success(`🎉 ${data.title}`, 5);
            
            // 更新统计信息
            fetchStats();
          }
        } catch (error) {
          console.error('解析WebSocket消息失败:', error);
        }
      };
      
      wsRef.current.onclose = () => {
        console.log('WebSocket连接已关闭');
        setConnected(false);
        message.warning('实时连接已断开');
        
        // 5秒后尝试重连
        setTimeout(() => {
          if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
            connectWebSocket();
          }
        }, 5000);
      };
      
      wsRef.current.onerror = (error) => {
        console.error('WebSocket错误:', error);
        setConnected(false);
        message.error('实时连接出错');
      };
    } catch (error) {
      console.error('创建WebSocket连接失败:', error);
      message.error('无法建立实时连接');
    }
  };

  // 播放音频
  const playAudio = (audioFile: string) => {
    try {
      if (audioRef.current) {
        audioRef.current.src = audioFile;
        audioRef.current.play().catch(console.error);
      }
    } catch (error) {
      console.error('播放音频失败:', error);
    }
  };

  // 播放默认提醒音
  const playDefaultSound = () => {
    try {
      // 创建一个简单的提醒音
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.frequency.setValueAtTime(1000, audioContext.currentTime + 0.1);
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.3);
    } catch (error) {
      console.error('播放默认提醒音失败:', error);
    }
  };

  // 获取未读事件
  const fetchUnreadEvents = async () => {
    try {
      const token = getToken();
      const response = await fetch(`http://localhost:58306/api/products/${productId}/events/unread`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setEvents(data.events || []);
      } else {
        console.error('获取未读事件失败');
      }
    } catch (error) {
      console.error('获取未读事件出错:', error);
    }
  };

  // 获取统计信息
  const fetchStats = async () => {
    try {
      const token = getToken();
      const response = await fetch(`http://localhost:58306/api/products/${productId}/events/stats?days=7`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setStats(data.stats);
      } else {
        console.error('获取统计信息失败');
      }
    } catch (error) {
      console.error('获取统计信息出错:', error);
    }
  };

  // 标记所有事件为已读
  const markAllAsRead = async () => {
    try {
      const token = getToken();
      const response = await fetch(`http://localhost:58306/api/products/${productId}/events/read-all`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        setEvents(prev => prev.map(event => ({ ...event, is_read: true })));
        message.success('所有事件已标记为已读');
        fetchStats();
      } else {
        message.error('标记失败');
      }
    } catch (error) {
      console.error('标记事件失败:', error);
      message.error('标记失败');
    }
  };

  // 格式化时间
  const formatTime = (timeStr: string) => {
    const date = new Date(timeStr);
    return date.toLocaleString('zh-CN');
  };

  // 获取事件类型的显示名称
  const getEventTypeName = (type: string) => {
    const typeMap: { [key: string]: string } = {
      'github_star': 'GitHub Stars',
      'github_fork': 'GitHub Forks',
      'github_watch': 'GitHub Watchers',
      'github_issue': 'GitHub Issues',
      'github_pr': 'GitHub Pull Requests',
    };
    return typeMap[type] || type;
  };

  useEffect(() => {
    if (productId && user) {
      setLoading(true);
      Promise.all([
        fetchUnreadEvents(),
        fetchStats(),
      ]).finally(() => {
        setLoading(false);
      });
      
      connectWebSocket();
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [productId, user]);

  if (!productId) {
    return <div>产品ID无效</div>;
  }

  return (
    <div className="screen-dashboard">
      <audio ref={audioRef} preload="auto" />
      
      <div className="dashboard-header">
        <Title level={2}>产品大屏</Title>
        <Space>
          <Badge status={connected ? 'success' : 'error'} text={connected ? '实时连接' : '连接断开'} />
          <Button onClick={markAllAsRead} disabled={events.filter(e => !e.is_read).length === 0}>
            标记全部已读
          </Button>
        </Space>
      </div>

      {stats && (
        <Row gutter={16} className="stats-row">
          <Col span={6}>
            <Card>
              <Statistic title="总事件数" value={stats.total_events} />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic title="未读事件" value={stats.unread_events} valueStyle={{ color: '#cf1322' }} />
            </Card>
          </Col>
          <Col span={12}>
            <Card title="事件类型分布">
              <Space wrap>
                {stats.by_type.map(item => (
                  <Badge key={item.event_type} count={item.count} showZero>
                    <Text>{getEventTypeName(item.event_type)}</Text>
                  </Badge>
                ))}
              </Space>
            </Card>
          </Col>
        </Row>
      )}

      <Card title="实时事件" className="events-card" loading={loading}>
        <List
          dataSource={events}
          renderItem={(event) => (
            <List.Item className={`event-item ${!event.is_read ? 'unread' : ''}`}>
              <List.Item.Meta
                title={
                  <Space>
                    <Text strong>{event.title}</Text>
                    <Badge status={!event.is_read ? 'processing' : 'default'} />
                    <Text type="secondary">{getEventTypeName(event.event_type)}</Text>
                  </Space>
                }
                description={
                  <div>
                    <div>{event.message}</div>
                    <Text type="secondary" style={{ fontSize: '12px' }}>
                      {formatTime(event.created_at)}
                    </Text>
                  </div>
                }
              />
              <div className="event-change">
                <Text type="success" strong>+{event.change}</Text>
              </div>
            </List.Item>
          )}
          locale={{ emptyText: '暂无事件' }}
        />
      </Card>
    </div>
  );
};

export default ScreenDashboard;
