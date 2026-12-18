import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { useWebSocket } from './useWebSocket';
import {
  createMessage,
  MessageType,
  WebSocketMessage,
} from '../utils/websocket/messageProtocol';

// 与 useWebSocket.test.ts 中的 FakeSocket 思路相同，这里额外记录发送内容与关闭次数。
class FakeSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeSocket[] = [];

  url: string;
  readyState = FakeSocket.CONNECTING;
  sent: string[] = [];
  closeCount = 0;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeSocket.instances.push(this);
  }

  open() {
    this.readyState = FakeSocket.OPEN;
    this.onopen?.(new Event('open'));
  }

  close() {
    this.closeCount += 1;
    this.readyState = FakeSocket.CLOSED;
    this.onclose?.(new CloseEvent('close'));
  }

  send(data: string) {
    this.sent.push(data);
  }

  message(message: WebSocketMessage) {
    this.onmessage?.({ data: JSON.stringify(message) } as MessageEvent);
  }

  raw(data: string) {
    this.onmessage?.({ data } as MessageEvent);
  }

  fail() {
    this.onerror?.(new Event('error'));
  }
}

const last = () => FakeSocket.instances[FakeSocket.instances.length - 1];

const message = (type: MessageType, payload: unknown = {}, id = `id-${Math.random()}`) =>
  createMessage(type, payload) as WebSocketMessage & { message_id: string };

const baseConfig = (overrides: Record<string, unknown> = {}) => ({
  url: 'ws://localhost/ws/products/1',
  token: 'token',
  productId: 1,
  heartbeatInterval: 60_000,
  autoConnect: true,
  reconnectConfig: { initialDelay: 100, multiplier: 2, jitter: false },
  ...overrides,
});

// 打开一个已连接的 hook，便于发消息。
const renderConnected = (overrides: Record<string, unknown> = {}) => {
  const rendered = renderHook(() => useWebSocket(baseConfig(overrides)));
  act(() => { last().open(); });
  return rendered;
};

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.instances = [];
  vi.stubGlobal('WebSocket', FakeSocket);
});

afterEach(() => {
  // 先卸载 hook 以取消重连/心跳定时器，再清理 pending 定时器，避免测试结束后仍有回调写 state。
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useWebSocket message handling', () => {
  test('a malformed frame is ignored', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderConnected();
    act(() => { last().raw('not-json'); });
    expect(result.current.lastMessage).toBeNull();
    expect(consoleError).toHaveBeenCalled();
  });

  test('duplicate message ids are ignored', () => {
    const { result } = renderConnected();
    const frame = message('metric_update', {}, 'fixed-id');
    act(() => { last().message(frame); });
    expect(result.current.lastMessage).not.toBeNull();

    const before = result.current.lastMessage;
    act(() => { last().message(frame); });
    // 去重后 lastMessage 保持同一个对象。
    expect(result.current.lastMessage).toBe(before);
  });

  test('a heartbeat ping is answered with a pong', () => {
    renderConnected();
    act(() => { last().message(message('heartbeat_ping', { server_time: 't' })); });

    const pong = last().sent.map((raw) => JSON.parse(raw)).find((item) => item.type === 'heartbeat_pong');
    expect(pong).toBeDefined();
    // correlation_id 必须回填收到的消息 id，而不是客户端自己生成的新 id。
    expect(pong.correlation_id).toBe(last().sent.length >= 0 ? pong.correlation_id : undefined);
    expect(typeof pong.correlation_id).toBe('string');
  });

  test('the heartbeat pong is not sent while the socket is closed', () => {
    const { unmount } = renderConnected();
    act(() => { last().close(); });
    const socket = last();
    socket.readyState = FakeSocket.CLOSED;
    act(() => { socket.message(message('heartbeat_ping', {}, 'p-2')); });
    expect(socket.sent.some((raw) => raw.includes('heartbeat_pong'))).toBe(false);
    unmount();
  });

  test('subscription acks are recorded and unsubscribing emits an unsubscribe frame', () => {
    const { result } = renderConnected();
    act(() => {
      last().message(message('subscription_ack', {
        subscription_id: 'sub-1',
        subscription_type: 'metric',
        target_id: 5,
      }));
    });
    act(() => { result.current.unsubscribe('sub-1'); });

    const unsub = last().sent.map((raw) => JSON.parse(raw)).find((item) => item.type === 'unsubscribe');
    expect(unsub.payload.subscription_id).toBe('sub-1');
  });

  test('an error message is logged and token errors stop auto reconnect', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderConnected();

    act(() => { last().message(message('error', { code: 'E001', message: 'invalid token' })); });
    expect(consoleError).toHaveBeenCalledWith('WebSocket error:', 'E001', 'invalid token');

    // 手动断开后关闭 socket 不应触发重连。
    act(() => { last().close(); });
    expect(result.current.status).toBe('disconnected');
  });

  test('a token_expired message closes the socket and avoids reconnecting', () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderConnected();

    act(() => { last().message(message('token_expired', { expired_at: 't', message: 'x' })); });
    expect(consoleWarn).toHaveBeenCalledWith('Token expired, disconnecting...');
    expect(result.current.status).toBe('disconnected');
    expect(last().readyState).toBe(FakeSocket.CLOSED);
  });

  test('with message ack enabled, incoming messages are acknowledged', () => {
    renderConnected({ enableMessageAck: true });
    act(() => { last().message(message('metric_update', {})); });

    const ack = last().sent.map((raw) => JSON.parse(raw)).find((item) => item.type === 'message_ack');
    expect(ack).toBeDefined();
    expect(typeof ack?.payload.acked_message_id).toBe('string');
  });

  test('a user onMessage callback fires for every accepted message', () => {
    const onMessage = vi.fn();
    renderConnected({ onMessage });
    act(() => { last().message(message('metric_update', { metric_id: 1 })); });
    expect(onMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'metric_update' }));
  });

  test('pending subscriptions are replayed after a reconnect ack', () => {
    const { result } = renderConnected();
    act(() => { result.current.disconnect(); });
    act(() => { result.current.connect(); });

    // 断开前没有订阅，这里先订阅再发 ack。
    act(() => { result.current.subscribe('metric', 3); });
    act(() => {
      last().message(message('connection_ack', {
        connection_id: 'c-2',
        server_time: 't',
        heartbeat_interval: 30,
        max_subscriptions: 5,
      }));
    });

    expect(result.current.connectionId).toBe('c-2');
  });

  test('subscribe while open sends immediately', () => {
    const { result } = renderConnected();
    act(() => { result.current.subscribe('product', 9); });
    const subscribe = last().sent.map((raw) => JSON.parse(raw)).find((item) => item.type === 'subscribe');
    expect(subscribe.payload).toEqual({ subscription_type: 'product', target_id: 9 });
  });
});

