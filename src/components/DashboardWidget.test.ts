import { describe, expect, test } from 'vitest';
import { parseMetricIDs } from './DashboardWidget';

describe('parseMetricIDs', () => {
  test('parses a JSON array stored by the backend', () => {
    expect(parseMetricIDs('[1,2,3]')).toEqual([1, 2, 3]);
  });

  test('returns empty for blank or malformed input', () => {
    expect(parseMetricIDs('')).toEqual([]);
    expect(parseMetricIDs('not-json')).toEqual([]);
    expect(parseMetricIDs('{"a":1}')).toEqual([]);
  });

  test('drops non-numeric entries', () => {
    expect(parseMetricIDs('[1,"x",3]')).toEqual([1, 3]);
  });
});
