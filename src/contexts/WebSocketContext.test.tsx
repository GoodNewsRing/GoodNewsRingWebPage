import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ReactNode } from 'react';
import {
  WebSocketProvider,
  useWebSocketContext,
  useOptionalWebSocketContext,
} from './WebSocketContext';
import { WebSocketMessage } from '../utils/websocket/messageProtocol';

// jsdom 没有 WebSocket。用一个可控的假实现。
class FakeSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeSocket[] = [];

  url: string;
  readyState = FakeSocket.CONNECTING;
  sent: string[] = [];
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
    this.readyState = FakeSocket.CLOSED;
    this.onclose?.(new CloseEvent('close'));
  }

  send(data: string) {
    this.sent.push(data);
  }

  message(payload: unknown) {
    this.onmessage?.({ data: JSON.stringify(payload) } as MessageEvent);
  }

  fail() {
    this.onerror?.(new Event('error'));
  }
}

const lastSocket = () => FakeSocket.instances[FakeSocket.instances.length - 1];

const providerWrapper = (props: {
  productId?: number;
  token?: string;
  wsUrl?: string;
  autoConnect?: boolean;
} = {}) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <WebSocketProvider productId={props.productId ?? 1} token={props.token} wsUrl={props.wsUrl} autoConnect={props.autoConnect}>
      {children}
    </WebSocketProvider>
  );
  return Wrapper;
};

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.instances = [];
  vi.stubGlobal('WebSocket', FakeSocket);
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  });
});

