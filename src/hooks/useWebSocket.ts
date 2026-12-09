/**
 * WebSocket Hook
 * 提供 WebSocket 连接管理、消息处理、自动重连等功能
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  WebSocketMessage,
  SubscriptionType,
  parseMessage,
  serializeMessage,
  createPongMessage,
  createSubscribeMessage,
  createUnsubscribeMessage,
  createMessageAck,
  MessageDeduplicator,
  isConnectionAckMessage,
  isHeartbeatPingMessage,
  isErrorMessage,
  isTokenExpiredMessage,
  ConnectionAckPayload,
  ErrorCodes,
} from '../utils/websocket/messageProtocol';
import {
  ReconnectManager,
  ReconnectConfig,
  DEFAULT_RECONNECT_CONFIG,
} from '../utils/websocket/reconnectManager';

// 连接状态
export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

// Hook 配置
export interface UseWebSocketConfig {
  url: string;
  token: string;
  productId: number;
  onMessage?: (message: WebSocketMessage) => void;
  onConnectionChange?: (status: ConnectionStatus) => void;
  onError?: (error: Event | Error) => void;
  reconnectConfig?: Partial<ReconnectConfig>;
  heartbeatInterval?: number; // 客户端心跳间隔（毫秒），默认 25000
  autoConnect?: boolean; // 是否自动连接，默认 true
  enableMessageAck?: boolean; // 是否启用消息确认，默认 false
}

// Hook 返回值
export interface UseWebSocketReturn {
  status: ConnectionStatus;
  connectionId: string | null;
  reconnectAttempt: number;
  nextRetryIn: number | null;
  lastMessage: WebSocketMessage | null;
  send: (message: WebSocketMessage) => boolean;
  subscribe: (type: SubscriptionType, targetId: number) => void;
  unsubscribe: (subscriptionId: string) => void;
  disconnect: () => void;
  reconnect: () => void;
  /** 手动重连：用户意图明确，需要绕过「已主动断开」标记。 */
  connect: (options?: { force?: boolean }) => void;
}

// 订阅信息
interface SubscriptionInfo {
  type: SubscriptionType;
  targetId: number;
  subscriptionId?: string;
}

