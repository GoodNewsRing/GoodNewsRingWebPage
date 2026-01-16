/**
 * WebSocket Context
 * 提供全局 WebSocket 连接状态和方法
 */

import React, { createContext, useContext, useMemo } from 'react';
import { useWebSocket, ConnectionStatus, UseWebSocketConfig } from '../hooks/useWebSocket';
import { WebSocketMessage, SubscriptionType } from '../utils/websocket/messageProtocol';

// Context 值类型
export interface WebSocketContextValue {
  status: ConnectionStatus;
  connectionId: string | null;
  reconnectAttempt: number;
  nextRetryIn: number | null;
  lastMessage: WebSocketMessage | null;
  subscribe: (type: SubscriptionType, targetId: number) => void;
  unsubscribe: (subscriptionId: string) => void;
  send: (message: WebSocketMessage) => boolean;
  disconnect: () => void;
  reconnect: () => void;
  connect: () => void;
}

// 创建 Context
const WebSocketContext = createContext<WebSocketContextValue | null>(null);

// Provider Props
export interface WebSocketProviderProps {
  children: React.ReactNode;
  productId: number;
  token?: string;
  wsUrl?: string;
  onMessage?: (message: WebSocketMessage) => void;
  onConnectionChange?: (status: ConnectionStatus) => void;
  onError?: (error: Event | Error) => void;
  autoConnect?: boolean;
}

// 获取 WebSocket URL
function getWebSocketUrl(productId: number, baseUrl?: string): string {
  if (baseUrl) {
    return baseUrl.replace('{productId}', String(productId));
  }
  
  // 从当前页面 URL 推断 WebSocket URL
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.hostname;
  const port = import.meta.env.VITE_API_PORT || '58306';
  
  return `${protocol}//${host}:${port}/api/products/${productId}/ws`;
}

// 获取 Token
function getToken(providedToken?: string): string {
  if (providedToken) {
    return providedToken;
  }
  
  // 从 localStorage 获取 token
  const storedToken = localStorage.getItem('token');
  if (storedToken) {
    return storedToken;
  }
  
  // 返回默认 token（开发环境）
  return 'dev-token';
}

// Provider 组件
export const WebSocketProvider: React.FC<WebSocketProviderProps> = ({
  children,
  productId,
  token: providedToken,
  wsUrl,
  onMessage,
  onConnectionChange,
  onError,
  autoConnect = true,
}) => {
  const url = useMemo(() => getWebSocketUrl(productId, wsUrl), [productId, wsUrl]);
  const token = useMemo(() => getToken(providedToken), [providedToken]);

  const config: UseWebSocketConfig = useMemo(() => ({
    url,
    token,
    productId,
    onMessage,
    onConnectionChange,
    onError,
    autoConnect,
    reconnectConfig: {
      initialDelay: 1000,
      maxDelay: 30000,
      multiplier: 2,
    },
  }), [url, token, productId, onMessage, onConnectionChange, onError, autoConnect]);

  const {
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
  } = useWebSocket(config);

  const contextValue: WebSocketContextValue = useMemo(() => ({
    status,
    connectionId,
    reconnectAttempt,
    nextRetryIn,
    lastMessage,
    subscribe,
    unsubscribe,
    send,
    disconnect,
    reconnect,
    connect,
  }), [
    status,
    connectionId,
    reconnectAttempt,
    nextRetryIn,
    lastMessage,
    subscribe,
    unsubscribe,
    send,
    disconnect,
    reconnect,
    connect,
  ]);

  return (
    <WebSocketContext.Provider value={contextValue}>
      {children}
    </WebSocketContext.Provider>
  );
};

// Hook 获取 Context
export function useWebSocketContext(): WebSocketContextValue {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocketContext must be used within a WebSocketProvider');
  }
  return context;
}

// 可选的 Hook（不抛出错误）
export function useOptionalWebSocketContext(): WebSocketContextValue | null {
  return useContext(WebSocketContext);
}

export default WebSocketContext;
