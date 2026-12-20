import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ReactNode } from 'react';

const authState = vi.hoisted(() => ({ user: null as null | { id: number; username: string; email: string } }));

const service = vi.hoisted(() => ({
  getPinnedProducts: vi.fn(),
  pinProduct: vi.fn(),
  unpinProduct: vi.fn(),
  checkPinStatus: vi.fn(),
  updatePinnedProductsOrder: vi.fn(),
  updatePinnedProductDisplay: vi.fn(),
}));

vi.mock('./AuthContext', async () => {
  const actual = await vi.importActual<typeof import('./AuthContext')>('./AuthContext');
  return {
    ...actual,
    useAuth: () => ({ user: authState.user, loading: false, login: vi.fn(), logout: vi.fn(), refreshToken: vi.fn() }),
  };
});

vi.mock('../services/pinnedProductService', async () => {
  const actual = await vi.importActual<typeof import('../services/pinnedProductService')>('../services/pinnedProductService');
  return {
    ...actual,
    pinnedProductService: service,
  };
});

import { PinnedProductProvider, usePinnedProducts } from './PinnedProductContext';

const wrapper = ({ children }: { children: ReactNode }) => (
  <PinnedProductProvider>{children}</PinnedProductProvider>
);

const pinned = (id: number) => ({
  id,
  user_id: 1,
  product_id: id,
  order: id,
  created_at: '2026-10-01T00:00:00.000Z',
  updated_at: '2026-10-01T00:00:00.000Z',
  product: { id, name: `p${id}`, description: '', created_at: '2026-10-01T00:00:00.000Z', owner_id: 1 },
});

