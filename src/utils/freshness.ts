/**
 * 指标数据时效的前端渲染口径。
 *
 * 为什么用后端算好的 age_hours 而不是前端的 Date.now() 减 last_report_at：
 * 浏览器时钟不准（用户机器可能差几小时），而「这个数字有多旧」这件事
 * 必须以服务端时间为准，否则陈旧标记会在时钟慢的机器上消失。
 * 后端已把 now 固定为同一请求的同一时刻，这里只负责把小时数译成句子。
 *
 * 文案一律走 i18n：后端只给 level 与小时数，句子在 locales 里。
 */
export interface MetricFreshness {
  last_report_at: string | null;
  age_hours: number | null;
  stale: boolean;
  never_reported: boolean;
  level: 'fresh' | 'stale' | 'never';
}

export interface FreshnessSummary {
  total: number;
  stale_count: number;
  never_count: number;
  oldest_age_hours: number | null;
  worst: MetricFreshness | null;
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

/**
 * 把时效译成「刚刚 / 12 分钟前 / 5 小时前 / 3 天前 / 还没有数据」。
 * 传入 null 或字段缺失时返回 null，调用方据此不渲染这一行，
 * 而不是渲染一个空的「前」字。
 */
export const freshnessAgeText = (
  freshness: MetricFreshness | null | undefined,
  t: Translate,
): string | null => {
  if (!freshness) return null;
  if (freshness.level === 'never' || freshness.never_reported) {
    return t('freshness.never');
  }
  if (freshness.age_hours === null || freshness.age_hours === undefined) return null;

  const totalMinutes = Math.floor(freshness.age_hours * 60);
  if (totalMinutes < 1) return t('freshness.justNow');
  if (totalMinutes < 60) return t('freshness.minutesAgo', { count: totalMinutes });

  const hours = Math.floor(totalMinutes / 60);
  if (hours < 24) return t('freshness.hoursAgo', { count: hours });

  return t('freshness.daysAgo', { count: Math.floor(hours / 24) });
};

/**
 * 整块区域的时效汇总句：大屏顶部一行说清「8 个指标里 6 个已经 5 天没更新」。
 * 全部新鲜时返回 null（不渲染横幅）——一切正常时不该有无谓的提示常驻。
 */
export const freshnessSummaryText = (
  summary: FreshnessSummary | null | undefined,
  t: Translate,
): string | null => {
  if (!summary || summary.total === 0) return null;

  // 从没上报过的指标单独计数：它们要引导去接入，而不是「查数据源」。
  if (summary.stale_count === 0) return null;

  const oldest = summary.oldest_age_hours;
  if (oldest === null || oldest === undefined) {
    return t('freshness.summaryStaleNoAge', {
      stale: summary.stale_count,
      total: summary.total,
    });
  }

  // 阈值是 24 小时，所以 stale 的最老一条至少 24 小时 —— 一律按天说，
  // 不存在「25 小时前」这种半档。少于 1 天的情况只可能是边界误差，按 1 天算。
  const days = Math.max(1, Math.floor(oldest / 24));
  return t('freshness.summaryStaleDays', {
    stale: summary.stale_count,
    total: summary.total,
    days,
  });
};
