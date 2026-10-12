import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { formatRelativeTime, formatUsageDuration, formatUsageDurationShort } from './formatDuration';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('formatUsageDuration', () => {
  test('clamps negatives and sub-second values to zero seconds', () => {
    expect(formatUsageDuration(-1)).toBe('0秒');
    expect(formatUsageDuration(0)).toBe('0秒');
    expect(formatUsageDuration(999)).toBe('0秒');
  });

  test('uses the smallest unit that is non-zero and keeps the remainder', () => {
    expect(formatUsageDuration(1_000)).toBe('1秒');
    expect(formatUsageDuration(59_000)).toBe('59秒');
    expect(formatUsageDuration(MIN)).toBe('1分钟');
    expect(formatUsageDuration(MIN + 5_000)).toBe('1分钟5秒');
    expect(formatUsageDuration(HOUR)).toBe('1小时');
    expect(formatUsageDuration(2 * HOUR + 3 * MIN)).toBe('2小时3分钟');
    expect(formatUsageDuration(DAY)).toBe('1天');
    expect(formatUsageDuration(3 * DAY + 4 * HOUR)).toBe('3天4小时');
  });

  test('drops a zero remainder instead of printing it', () => {
    expect(formatUsageDuration(2 * HOUR + 59_000)).toBe('2小时');
    expect(formatUsageDuration(2 * DAY + 59 * MIN)).toBe('2天');
  });
});

describe('formatUsageDurationShort', () => {
  test('keeps only the largest unit', () => {
    expect(formatUsageDurationShort(-5)).toBe('0s');
    expect(formatUsageDurationShort(0)).toBe('0s');
    expect(formatUsageDurationShort(12_000)).toBe('12s');
    expect(formatUsageDurationShort(5 * MIN + 30_000)).toBe('5m');
    expect(formatUsageDurationShort(2 * HOUR + 15 * MIN)).toBe('2h');
    expect(formatUsageDurationShort(9 * DAY + 23 * HOUR)).toBe('9d');
  });
});

describe('formatRelativeTime', () => {
  const NOW = new Date('2026-10-12T12:00:00.000Z');

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

  test('says just now for anything under a minute, including the future', () => {
    expect(formatRelativeTime(ago(0))).toBe('刚刚');
    expect(formatRelativeTime(ago(59_000))).toBe('刚刚');
    expect(formatRelativeTime(ago(-60_000))).toBe('刚刚');
  });

  test('counts whole minutes, hours and days', () => {
    expect(formatRelativeTime(ago(MIN))).toBe('1分钟前');
    expect(formatRelativeTime(ago(59 * MIN))).toBe('59分钟前');
    expect(formatRelativeTime(ago(HOUR))).toBe('1小时前');
    expect(formatRelativeTime(ago(23 * HOUR))).toBe('23小时前');
    expect(formatRelativeTime(ago(DAY))).toBe('1天前');
    expect(formatRelativeTime(ago(30 * DAY))).toBe('30天前');
  });

  test('falls back to a locale date once the gap passes 30 days', () => {
    const date = new Date(NOW.getTime() - 31 * DAY);
    expect(formatRelativeTime(date.toISOString())).toBe(date.toLocaleDateString());
  });
});