export function useWebSocket(config: UseWebSocketConfig): UseWebSocketReturn {
  const {
    url,
    token,
    productId,
    onConnectionChange,
    onError,
    reconnectConfig,
    heartbeatInterval = 25000,
    autoConnect = true,
    enableMessageAck = false,
  } = config;

  // 状态
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [nextRetryIn, setNextRetryIn] = useState<number | null>(null);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);

  // Refs
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectManagerRef = useRef<ReconnectManager>(
    new ReconnectManager({ ...DEFAULT_RECONNECT_CONFIG, ...reconnectConfig })
  );
  const deduplicatorRef = useRef<MessageDeduplicator>(new MessageDeduplicator());
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const subscriptionsRef = useRef<Map<string, SubscriptionInfo>>(new Map());
  const pendingSubscriptionsRef = useRef<SubscriptionInfo[]>([]);
  const configRef = useRef(config);

  // 更新 config ref
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  // 更新状态并通知
  const updateStatus = useCallback((newStatus: ConnectionStatus) => {
    setStatus(newStatus);
    onConnectionChange?.(newStatus);
  }, [onConnectionChange]);

  // 清理心跳定时器
  const clearHeartbeat = useCallback(() => {
    if (heartbeatTimerRef.current) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
  }, []);

  // 启动心跳
  const startHeartbeat = useCallback(() => {
    clearHeartbeat();
    heartbeatTimerRef.current = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        // 发送客户端心跳（作为 pong 响应的补充）
        const pong = createPongMessage('client-heartbeat');
        wsRef.current.send(serializeMessage(pong));
      }
    }, heartbeatInterval);
  }, [heartbeatInterval, clearHeartbeat]);

  // 清理重试计时器
  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearInterval(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  // 启动重试计时器（更新 nextRetryIn）
  const startRetryTimer = useCallback(() => {
    clearRetryTimer();
    retryTimerRef.current = setInterval(() => {
      const remaining = reconnectManagerRef.current.getNextRetryIn();
      setNextRetryIn(remaining);
      if (remaining === null || remaining <= 0) {
        clearRetryTimer();
      }
    }, 100);
  }, [clearRetryTimer]);

  // 处理消息
  const handleMessage = useCallback((event: MessageEvent) => {
    const message = parseMessage(event.data);
    if (!message) return;

    // 消息去重
    if (deduplicatorRef.current.isDuplicate(message.message_id)) {
      return;
    }

    // 处理心跳 ping
    if (isHeartbeatPingMessage(message)) {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        const pong = createPongMessage(message.message_id);
        wsRef.current.send(serializeMessage(pong));
      }
      return;
    }

    // 处理连接确认
    if (isConnectionAckMessage(message)) {
      const payload = message.payload as ConnectionAckPayload;
      setConnectionId(payload.connection_id);
      
      // 重新订阅之前的订阅
      pendingSubscriptionsRef.current.forEach(sub => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          const subMsg = createSubscribeMessage(sub.type, sub.targetId);
          wsRef.current.send(serializeMessage(subMsg));
        }
      });
      pendingSubscriptionsRef.current = [];
      return;
    }

    // 处理订阅确认
    if (message.type === 'subscription_ack') {
      const payload = message.payload as { subscription_id: string; subscription_type: string; target_id: number };
      subscriptionsRef.current.set(payload.subscription_id, {
        type: payload.subscription_type as SubscriptionType,
        targetId: payload.target_id,
        subscriptionId: payload.subscription_id,
      });
    }

    // 处理错误
    if (isErrorMessage(message)) {
      const payload = message.payload;
      console.error('WebSocket error:', payload.code, payload.message);
      
      // 特殊处理某些错误
      if (payload.code === ErrorCodes.TOKEN_EXPIRED || payload.code === ErrorCodes.INVALID_TOKEN) {
        // Token 问题，不自动重连
        reconnectManagerRef.current.markManualDisconnect();
      }
    }

    // 处理 Token 过期
    if (isTokenExpiredMessage(message)) {
      console.warn('Token expired, disconnecting...');
      reconnectManagerRef.current.markManualDisconnect();
      wsRef.current?.close();
      return;
    }

    // 发送消息确认（如果启用）
    if (enableMessageAck && message.type !== 'heartbeat_ping' && message.type !== 'connection_ack') {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        const ack = createMessageAck(message.message_id);
        wsRef.current.send(serializeMessage(ack));
      }
    }

    // 更新最后消息
    setLastMessage(message);

    // 调用用户回调
    configRef.current.onMessage?.(message);
  }, [enableMessageAck]);

  // 连接 WebSocket
  const connect = useCallback((options?: { force?: boolean }) => {
    // 如果已经连接或正在连接，不重复连接。
    // force 用于用户主动点「重连」：先关掉现有连接再重新开一条。
    if (!options?.force && (wsRef.current?.readyState === WebSocket.OPEN ||
        wsRef.current?.readyState === WebSocket.CONNECTING)) {
      return;
    }

    // 清理旧连接
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    updateStatus('connecting');
    reconnectManagerRef.current.clearManualDisconnect();

    // 构建 WebSocket URL
    const wsUrl = `${url}?token=${encodeURIComponent(token)}`;
    
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        updateStatus('connected');
        reconnectManagerRef.current.reset();
        setReconnectAttempt(0);
        setNextRetryIn(null);
        clearRetryTimer();
        startHeartbeat();
        deduplicatorRef.current.clear();
      };

      ws.onmessage = handleMessage;

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        onError?.(error);
      };

      ws.onclose = () => {
        clearHeartbeat();
        setConnectionId(null);
        
        // 保存当前订阅以便重连后恢复
        subscriptionsRef.current.forEach((sub) => {
          pendingSubscriptionsRef.current.push(sub);
        });
        subscriptionsRef.current.clear();

        // 如果不是手动断开，尝试重连
        if (!reconnectManagerRef.current.isManuallyDisconnected()) {
          updateStatus('reconnecting');
          const scheduled = reconnectManagerRef.current.scheduleReconnect();
          if (scheduled) {
            setReconnectAttempt(reconnectManagerRef.current.getAttempt() + 1);
            startRetryTimer();
          } else {
            updateStatus('disconnected');
          }
        } else {
          updateStatus('disconnected');
        }
      };
    } catch (error) {
      console.error('Failed to create WebSocket:', error);
      updateStatus('disconnected');
      onError?.(error as Error);
    }
  }, [url, token, updateStatus, handleMessage, onError, clearHeartbeat, startHeartbeat, clearRetryTimer, startRetryTimer]);

  // 设置重连回调
  useEffect(() => {
    reconnectManagerRef.current.setReconnectCallback(() => connect());
  }, [connect]);

  // 断开连接
  const disconnect = useCallback(() => {
    reconnectManagerRef.current.markManualDisconnect();
    clearHeartbeat();
    clearRetryTimer();
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setConnectionId(null);
    updateStatus('disconnected');
  }, [clearHeartbeat, clearRetryTimer, updateStatus]);

  // 手动重连
  const reconnect = useCallback(() => {
    disconnect();
    setTimeout(() => {
      reconnectManagerRef.current.clearManualDisconnect();
      connect();
    }, 100);
  }, [disconnect, connect]);

  // 发送消息
  const send = useCallback((message: WebSocketMessage): boolean => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      console.warn('WebSocket is not connected');
      return false;
    }
    try {
      wsRef.current.send(serializeMessage(message));
      return true;
    } catch (error) {
      console.error('Failed to send message:', error);
      return false;
    }
  }, []);

  // 订阅
  const subscribe = useCallback((type: SubscriptionType, targetId: number) => {
    const subInfo: SubscriptionInfo = { type, targetId };
    
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const message = createSubscribeMessage(type, targetId);
      wsRef.current.send(serializeMessage(message));
    } else {
      // 保存待订阅，连接后自动订阅
      pendingSubscriptionsRef.current.push(subInfo);
    }
  }, []);

  // 取消订阅
  const unsubscribe = useCallback((subscriptionId: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const message = createUnsubscribeMessage(subscriptionId);
      wsRef.current.send(serializeMessage(message));
    }
    subscriptionsRef.current.delete(subscriptionId);
  }, []);

  // 自动连接
  useEffect(() => {
    // 用户主动断开后，即使 token 刷新也不该自己连回去。
    if (autoConnect && url && token && productId && !reconnectManagerRef.current.isManuallyDisconnected()) {
      connect();
    }

    return () => {
      clearHeartbeat();
      clearRetryTimer();
      reconnectManagerRef.current.cancel();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [autoConnect, url, token, productId]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    status,
    connectionId,
    reconnectAttempt,
    nextRetryIn,
    lastMessage,
    send,
    subscribe,
    unsubscribe,
    disconnect,
    reconnect,
    connect,
  };
}

export default useWebSocket;