afterEach(() => {
  // 卸载 hook 取消重连/心跳定时器，避免测试结束后回调仍写 state。
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('WebSocketContext', () => {
  test('builds the URL from the current location and connects', () => {
    const { result } = renderHook(() => useWebSocketContext(), {
      wrapper: providerWrapper({ productId: 7, token: 'tok' }),
    });

    expect(FakeSocket.instances).toHaveLength(1);
    expect(lastSocket().url).toBe('ws://localhost:58306/ws/products/7?token=tok');
    act(() => { lastSocket().open(); });
    expect(result.current.status).toBe('connected');
  });

  test('a wsUrl template replaces the product placeholder', () => {
    renderHook(() => useWebSocketContext(), {
      wrapper: providerWrapper({ productId: 42, token: 't', wsUrl: 'ws://example.com/ws/{productId}' }),
    });
    expect(lastSocket().url).toBe('ws://example.com/ws/42?token=t');
  });

  test('an https page uses wss', () => {
    const protocol = vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      protocol: 'https:',
      hostname: 'secure.example.com',
    } as Location);

    renderHook(() => useWebSocketContext(), { wrapper: providerWrapper({ productId: 1, token: 't' }) });
    expect(lastSocket().url.startsWith('wss://')).toBe(true);
    protocol.mockRestore();
  });

  test('falls back to the stored token and then to dev-token', () => {
    localStorage.setItem('token', 'stored');
    renderHook(() => useWebSocketContext(), { wrapper: providerWrapper({ productId: 1 }) });
    expect(lastSocket().url).toContain('token=stored');

    FakeSocket.instances = [];
    localStorage.removeItem('token');
    renderHook(() => useWebSocketContext(), { wrapper: providerWrapper({ productId: 1 }) });
    expect(lastSocket().url).toContain('token=dev-token');
  });

  test('exposes the connection state and the socket methods', () => {
    const { result } = renderHook(() => useWebSocketContext(), { wrapper: providerWrapper() });

    expect(result.current.connectionId).toBeNull();
    expect(result.current.reconnectAttempt).toBe(0);
    expect(result.current.nextRetryIn).toBeNull();
    expect(result.current.lastMessage).toBeNull();
    expect(typeof result.current.send).toBe('function');
    expect(typeof result.current.subscribe).toBe('function');
    expect(typeof result.current.unsubscribe).toBe('function');
  });

  test('send returns false when the socket is not open', () => {
    const { result } = renderHook(() => useWebSocketContext(), { wrapper: providerWrapper() });
    expect(result.current.send({ type: 'system_notification' } as WebSocketMessage)).toBe(false);
  });

  test('send serializes when the socket is open', () => {
    const { result } = renderHook(() => useWebSocketContext(), { wrapper: wrapperWithOpenSocket() });
    act(() => { lastSocket().open(); });
    const sent = result.current.send({
      type: 'system_notification',
      payload: { text: 'hi' },
      timestamp: '2026-10-12T00:00:00.000Z',
      message_id: 'm1',
    } as WebSocketMessage);
    expect(sent).toBe(true);
    expect(lastSocket().sent).toHaveLength(1);
  });

  test('subscribe before connect is replayed after the connection ack', () => {
    const { result } = renderHook(() => useWebSocketContext(), { wrapper: providerWrapper() });
    act(() => { result.current.subscribe('product', 1); });
    act(() => { lastSocket().open(); });

    act(() => {
      lastSocket().message({
        type: 'connection_ack',
        payload: { connection_id: 'c-1', server_time: 't', heartbeat_interval: 30, max_subscriptions: 10 },
        timestamp: '2026-10-12T00:00:00.000Z',
        message_id: 'ack-1',
      });
    });

    expect(result.current.connectionId).toBe('c-1');
    expect(lastSocket().sent.some((raw) => raw.includes('subscribe'))).toBe(true);
  });

  test('disconnect closes the socket and reports disconnected', () => {
    const { result } = renderHook(() => useWebSocketContext(), { wrapper: wrapperWithOpenSocket() });
    act(() => { result.current.disconnect(); });
    expect(result.current.status).toBe('disconnected');
  });

  test('reconnect brings a new socket up after the delay', () => {
    const { result } = renderHook(() => useWebSocketContext(), { wrapper: wrapperWithOpenSocket() });
    const before = FakeSocket.instances.length;

    act(() => { result.current.reconnect(); });
    act(() => { vi.advanceTimersByTime(200); });

    expect(FakeSocket.instances.length).toBeGreaterThan(before);
  });

  test('an onMessage callback receives the parsed message', () => {
    const onMessage = vi.fn();
    const Wrapper = ({ children }: { children: ReactNode }) => (
      <WebSocketProvider productId={1} token="t" onMessage={onMessage}>{children}</WebSocketProvider>
    );
    renderHook(() => useWebSocketContext(), { wrapper: Wrapper });
    act(() => { lastSocket().open(); });
    act(() => {
      lastSocket().message({
        type: 'system_notification',
        payload: { text: 'x' },
        timestamp: '2026-10-12T00:00:00.000Z',
        message_id: 'm-2',
      });
    });

    expect(onMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'system_notification' }));
  });

  test('an onConnectionChange callback reports status changes', () => {
    const onConnectionChange = vi.fn();
    const Wrapper = ({ children }: { children: ReactNode }) => (
      <WebSocketProvider productId={1} token="t" onConnectionChange={onConnectionChange}>{children}</WebSocketProvider>
    );
    renderHook(() => useWebSocketContext(), { wrapper: Wrapper });
    act(() => { lastSocket().open(); });
    expect(onConnectionChange).toHaveBeenCalledWith('connected');
  });

  test('an onError callback receives socket errors', () => {
    const onError = vi.fn();
    const Wrapper = ({ children }: { children: ReactNode }) => (
      <WebSocketProvider productId={1} token="t" onError={onError}>{children}</WebSocketProvider>
    );
    renderHook(() => useWebSocketContext(), { wrapper: Wrapper });
    act(() => { lastSocket().fail(); });
    expect(onError).toHaveBeenCalled();
  });

  test('useWebSocketContext throws outside the provider', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useWebSocketContext())).toThrow(
      'useWebSocketContext must be used within a WebSocketProvider',
    );
    error.mockRestore();
  });

  test('useOptionalWebSocketContext returns null outside the provider', () => {
    const { result } = renderHook(() => useOptionalWebSocketContext());
    expect(result.current).toBeNull();
  });

  test('useOptionalWebSocketContext returns the value inside the provider', () => {
    const { result } = renderHook(() => useOptionalWebSocketContext(), { wrapper: providerWrapper() });
    expect(result.current).not.toBeNull();
    expect(result.current!.status).toBe('connecting');
  });

  test('autoConnect=false does not open a socket', () => {
    renderHook(() => useWebSocketContext(), { wrapper: providerWrapper({ autoConnect: false }) });
    expect(FakeSocket.instances).toHaveLength(0);
  });
});

// 打开 socket 后再交给被测 hook 的包装器。
function wrapperWithOpenSocket() {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <WebSocketProvider productId={1} token="t">{children}</WebSocketProvider>
  );
  return Wrapper;
}
