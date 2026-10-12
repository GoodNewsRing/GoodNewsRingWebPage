import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { pinnedProductService } from './pinnedProductService';

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe('pinnedProductService', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('localStorage', { getItem: () => 'tok-1' });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const calls = () => fetchMock.mock.calls as Array<[string, RequestInit]>;

  test('sends the bearer token on every call', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { pinned_products: [] }));
    await pinnedProductService.getPinnedProducts();

    expect(calls()[0][0]).toBe('http://localhost:58306/api/pinned-products');
    expect(calls()[0][1].headers).toMatchObject({
      'Content-Type': 'application/json',
      Authorization: 'Bearer tok-1',
    });
  });

  test('returns the pinned list and an empty array when the field is absent', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { pinned_products: [{ id: 1 }] }));
    await expect(pinnedProductService.getPinnedProducts()).resolves.toEqual([{ id: 1 }]);

    fetchMock.mockResolvedValueOnce(jsonResponse(200, {}));
    await expect(pinnedProductService.getPinnedProducts()).resolves.toEqual([]);
  });

  test('throws a fixed message when the list request fails', async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { error: 'ignored' }));
    await expect(pinnedProductService.getPinnedProducts()).rejects.toThrow('Failed to fetch pinned products');
  });

  test('pin and unpin hit the same route with different methods', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    await pinnedProductService.pinProduct(7);
    await pinnedProductService.unpinProduct(7);

    expect(calls()[0][1].method).toBe('POST');
    expect(calls()[1][1].method).toBe('DELETE');
    expect(calls().map((call) => call[0])).toEqual([
      'http://localhost:58306/api/products/7/pin',
      'http://localhost:58306/api/products/7/pin',
    ]);
  });

  test('pin and unpin surface the server error message, with a fallback', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(400, { error: 'already pinned' }));
    await expect(pinnedProductService.pinProduct(7)).rejects.toThrow('already pinned');

    fetchMock.mockResolvedValueOnce(jsonResponse(400, {}));
    await expect(pinnedProductService.pinProduct(7)).rejects.toThrow('Failed to pin product');

    fetchMock.mockResolvedValueOnce(jsonResponse(400, {}));
    await expect(pinnedProductService.unpinProduct(7)).rejects.toThrow('Failed to unpin product');
  });

  test('checkPinStatus returns the boolean the server sends', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { is_pinned: true }));
    await expect(pinnedProductService.checkPinStatus(7)).resolves.toBe(true);

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { is_pinned: false }));
    await expect(pinnedProductService.checkPinStatus(7)).resolves.toBe(false);
  });

  test('checkPinStatus throws when the request fails', async () => {
    fetchMock.mockResolvedValue(jsonResponse(401, {}));
    await expect(pinnedProductService.checkPinStatus(7)).rejects.toThrow('Failed to check pin status');
  });

  test('order updates send the list as product_orders', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    const orders = [{ product_id: 1, order: 0 }, { product_id: 2, order: 1 }];
    await pinnedProductService.updatePinnedProductsOrder(orders);

    expect(calls()[0][0]).toBe('http://localhost:58306/api/pinned-products/order');
    expect(calls()[0][1].method).toBe('PUT');
    expect(JSON.parse(String(calls()[0][1].body))).toEqual({ product_orders: orders });
  });

  test('a failed order update prefers the server message and falls back when there is none', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(409, { error: 'conflict' }));
    await expect(pinnedProductService.updatePinnedProductsOrder([])).rejects.toThrow('conflict');

    fetchMock.mockResolvedValueOnce(jsonResponse(500, {}));
    await expect(pinnedProductService.updatePinnedProductsOrder([])).rejects.toThrow('Failed to update order');
  });
});