beforeEach(() => {
  vi.useFakeTimers();
  authState.user = null;
  vi.stubGlobal('localStorage', {
    getItem: () => 'token',
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
  });
  service.getPinnedProducts.mockReset();
  service.pinProduct.mockReset();
  service.unpinProduct.mockReset();
  service.checkPinStatus.mockReset();
  service.updatePinnedProductsOrder.mockReset();
  service.updatePinnedProductDisplay.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('PinnedProductProvider', () => {
  test('exposes an empty list and false loading by default', () => {
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });
    expect(result.current.pinnedProducts).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  test('usePinnedProducts throws outside the provider', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => usePinnedProducts())).toThrow(
      'usePinnedProducts must be used within a PinnedProductProvider',
    );
    error.mockRestore();
  });

  test('without a user nothing is fetched', async () => {
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });
    await act(async () => { vi.advanceTimersByTime(500); });
    expect(service.getPinnedProducts).not.toHaveBeenCalled();
    expect(result.current.pinnedProducts).toEqual([]);
  });

  test('a user id triggers a debounced refresh that loads the pinned list', async () => {
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.getPinnedProducts.mockResolvedValue([pinned(1)]);
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    // 300ms 防抖期间不发请求。
    await act(async () => { vi.advanceTimersByTime(200); });
    expect(service.getPinnedProducts).not.toHaveBeenCalled();

    await act(async () => { vi.advanceTimersByTime(200); });
    expect(service.getPinnedProducts).toHaveBeenCalledTimes(1);
    expect(result.current.pinnedProducts).toEqual([pinned(1)]);
    expect(result.current.loading).toBe(false);
  });

  test('the refresh is debounced: rapid user changes collapse into one call', async () => {
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.getPinnedProducts.mockResolvedValue([]);
    const { rerender } = renderHook(() => usePinnedProducts(), { wrapper });

    await act(async () => { vi.advanceTimersByTime(100); });
    authState.user = { id: 2, username: 'u', email: 'e' };
    rerender();
    await act(async () => { vi.advanceTimersByTime(100); });
    authState.user = { id: 3, username: 'u', email: 'e' };
    rerender();
    await act(async () => { vi.advanceTimersByTime(400); });

    expect(service.getPinnedProducts).toHaveBeenCalledTimes(1);
  });

  test('a failed refresh logs the error and empties the list', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.getPinnedProducts.mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    await act(async () => { vi.advanceTimersByTime(400); });
    expect(consoleError).toHaveBeenCalledWith('Failed to fetch pinned products:', expect.any(Error));
    expect(result.current.pinnedProducts).toEqual([]);
    expect(result.current.loading).toBe(false);
    consoleError.mockRestore();
  });

  test('refreshPinnedProducts without a user clears the list immediately', async () => {
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });
    await act(async () => { await result.current.refreshPinnedProducts(); });
    expect(service.getPinnedProducts).not.toHaveBeenCalled();
    expect(result.current.pinnedProducts).toEqual([]);
  });

  test('pinProduct pins then refreshes the list', async () => {
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.pinProduct.mockResolvedValue(undefined);
    service.getPinnedProducts.mockResolvedValue([pinned(1)]);
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    await act(async () => { vi.advanceTimersByTime(400); });
    await act(async () => { await result.current.pinProduct(1); });

    expect(service.pinProduct).toHaveBeenCalledWith(1);
    expect(service.getPinnedProducts).toHaveBeenCalledTimes(2);
    expect(result.current.pinnedProducts).toEqual([pinned(1)]);
  });

  test('pinProduct surfaces the failure to the caller', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.pinProduct.mockRejectedValue(new Error('nope'));
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    await expect(result.current.pinProduct(1)).rejects.toThrow('nope');
    expect(consoleError).toHaveBeenCalledWith('Failed to pin product:', expect.any(Error));
    consoleError.mockRestore();
  });

  test('unpinProduct unpins then refreshes the list', async () => {
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.unpinProduct.mockResolvedValue(undefined);
    service.getPinnedProducts.mockResolvedValue([]);
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    await act(async () => { vi.advanceTimersByTime(400); });
    await act(async () => { await result.current.unpinProduct(1); });

    expect(service.unpinProduct).toHaveBeenCalledWith(1);
    expect(result.current.pinnedProducts).toEqual([]);
  });

  test('unpinProduct surfaces the failure', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.unpinProduct.mockRejectedValue(new Error('nope'));
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    await expect(result.current.unpinProduct(1)).rejects.toThrow('nope');
    expect(consoleError).toHaveBeenCalledWith('Failed to unpin product:', expect.any(Error));
    consoleError.mockRestore();
  });

  test('checkPinStatus forwards the boolean and falls back to false', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    service.checkPinStatus.mockResolvedValue(true);
    await expect(result.current.checkPinStatus(1)).resolves.toBe(true);

    service.checkPinStatus.mockRejectedValue(new Error('down'));
    await expect(result.current.checkPinStatus(1)).resolves.toBe(false);
    expect(consoleError).toHaveBeenCalledWith('Failed to check pin status:', expect.any(Error));
    consoleError.mockRestore();
  });

  test('updatePinnedProductsOrder persists the order then refreshes', async () => {
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.updatePinnedProductsOrder.mockResolvedValue(undefined);
    service.getPinnedProducts.mockResolvedValue([pinned(2), pinned(1)]);
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    await act(async () => { vi.advanceTimersByTime(400); });
    await act(async () => {
      await result.current.updatePinnedProductsOrder([{ product_id: 2, order: 1 }, { product_id: 1, order: 2 }]);
    });

    expect(service.updatePinnedProductsOrder).toHaveBeenCalledWith([
      { product_id: 2, order: 1 },
      { product_id: 1, order: 2 },
    ]);
    expect(result.current.pinnedProducts.map((item) => item.product_id)).toEqual([2, 1]);
  });

  test('updatePinnedProductsOrder surfaces the failure', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.updatePinnedProductsOrder.mockRejectedValue(new Error('nope'));
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    await expect(result.current.updatePinnedProductsOrder([])).rejects.toThrow('nope');
    expect(consoleError).toHaveBeenCalledWith('Failed to update pinned products order:', expect.any(Error));
    consoleError.mockRestore();
  });

  test('updatePinnedProductDisplay persists then refreshes the list', async () => {
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.updatePinnedProductDisplay.mockResolvedValue(undefined);
    service.getPinnedProducts.mockResolvedValue([pinned(1)]);
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    await act(async () => { vi.advanceTimersByTime(400); });
    await act(async () => {
      await result.current.updatePinnedProductDisplay(1, { alias: '短名', icon: 'rocket', color: '#ff4d4f' });
    });

    expect(service.updatePinnedProductDisplay).toHaveBeenCalledWith(1, { alias: '短名', icon: 'rocket', color: '#ff4d4f' });
    expect(service.getPinnedProducts).toHaveBeenCalledTimes(2);
  });

  test('updatePinnedProductDisplay surfaces the failure', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.updatePinnedProductDisplay.mockRejectedValue(new Error('denied'));
    const { result } = renderHook(() => usePinnedProducts(), { wrapper });

    await expect(result.current.updatePinnedProductDisplay(1, { alias: '', icon: '', color: '' })).rejects.toThrow('denied');
    expect(consoleError).toHaveBeenCalledWith('Failed to update pinned product display:', expect.any(Error));
    consoleError.mockRestore();
  });

  test('logging out clears the list and the pending debounce on unmount', async () => {
    authState.user = { id: 1, username: 'u', email: 'e' };
    service.getPinnedProducts.mockResolvedValue([pinned(1)]);
    const { result, rerender, unmount } = renderHook(() => usePinnedProducts(), { wrapper });

    await act(async () => { vi.advanceTimersByTime(400); });
    expect(result.current.pinnedProducts).toEqual([pinned(1)]);

    authState.user = null;
    rerender();
    expect(result.current.pinnedProducts).toEqual([]);

    // 待执行的防抖在卸载时被清理，不会再触发请求。
    authState.user = { id: 5, username: 'u', email: 'e' };
    rerender();
    unmount();
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(service.getPinnedProducts).toHaveBeenCalledTimes(1);
  });
});