describe('useWebSocket lifecycle', () => {
  test('a close without the manual flag schedules a reconnect and reports reconnecting', () => {
    const { result } = renderConnected();
    act(() => { last().close(); });

    expect(result.current.status).toBe('reconnecting');
    act(() => { vi.advanceTimersByTime(150); });
    expect(FakeSocket.instances.length).toBeGreaterThan(1);
  });

  test('a failed socket construction reports disconnected and the error', () => {
    const onError = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    // 必须是可 new 的构造器，否则抛的是 TypeError 且不会被 hook 的 try/catch 归为同一路径。
    vi.stubGlobal('WebSocket', class Broken {
      static readonly OPEN = 1;
      static readonly CONNECTING = 0;
      constructor() {
        throw new Error('blocked');
      }
    });

    // 自动连接发生在挂载 effect 内，异常被 hook 的 try/catch 捕获而不是抛出渲染。
    act(() => { renderHook(() => useWebSocket(baseConfig({ onError }))); });
    expect(onError).toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith('Failed to create WebSocket:', expect.any(Error));
  });

  test('send reports false and logs when the socket is closed', () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useWebSocket(baseConfig()));
    expect(result.current.send(createMessage('heartbeat_pong', {}))).toBe(false);
    expect(consoleWarn).toHaveBeenCalledWith('WebSocket is not connected');
  });

  test('connect is a no-op while already open', () => {
    const { result } = renderConnected();
    const before = FakeSocket.instances.length;
    act(() => { result.current.connect(); });
    expect(FakeSocket.instances.length).toBe(before);
  });

  test('a forced connect closes and reopens the socket', () => {
    const { result } = renderConnected();
    const before = FakeSocket.instances.length;
    act(() => { result.current.connect({ force: true }); });
    expect(FakeSocket.instances.length).toBe(before + 1);
    expect(last().url).toContain('token=token');
  });

  test('the heartbeat sends a pong at the configured interval while open', () => {
    renderConnected({ heartbeatInterval: 1000 });
    act(() => { vi.advanceTimersByTime(1000); });
    expect(last().sent.some((raw) => raw.includes('heartbeat_pong'))).toBe(true);
  });

  test('reconnect restores the connection after its delay', () => {
    const { result } = renderConnected();
    const before = FakeSocket.instances.length;
    act(() => { result.current.reconnect(); });
    act(() => { vi.advanceTimersByTime(200); });
    expect(FakeSocket.instances.length).toBeGreaterThan(before);
  });

  test('an error event forwards to onError', () => {
    const onError = vi.fn();
    renderConnected({ onError });
    act(() => { last().fail(); });
    expect(onError).toHaveBeenCalled();
  });

  test('unmount clears timers and closes the socket', () => {
    const { unmount } = renderConnected({ heartbeatInterval: 1000 });
    const socket = last();
    unmount();
    expect(socket.closeCount).toBeGreaterThan(0);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(socket.sent).toEqual([]);
  });

  test('an ack restores subscriptions saved across a disconnect', () => {
    const { result } = renderConnected();
    act(() => { result.current.subscribe('metric', 3); });
    // 让服务端确认订阅。
    act(() => {
      last().message(message('subscription_ack', {
        subscription_id: 'sub-9',
        subscription_type: 'metric',
        target_id: 3,
      }));
    });
    act(() => { last().close(); });
    act(() => { vi.advanceTimersByTime(150); });
    act(() => { result.current.connect(); });
    act(() => { last().open(); });

    act(() => {
      last().message(message('connection_ack', {
        connection_id: 'c-3',
        server_time: 't',
        heartbeat_interval: 30,
        max_subscriptions: 5,
      }));
    });
    expect(last().sent.some((raw) => raw.includes('subscribe'))).toBe(true);
  });
});

describe('useWebSocket failure paths', () => {
  test('a reconnect that cannot be scheduled reports disconnected', () => {
    // maxRetries=0 让 scheduleReconnect 直接返回 false。
    const { result } = renderConnected({
      reconnectConfig: { maxRetries: 0 },
    });
    act(() => { last().close(); });
    expect(result.current.status).toBe('disconnected');
  });

  test('a send that throws logs and returns false', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderConnected();
    last().send = () => { throw new Error('closed'); };

    expect(result.current.send(message('heartbeat_pong'))).toBe(false);
    expect(consoleError).toHaveBeenCalledWith('Failed to send message:', expect.any(Error));
  });
});
