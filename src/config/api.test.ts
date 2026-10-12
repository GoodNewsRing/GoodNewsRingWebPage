import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  apiCall,
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
  createFetchConfig,
  getApiBaseUrl,
  getApiUrl,
  getWsUrl,
} from './api';

const store = new Map<string, string>();

function jsonResponse(status: number): Response {
  return { status, ok: status < 400 } as Response;
}

describe('url accessors', () => {
  test('expose the same values as the constants', () => {
    expect(getApiBaseUrl()).toBe('http://localhost:58306');
    expect(getApiUrl()).toBe('http://localhost:58306/api');
    expect(getWsUrl()).toBe('ws://localhost:58306');
  });
});

describe('createFetchConfig', () => {
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('sends JSON and no Authorization header when nobody is logged in', () => {
    expect(createFetchConfig()).toEqual({
      headers: { 'Content-Type': 'application/json' },
    });
  });

  test('attaches the stored token as a bearer credential', () => {
    store.set('token', 'abc.def.ghi');
    const config = createFetchConfig();
    expect(config.headers).toMatchObject({ Authorization: 'Bearer abc.def.ghi' });
  });

  test('caller headers win over the defaults, including Content-Type', () => {
    store.set('token', 't');
    const config = createFetchConfig({
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', 'X-Trace': '1' },
    });
    expect(config.method).toBe('POST');
    expect(config.headers).toEqual({
      'Content-Type': 'text/plain',
      Authorization: 'Bearer t',
      'X-Trace': '1',
    });
  });
});

describe('apiCall', () => {
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    vi.stubGlobal('fetch', vi.fn());
    vi.stubGlobal('window', { location: { href: '' } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('prefixes the endpoint with the API root and returns the response', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse(200));

    const response = await apiCall('/products');

    expect(response.status).toBe(200);
    const [url, config] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('http://localhost:58306/api/products');
    expect(config).toMatchObject({ headers: { 'Content-Type': 'application/json' } });
  });

  test('a 401 drops the session, redirects to /login and rejects', async () => {
    store.set('token', 'stale');
    store.set('user', '{"id":1}');
    vi.mocked(fetch).mockResolvedValue(jsonResponse(401));

    await expect(apiCall('/me')).rejects.toThrow('Unauthorized');
    expect(store.has('token')).toBe(false);
    expect(store.has('user')).toBe(false);
    expect(window.location.href).toBe('/login');
  });

  test('other error statuses are returned to the caller untouched', async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse(500));
    await expect(apiCall('/me')).resolves.toMatchObject({ status: 500 });
    expect(store.size).toBe(0);
  });
});

describe('verb helpers', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, removeItem: () => {} });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200)));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('apiGet issues GET and apiDelete issues DELETE with no body', async () => {
    await apiGet('/items');
    await apiDelete('/items/3');

    const calls = vi.mocked(fetch).mock.calls;
    expect(calls[0][1]).toMatchObject({ method: 'GET' });
    expect(calls[1][0]).toBe('http://localhost:58306/api/items/3');
    expect(calls[1][1]).toMatchObject({ method: 'DELETE' });
    expect((calls[1][1] as RequestInit).body).toBeUndefined();
  });

  test('apiPost and apiPut serialize the payload, and omit the body when there is none', async () => {
    await apiPost('/items', { name: '环' });
    await apiPut('/items/3', { name: '新' });
    await apiPost('/ping');
    await apiPut('/items/3');

    const calls = vi.mocked(fetch).mock.calls;
    expect(calls[0][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ name: '环' }) });
    expect(calls[1][1]).toMatchObject({ method: 'PUT', body: JSON.stringify({ name: '新' }) });
    expect(calls[2][1]).toMatchObject({ method: 'POST' });
    expect((calls[2][1] as RequestInit).body).toBeUndefined();
    expect(calls[3][1]).toMatchObject({ method: 'PUT' });
    expect((calls[3][1] as RequestInit).body).toBeUndefined();
  });
});
