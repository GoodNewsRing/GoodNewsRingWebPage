import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  getTokenRemainingTime,
  isTokenExpired,
  isTokenExpiringSoon,
  parseJWT,
} from './jwt';

function encodeSegment(value: object): string {
  return btoa(JSON.stringify(value))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function makeToken(payload: object, signature = 'sig'): string {
  return `header.${encodeSegment(payload)}.${signature}`;
}

const NOW = new Date('2026-10-12T00:00:00.000Z');

describe('parseJWT', () => {
  test('decodes a base64url payload including - and _ characters', () => {
    const token = makeToken({
      user_id: 7,
      username: 'ada',
      exp: 1_700_000_000,
      iat: 1_699_000_000,
      nbf: 1_699_000_000,
      note: 'a+b/c',
    });

    expect(parseJWT(token)).toMatchObject({
      user_id: 7,
      username: 'ada',
      exp: 1_700_000_000,
      note: 'a+b/c',
    });
  });

  test('returns null when the token does not have three segments', () => {
    expect(parseJWT('only-one')).toBeNull();
    expect(parseJWT('two.parts')).toBeNull();
    expect(parseJWT('')).toBeNull();
  });

  test('returns null and logs when the payload is not valid JSON', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const badPayload = btoa('not-json');

    expect(parseJWT(`h.${badPayload}.s`)).toBeNull();
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
});

describe('token expiry', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const expIn = (ms: number) => Math.floor((NOW.getTime() + ms) / 1000);
  const fresh = (expMs: number) => makeToken({ user_id: 1, username: 'a', exp: expIn(expMs), iat: 0, nbf: 0 });

  test('a token inside the default five minute buffer is expiring soon but not expired', () => {
    const token = fresh(4 * 60 * 1000);

    expect(isTokenExpiringSoon(token)).toBe(true);
    expect(isTokenExpired(token)).toBe(false);
  });

  test('a token just outside the buffer is neither expiring soon nor expired', () => {
    const token = fresh(5 * 60 * 1000 + 1000);

    expect(isTokenExpiringSoon(token)).toBe(false);
    expect(isTokenExpired(token)).toBe(false);
  });

  test('the buffer boundary is inclusive', () => {
    const token = fresh(2 * 60 * 1000);

    expect(isTokenExpiringSoon(token, 2)).toBe(true);
    expect(isTokenExpiringSoon(token, 1)).toBe(false);
  });

  test('an already expired token is both expired and expiring soon', () => {
    const token = fresh(-1000);

    expect(isTokenExpired(token)).toBe(true);
    expect(isTokenExpiringSoon(token)).toBe(true);
  });

  test('expiry is inclusive at the exact expiration instant', () => {
    vi.setSystemTime(NOW.getTime() + 30_000);
    const token = fresh(30_000);

    expect(isTokenExpired(token)).toBe(true);
  });

  test('missing, unparsable, or exp-less tokens count as expired', () => {
    expect(isTokenExpired('nope')).toBe(true);
    expect(isTokenExpiringSoon('nope')).toBe(true);
    expect(isTokenExpired(makeToken({ user_id: 1 }))).toBe(true);
    expect(getTokenRemainingTime('nope')).toBe(0);
    expect(getTokenRemainingTime(makeToken({ user_id: 1 }))).toBe(0);
  });

  test('remaining time is the millisecond gap and floors at zero once expired', () => {
    expect(getTokenRemainingTime(fresh(90_000))).toBe(90_000);
    expect(getTokenRemainingTime(fresh(-5_000))).toBe(0);
  });
});
