import { describe, it, expect } from 'vitest';
import { freshnessAgeText, freshnessSummaryText } from './freshness';

// 用固定词典替掉 i18next：测试只校验「选哪句、填什么数」，
// 不关心实际中文，句子本身由 i18n 一致性测试保证存在。
const t = (key: string, options?: Record<string, unknown>): string => {
  if (!options) return key;
  return `${key}:${JSON.stringify(options)}`;
};

describe('freshnessAgeText', () => {
  it('从未上报给 never，而不是「0 小时前」', () => {
    expect(
      freshnessAgeText(
        { last_report_at: null, age_hours: null, stale: true, never_reported: true, level: 'never' },
        t,
      ),
    ).toBe('freshness.never');
  });

  it('缺字段时不渲染半句话', () => {
    expect(freshnessAgeText(null, t)).toBeNull();
    expect(
      freshnessAgeText(
        { last_report_at: null, age_hours: null, stale: false, never_reported: false, level: 'fresh' },
        t,
      ),
    ).toBeNull();
  });

  it('不到一分钟给「刚刚」', () => {
    const f = {
      last_report_at: 'x', age_hours: 0.008, stale: false, never_reported: false,
      level: 'fresh' as const,
    };
    expect(freshnessAgeText(f, t)).toBe('freshness.justNow');
  });

  it('分钟档、小时档、天档边界正确', () => {
    const mk = (hours: number) => ({
      last_report_at: 'x', age_hours: hours, stale: hours >= 24, never_reported: false,
      level: (hours >= 24 ? 'stale' : 'fresh') as 'fresh' | 'stale',
    });
    // 90 分钟是「1 小时前」而不是「90 分钟前」：超过一小时后按小时说更自然。
    expect(freshnessAgeText(mk(1.5), t)).toBe('freshness.hoursAgo:{"count":1}');
    expect(freshnessAgeText(mk(0.5), t)).toBe('freshness.minutesAgo:{"count":30}');
    expect(freshnessAgeText(mk(23.9), t)).toBe('freshness.hoursAgo:{"count":23}');
    expect(freshnessAgeText(mk(24), t)).toBe('freshness.daysAgo:{"count":1}');
    expect(freshnessAgeText(mk(120), t)).toBe('freshness.daysAgo:{"count":5}');
  });
});

describe('freshnessSummaryText', () => {
  it('全部新鲜时不渲染横幅', () => {
    const summary = {
      total: 4, stale_count: 0, never_count: 0, oldest_age_hours: null, worst: null,
    };
    expect(freshnessSummaryText(summary, t)).toBeNull();
  });

  it('空区域不渲染', () => {
    expect(freshnessSummaryText(null, t)).toBeNull();
    expect(
      freshnessSummaryText(
        { total: 0, stale_count: 0, never_count: 0, oldest_age_hours: null, worst: null },
        t,
      ),
    ).toBeNull();
  });

  it('有天级陈旧时说「N 个指标里 M 个已经 X 天没更新」', () => {
    const summary = {
      total: 8, stale_count: 6, never_count: 1, oldest_age_hours: 120,
      worst: null,
    };
    expect(freshnessSummaryText(summary, t)).toBe(
      'freshness.summaryStaleDays:{"stale":6,"total":8,"days":5}',
    );
  });

  it('25 小时也按 1 天说，不出现「0 天前」', () => {
    const summary = {
      total: 3, stale_count: 1, never_count: 0, oldest_age_hours: 25,
      worst: null,
    };
    expect(freshnessSummaryText(summary, t)).toBe(
      'freshness.summaryStaleDays:{"stale":1,"total":3,"days":1}',
    );
  });
});
