import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const getUnreadMessageCount = vi.fn();

vi.mock('../services/api', () => ({
  apiService: { getUnreadMessageCount: (...args: unknown[]) => getUnreadMessageCount(...args) },
}));

import { useUnreadMessages } from './useUnreadMessages';

describe('useUnreadMessages', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    getUnreadMessageCount.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('starts at zero and publishes the count the server returns', async () => {
    getUnreadMessageCount.mockResolvedValue({ count: 6 });
    const { result } = renderHook(() => useUnreadMessages());

    expect(result.current.unreadCount).toBe(0);
    await act(async () => { await Promise.resolve(); });

    expect(result.current.unreadCount).toBe(6);
    expect(result.current.loading).toBe(false);
  });

  test('treats a missing count as zero', async () => {
    getUnreadMessageCount.mockResolvedValue({});
    const { result } = renderHook(() => useUnreadMessages());
    await act(async () => { await Promise.resolve(); });
    expect(result.current.unreadCount).toBe(0);
  });

  test('a failed fetch logs, clears the count and stops loading', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    getUnreadMessageCount.mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useUnreadMessages());

    await act(async () => { await Promise.resolve(); });

    expect(result.current.unreadCount).toBe(0);
    expect(result.current.loading).toBe(false);
    expect(error).toHaveBeenCalledWith('Failed to fetch unread message count:', expect.any(Error));
    error.mockRestore();
  });

  test('polls every 30 seconds and stops when unmounted', async () => {
    getUnreadMessageCount.mockResolvedValue({ count: 1 });
    const { unmount } = renderHook(() => useUnreadMessages());
    await act(async () => { await Promise.resolve(); });

    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(getUnreadMessageCount).toHaveBeenCalledTimes(3);

    unmount();
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(getUnreadMessageCount).toHaveBeenCalledTimes(3);
  });

  test('refreshUnreadCount fetches immediately', async () => {
    getUnreadMessageCount.mockResolvedValue({ count: 2 });
    const { result } = renderHook(() => useUnreadMessages());
    await act(async () => { await Promise.resolve(); });

    getUnreadMessageCount.mockResolvedValue({ count: 9 });
    await act(async () => { await result.current.refreshUnreadCount(); });
    expect(result.current.unreadCount).toBe(9);
  });
});
