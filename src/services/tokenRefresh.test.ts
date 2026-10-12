import { describe, expect, test, vi } from 'vitest';
import { createTokenRefresh, RetryableRequest } from './tokenRefresh';

interface Request extends RetryableRequest {
  url: string;
}

function setup() {
  const tokens = new Map<string, string>();
  const refresh = vi.fn<(token: string) => Promise<string | null>>();
  const replay = vi.fn<(request: Request, token: string) => Promise<unknown>>();
  replay.mockResolvedValue({ data: 'replayed' });

  const onRejected = createTokenRefresh<Request>({
    readToken: () => tokens.get('token') ?? null,
    writeToken: (token) => tokens.set('token', token),
    refresh,
    replay,
  });

  const fail = (status: number, url = '/x') =>
    onRejected({ response: { status }, config: { url, _retry: false } });

  return { tokens, refresh, replay, onRejected, fail };
}

describe('createTokenRefresh', () => {
  test('anything other than 401 is rejected unchanged and never refreshes', async () => {
    const { onRejected, refresh } = setup();
    const error = { response: { status: 500 }, config: { url: '/x' } };

    await expect(onRejected(error)).rejects.toBe(error);
    expect(refresh).not.toHaveBeenCalled();
  });

  test('a 401 with no stored token fails without refreshing', async () => {
    const { fail, refresh } = setup();
    await expect(fail(401)).rejects.toMatchObject({ response: { status: 401 } });
    expect(refresh).not.toHaveBeenCalled();
  });

  test('a successful refresh stores the new token and replays the original request with it', async () => {
    const { tokens, refresh, replay, fail } = setup();
    tokens.set('token', 'old');
    refresh.mockResolvedValue('new');

    await expect(fail(401, '/products')).resolves.toEqual({ data: 'replayed' });
    expect(refresh).toHaveBeenCalledWith('old');
    expect(tokens.get('token')).toBe('new');
    expect(replay).toHaveBeenCalledWith(expect.objectContaining({ url: '/products', _retry: true }), 'new');
  });

  test('a refresh that returns nothing keeps the old token and rejects the original 401', async () => {
    const { tokens, refresh, replay, fail } = setup();
    tokens.set('token', 'old');
    refresh.mockResolvedValue(null);

    await expect(fail(401)).rejects.toMatchObject({ response: { status: 401 } });
    expect(tokens.get('token')).toBe('old');
    expect(replay).not.toHaveBeenCalled();
  });

  test('a refresh that throws keeps the old token and surfaces that error', async () => {
    const { tokens, refresh, fail } = setup();
    tokens.set('token', 'old');
    refresh.mockRejectedValue(new Error('network down'));

    await expect(fail(401)).rejects.toThrow('network down');
    expect(tokens.get('token')).toBe('old');
  });

  test('requests arriving during a refresh wait and all replay with the same new token', async () => {
    const { tokens, refresh, replay, fail } = setup();
    tokens.set('token', 'old');
    let finish: (token: string | null) => void = () => {};
    refresh.mockReturnValue(new Promise((resolve) => { finish = resolve; }));

    const first = fail(401, '/a');
    const second = fail(401, '/b');
    const third = fail(401, '/c');
    expect(refresh).toHaveBeenCalledOnce();

    finish('fresh');

    await expect(Promise.all([first, second, third])).resolves.toEqual([
      { data: 'replayed' },
      { data: 'replayed' },
      { data: 'replayed' },
    ]);
    expect(replay.mock.calls.map((call) => [call[0].url, call[1]])).toEqual([
      ['/a', 'fresh'],
      ['/b', 'fresh'],
      ['/c', 'fresh'],
    ]);
  });

  test('queued requests fail with the refresh error when it produces no token', async () => {
    const { tokens, refresh, fail } = setup();
    tokens.set('token', 'old');
    let finish: (token: string | null) => void = () => {};
    refresh.mockReturnValue(new Promise((resolve) => { finish = resolve; }));

    const first = fail(401);
    const queued = fail(401);
    finish(null);

    await expect(first).rejects.toMatchObject({ response: { status: 401 } });
    await expect(queued).rejects.toThrow('Token refresh failed');
    expect(tokens.get('token')).toBe('old');
  });

  test('queued requests fail when the refresh itself throws', async () => {
    const { tokens, refresh, fail } = setup();
    tokens.set('token', 'old');
    let crash: (error: Error) => void = () => {};
    refresh.mockReturnValue(new Promise((_, reject) => { crash = reject; }));

    const first = fail(401);
    const queued = fail(401);
    crash(new Error('timeout'));

    await expect(first).rejects.toThrow('timeout');
    await expect(queued).rejects.toThrow('timeout');
  });

  test('a request already marked as retried is not refreshed again', async () => {
    const { tokens, refresh, onRejected } = setup();
    tokens.set('token', 'old');
    const error = { response: { status: 401 }, config: { url: '/x', _retry: true } };

    await expect(onRejected(error)).rejects.toBe(error);
    expect(refresh).not.toHaveBeenCalled();
  });
});
