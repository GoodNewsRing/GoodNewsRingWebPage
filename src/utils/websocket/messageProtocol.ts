/**
 * WebSocket 消息协议
 * 定义消息类型、结构和辅助函数
 */

// 消息类型
export type MessageType =
  | 'connection_ack'      // Server -> Client: 连接确认
  | 'heartbeat_ping'      // Server -> Client: 心跳请求
  | 'heartbeat_pong'      // Client -> Server: 心跳响应
  | 'subscribe'           // Client -> Server: 订阅请求
  | 'subscription_ack'    // Server -> Client: 订阅确认
  | 'unsubscribe'         // Client -> Server: 取消订阅
  | 'metric_update'       // Server -> Client: 指标更新
  | 'screen_event'        // Server -> Client: 大屏事件
  | 'system_notification' // Server -> Client: 系统通知
  | 'message_ack'         // Client -> Server: 消息确认
  | 'error'               // Server -> Client: 错误
  | 'token_expired'       // Server -> Client: Token过期
  // 后端还会以 message_ack 之外的类型主动下发，例如新版本协议里的 keepalive；
  // 非枚举类型按原样传递，不让前端丢消息。
  | (string & {});

// 订阅类型
export type SubscriptionType = 'product' | 'metric' | 'screen_event';

// WebSocket 消息结构
export interface WebSocketMessage<T = unknown> {
  type: MessageType;
  payload: T;
  timestamp: string;
  message_id: string;
  correlation_id?: string;
  compressed?: boolean;
}

// 连接确认消息载荷
export interface ConnectionAckPayload {
  connection_id: string;
  server_time: string;
  heartbeat_interval: number;
  max_subscriptions: number;
}

// 指标更新消息载荷
export interface MetricUpdatePayload {
  metric_id: number;
  metric_name: string;
  old_value: number;
  new_value: number;
  change: number;
  change_percent: number;
  product_id: number;
}

// 大屏事件消息载荷
//
// 后端实际在 screen_event 的 payload 里直接放拍平后的动作列表（audio_plans[].actions），
// audio_config 只保留给旧版前端。这里把两种形态都声明出来，避免调用方各自断言。
export interface ScreenEventAction {
  kind: 'sound' | 'speech' | 'visual' | 'browser_ping' | 'toast' | string;
  audio?: { kind?: string; id?: string; url?: string };
  text?: string;
  voice?: string;
  intensity?: string;
  title?: string;
  body?: string;
}

export interface ScreenEventPayload {
  event_id: number;
  event_type: string;
  title: string;
  content: string;
  message?: string;
  metric_id?: number;
  old_value?: number;
  new_value?: number;
  change?: number;
  audio_plans?: Array<{ id?: number; source?: string; actions?: ScreenEventAction[] }>;
  audio_config?: {
    type?: 'speech' | 'audio_file';
    kind?: 'sound' | 'speech';
    text?: string;
    voice?: string;
    voice_type?: string;
    file_url?: string;
    audio?: { kind?: string; id?: string; url?: string };
  };
  priority?: 'normal' | 'important' | 'critical' | string;
  created_at?: string;
  timestamp?: string;
}

// 订阅消息载荷
export interface SubscribePayload {
  subscription_type: SubscriptionType;
  target_id: number;
}

// 订阅确认消息载荷
export interface SubscriptionAckPayload {
  subscription_id: string;
  subscription_type: string;
  target_id: number;
}

// 错误消息载荷
export interface ErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

// 错误码
export const ErrorCodes = {
  INVALID_TOKEN: 'E001',
  TOKEN_EXPIRED: 'E002',
  CONNECTION_LIMIT: 'E003',
  PRODUCT_NOT_FOUND: 'E004',
  SUBSCRIPTION_FAILED: 'E005',
  PERMISSION_DENIED: 'E006',
  RATE_LIMIT_EXCEEDED: 'E007',
  INVALID_MESSAGE_FORMAT: 'E008',
  INTERNAL_ERROR: 'E009',
} as const;

