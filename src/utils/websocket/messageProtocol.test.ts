/**
 * WebSocket 消息协议测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import {
  generateMessageId,
  createMessage,
  createPongMessage,
  createSubscribeMessage,
  createUnsubscribeMessage,
  createMessageAck,
  parseMessage,
  serializeMessage,
  MessageDeduplicator,
  isConnectionAckMessage,
  isMetricUpdateMessage,
  isScreenEventMessage,
  isSubscriptionAckMessage,
  isTokenExpiredMessage,
  isErrorMessage,
  isHeartbeatPingMessage,
  WebSocketMessage,
  MessageType,
  SubscriptionType,
} from './messageProtocol';

describe('messageProtocol', () => {
  describe('generateMessageId', () => {
    it('should generate unique IDs', () => {
      const ids = new Set<string>();
      for (let i = 0; i < 1000; i++) {
        ids.add(generateMessageId());
      }
      expect(ids.size).toBe(1000);
    });

    // Property: 消息 ID 唯一性
    it('Property: message IDs are unique', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100 }),
          (count) => {
            const ids = Array.from({ length: count }, () => generateMessageId());
            const uniqueIds = new Set(ids);
            return uniqueIds.size === count;
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('createMessage', () => {
    it('should create a valid message', () => {
      const message = createMessage('metric_update', { value: 42 });
      
      expect(message.type).toBe('metric_update');
      expect(message.payload).toEqual({ value: 42 });
      expect(message.message_id).toBeDefined();
      expect(message.timestamp).toBeDefined();
    });

    it('should include correlation_id when provided', () => {
      const message = createMessage('heartbeat_pong', {}, 'corr-123');
      
      expect(message.correlation_id).toBe('corr-123');
    });
  });

  describe('createPongMessage', () => {
    it('should create a pong message with correlation ID', () => {
      const pong = createPongMessage('ping-123');
      
      expect(pong.type).toBe('heartbeat_pong');
      expect(pong.correlation_id).toBe('ping-123');
      expect(pong.payload.client_time).toBeDefined();
    });
  });

  describe('createSubscribeMessage', () => {
    it('should create a subscribe message', () => {
      const msg = createSubscribeMessage('product', 123);
      
      expect(msg.type).toBe('subscribe');
      expect(msg.payload.subscription_type).toBe('product');
      expect(msg.payload.target_id).toBe(123);
    });

    // Property: 订阅消息包含正确的类型和目标
    it('Property: subscribe message contains correct type and target', () => {
      const subscriptionTypes: SubscriptionType[] = ['product', 'metric', 'screen_event'];
      
      fc.assert(
        fc.property(
          fc.constantFrom(...subscriptionTypes),
          fc.nat(),
          (subType, targetId) => {
            const msg = createSubscribeMessage(subType, targetId);
            return (
              msg.type === 'subscribe' &&
              msg.payload.subscription_type === subType &&
              msg.payload.target_id === targetId
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('createUnsubscribeMessage', () => {
    it('should create an unsubscribe message', () => {
      const msg = createUnsubscribeMessage('sub-123');

      expect(msg.type).toBe('unsubscribe');
      expect(msg.payload.subscription_id).toBe('sub-123');
    });
  });

  describe('createMessageAck', () => {
    it('确认消息回带被确认的消息 id', () => {
      const msg = createMessageAck('msg-42');

      expect(msg.type).toBe('message_ack');
      expect(msg.payload.acked_message_id).toBe('msg-42');
      expect(msg.message_id).toBeTruthy();
    });
  });

  describe('parseMessage / serializeMessage', () => {
    it('should round-trip a message', () => {
      const original = createMessage('metric_update', { value: 42, name: 'test' });
      const serialized = serializeMessage(original);
      const parsed = parseMessage(serialized);
      
      expect(parsed).not.toBeNull();
      expect(parsed?.type).toBe(original.type);
      expect(parsed?.message_id).toBe(original.message_id);
      expect(parsed?.payload).toEqual(original.payload);
    });

    it('should return null for invalid JSON', () => {
      const result = parseMessage('not valid json');
      expect(result).toBeNull();
    });

    it('should return null for message without type', () => {
      const result = parseMessage(JSON.stringify({ payload: {} }));
      expect(result).toBeNull();
    });

    // Property: 序列化/反序列化往返
    it('Property: serialize/parse round-trip preserves message', () => {
      const messageTypes: MessageType[] = [
        'metric_update',
        'screen_event',
        'error',
        'subscribe',
        'unsubscribe',
      ];

      fc.assert(
        fc.property(
          fc.constantFrom(...messageTypes),
          fc.dictionary(fc.string(), fc.jsonValue()),
          (msgType, payload) => {
            const original = createMessage(msgType, payload as Record<string, unknown>);
            const serialized = serializeMessage(original);
            const parsed = parseMessage(serialized);
            
            return (
              parsed !== null &&
              parsed.type === original.type &&
              parsed.message_id === original.message_id &&
              JSON.stringify(parsed.payload) === JSON.stringify(original.payload)
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('MessageDeduplicator', () => {
    let deduplicator: MessageDeduplicator;

    beforeEach(() => {
      deduplicator = new MessageDeduplicator(100);
    });

    it('should detect duplicate messages', () => {
      expect(deduplicator.isDuplicate('msg-1')).toBe(false);
      expect(deduplicator.isDuplicate('msg-1')).toBe(true);
      expect(deduplicator.isDuplicate('msg-2')).toBe(false);
    });

    it('should clear seen IDs', () => {
      deduplicator.isDuplicate('msg-1');
      deduplicator.clear();
      expect(deduplicator.isDuplicate('msg-1')).toBe(false);
    });

    it('should handle max size by cleaning up', () => {
      const dedup = new MessageDeduplicator(10);
      
      // 添加 15 个消息
      for (let i = 0; i < 15; i++) {
        dedup.isDuplicate(`msg-${i}`);
      }
      
      // 最新的消息应该仍然被记住
      expect(dedup.isDuplicate('msg-14')).toBe(true);
    });

    // Property: 新消息不是重复的
    it('Property: new messages are not duplicates', () => {
      fc.assert(
        fc.property(
          fc.array(fc.uuid(), { minLength: 1, maxLength: 50 }),
          (ids) => {
            const dedup = new MessageDeduplicator(1000);
            const uniqueIds = [...new Set(ids)];
            
            // 第一次检查每个唯一 ID 都不应该是重复的
            const firstChecks = uniqueIds.map(id => dedup.isDuplicate(id));
            return firstChecks.every(isDup => isDup === false);
          }
        ),
        { numRuns: 50 }
      );
    });

    // Property: 已见消息是重复的
    it('Property: seen messages are duplicates', () => {
      fc.assert(
        fc.property(
          fc.array(fc.uuid(), { minLength: 1, maxLength: 50 }),
          (ids) => {
            const dedup = new MessageDeduplicator(1000);
            const uniqueIds = [...new Set(ids)];
            
            // 先添加所有 ID
            uniqueIds.forEach(id => dedup.isDuplicate(id));
            
            // 第二次检查每个 ID 都应该是重复的
            const secondChecks = uniqueIds.map(id => dedup.isDuplicate(id));
            return secondChecks.every(isDup => isDup === true);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Type guards', () => {
    it('isConnectionAckMessage should identify connection_ack messages', () => {
      const ackMsg: WebSocketMessage = {
        type: 'connection_ack',
        payload: { connection_id: 'conn-1' },
        timestamp: new Date().toISOString(),
        message_id: 'msg-1',
      };
      const otherMsg: WebSocketMessage = {
        type: 'metric_update',
        payload: {},
        timestamp: new Date().toISOString(),
        message_id: 'msg-2',
      };

      expect(isConnectionAckMessage(ackMsg)).toBe(true);
      expect(isConnectionAckMessage(otherMsg)).toBe(false);
    });

    it('isMetricUpdateMessage should identify metric_update messages', () => {
      const metricMsg: WebSocketMessage = {
        type: 'metric_update',
        payload: { metric_id: 1 },
        timestamp: new Date().toISOString(),
        message_id: 'msg-1',
      };

      expect(isMetricUpdateMessage(metricMsg)).toBe(true);
    });

    it('isErrorMessage should identify error messages', () => {
      const errorMsg: WebSocketMessage = {
        type: 'error',
        payload: { code: 'E001', message: 'Error' },
        timestamp: new Date().toISOString(),
        message_id: 'msg-1',
      };

      expect(isErrorMessage(errorMsg)).toBe(true);
    });

    it.each([
      ['screen_event', isScreenEventMessage],
      ['subscription_ack', isSubscriptionAckMessage],
      ['token_expired', isTokenExpiredMessage],
    ] as const)('%s 守卫只认自己的类型', (type, guard) => {
      const match: WebSocketMessage = {
        type,
        payload: {},
        timestamp: new Date().toISOString(),
        message_id: 'msg-1',
      };
      const other: WebSocketMessage = { ...match, type: 'metric_update' };

      expect(guard(match)).toBe(true);
      expect(guard(other)).toBe(false);
    });

    it('isHeartbeatPingMessage should identify heartbeat_ping messages', () => {
      const pingMsg: WebSocketMessage = {
        type: 'heartbeat_ping',
        payload: { server_time: new Date().toISOString() },
        timestamp: new Date().toISOString(),
        message_id: 'msg-1',
      };

      expect(isHeartbeatPingMessage(pingMsg)).toBe(true);
    });
  });
});
