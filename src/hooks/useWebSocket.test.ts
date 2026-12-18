import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { useWebSocket } from './useWebSocket';

// jsdom 没有 WebSocket。用一个可控的假实现，记录每次连接用的 URL，
// 并暴露最近一个实例，测试里直接改 readyState、触发 onclose。
class FakeSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeSocket[] = [];

  url: string;
  readyState = FakeSocket.CONNECTING;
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

  send() {}
}

const config = (token: string, autoConnect = true) => ({
  url: 'ws://localhost/ws/products/1',
  token,
  productId: 1,
  autoConnect,
  heartbeatInterval: 60_000,
});

describe('useWebSocket token refresh', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test('reconnects with the refreshed token while a socket is open', () => {
    const { result, rerender } = renderHook(
      ({ token }) => useWebSocket(config(token)),
      { initialProps: { token: 'old-token' } },
    );

    expect(FakeSocket.instances).toHaveLength(1);
    expect(FakeSocket.instances[0].url).toBe('ws://localhost/ws/products/1?token=old-token');
    act(() => { FakeSocket.instances[0].open(); });
    expect(result.current.status).toBe('connected');

    rerender({ token: 'new-token' });

    // 旧连接被关掉，新连接带着刷新后的凭证。
    expect(FakeSocket.instances).toHaveLength(2);
    expect(FakeSocket.instances[1].url).toBe('ws://localhost/ws/products/1?token=new-token');
  });

  test('keeps using the latest token when the socket drops and reconnects', () => {
    const { rerender } = renderHook(
      ({ token }) => useWebSocket(config(token)),
      { initialProps: { token: 'old-token' } },
    );
    act(() => { FakeSocket.instances[0].open(); });

    rerender({ token: 'refreshed-token' });
    act(() => { FakeSocket.instances[1].open(); });

    // 断线触发自动重连，重连 URL 必须是刷新后的 token，而不是首次渲染闭包里的旧值。
    act(() => { FakeSocket.instances[1].close(); });
    act(() => { vi.advanceTimersByTime(1_000); });

    const last = FakeSocket.instances[FakeSocket.instances.length - 1];
    expect(last.url).toBe('ws://localhost/ws/products/1?token=refreshed-token');
  });

  test('does not reconnect when the user disconnected manually', () => {
    const { result, rerender } = renderHook(
      ({ token }) => useWebSocket(config(token)),
      { initialProps: { token: 'old-token' } },
    );
    act(() => { FakeSocket.instances[0].open(); });

    act(() => { result.current.disconnect(); });
    const opened = FakeSocket.instances.length;

    rerender({ token: 'new-token' });

    expect(FakeSocket.instances).toHaveLength(opened);
    expect(result.current.status).toBe('disconnected');
  });

  test('encodes the token so reserved characters survive the query string', () => {
    renderHook(() => useWebSocket(config('a b/c')));
    expect(FakeSocket.instances[0].url).toBe('ws://localhost/ws/products/1?token=a%20b%2Fc');
  });
});