// 生成唯一消息ID
export function generateMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// 创建消息
export function createMessage<T>(
  type: MessageType,
  payload: T,
  correlationId?: string
): WebSocketMessage<T> {
  return {
    type,
    payload,
    timestamp: new Date().toISOString(),
    message_id: generateMessageId(),
    ...(correlationId && { correlation_id: correlationId }),
  };
}

// 创建心跳响应消息
export function createPongMessage(correlationId: string): WebSocketMessage<{ client_time: string }> {
  return createMessage(
    'heartbeat_pong',
    { client_time: new Date().toISOString() },
    correlationId
  );
}

// 创建订阅消息
export function createSubscribeMessage(
  subscriptionType: SubscriptionType,
  targetId: number
): WebSocketMessage<SubscribePayload> {
  return createMessage('subscribe', {
    subscription_type: subscriptionType,
    target_id: targetId,
  });
}

// 创建取消订阅消息
export function createUnsubscribeMessage(
  subscriptionId: string
): WebSocketMessage<{ subscription_id: string }> {
  return createMessage('unsubscribe', { subscription_id: subscriptionId });
}

// 创建消息确认
export function createMessageAck(
  messageId: string
): WebSocketMessage<{ acked_message_id: string }> {
  return createMessage('message_ack', { acked_message_id: messageId });
}

// 解析消息
export function parseMessage(data: string): WebSocketMessage | null {
  try {
    const message = JSON.parse(data) as WebSocketMessage;
    if (!message.type || !message.message_id) {
      console.warn('Invalid message format:', message);
      return null;
    }
    return message;
  } catch (error) {
    console.error('Failed to parse WebSocket message:', error);
    return null;
  }
}

// 序列化消息
export function serializeMessage(message: WebSocketMessage): string {
  return JSON.stringify(message);
}

// 消息去重器
export class MessageDeduplicator {
  private seenIds: Set<string> = new Set();
  private maxSize: number;

  constructor(maxSize = 1000) {
    this.maxSize = maxSize;
  }

  // 检查消息是否重复，如果不重复则记录
  isDuplicate(messageId: string): boolean {
    if (this.seenIds.has(messageId)) {
      return true;
    }

    // 如果超过最大大小，清理一半
    if (this.seenIds.size >= this.maxSize) {
      const idsArray = Array.from(this.seenIds);
      this.seenIds = new Set(idsArray.slice(idsArray.length / 2));
    }

    this.seenIds.add(messageId);
    return false;
  }

  clear(): void {
    this.seenIds.clear();
  }
}

// 类型守卫函数
export function isConnectionAckMessage(
  message: WebSocketMessage
): message is WebSocketMessage<ConnectionAckPayload> {
  return message.type === 'connection_ack';
}

export function isMetricUpdateMessage(
  message: WebSocketMessage
): message is WebSocketMessage<MetricUpdatePayload> {
  return message.type === 'metric_update';
}

export function isScreenEventMessage(
  message: WebSocketMessage
): message is WebSocketMessage<ScreenEventPayload> {
  return message.type === 'screen_event';
}

export function isErrorMessage(
  message: WebSocketMessage
): message is WebSocketMessage<ErrorPayload> {
  return message.type === 'error';
}

export function isHeartbeatPingMessage(
  message: WebSocketMessage
): message is WebSocketMessage<{ server_time: string }> {
  return message.type === 'heartbeat_ping';
}

export function isSubscriptionAckMessage(
  message: WebSocketMessage
): message is WebSocketMessage<SubscriptionAckPayload> {
  return message.type === 'subscription_ack';
}

export function isTokenExpiredMessage(
  message: WebSocketMessage
): message is WebSocketMessage<{ expired_at: string; message: string }> {
  return message.type === 'token_expired';
}
