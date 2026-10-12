import { describe, expect, test } from 'vitest';
import { getMetricColor } from './mockData';

describe('getMetricColor', () => {
  test('maps the four known metric names to their fixed colors', () => {
    expect(getMetricColor('GitHub Stars')).toBe('#f39c12');
    expect(getMetricColor('GitHub Forks')).toBe('#3498db');
    expect(getMetricColor('Issues')).toBe('#e74c3c');
    expect(getMetricColor('Pull Requests')).toBe('#2ecc71');
  });

  test('falls back for unknown, empty, and near-miss names', () => {
    expect(getMetricColor('Watchers')).toBe('#667eea');
    expect(getMetricColor('github stars')).toBe('#667eea');
    expect(getMetricColor('')).toBe('#667eea');
  });
});
