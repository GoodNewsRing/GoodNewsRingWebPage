import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatMetricNumber } from '../utils/numberFormat';
import './DashboardStoryCard.css';

/**
 * 月趋势卡：首页前三张卡（战报 / 周对比 / 动量）全是日、周尺度，
 * 这张回答老板与客户真正关心的问题——「这个月比上个月怎么样」。
 *
 * 三条硬规则（都来自后端 month_trend 契约）：
 *   1. code=no_data 时整卡不渲染（调用方判断），这里只处理有数据的形态；
 *   2. direction=no_baseline 的指标照常显示本月数字，但绝不显示百分比——
 *      上月同期没数据时写 0% 会被读成「一点没变」，那是假结论；
 *   3. 持平（flat）显示「基本持平」，而不是「+0.0%」。
 */

export type MonthTrendDirection = 'up' | 'down' | 'flat' | 'no_baseline' | string;

export interface MonthTrendMetric {
  code: MonthTrendDirection;
  metric_id: number;
  metric_name: string;
  unit?: string;
  product_id: number;
  product_name: string;
  current: number;
  last_month: number;
  change: number;
  /** 无基准或基准为 0 时为 null。 */
  percent: number | null;
  direction: MonthTrendDirection;
}

export interface MonthTrend {
  code: 'has_data' | 'no_data' | string;
  compared_count: number;
  metrics: MonthTrendMetric[];
  generated_at?: string;
}

interface Props {
  monthTrend: MonthTrend;
  onSeeBoard: () => void;
}

const toNum = (v: unknown, fallback = 0): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return fallback;
};

const directionClass = (d: MonthTrendDirection): string => {
  switch (d) {
    case 'up':
      return 'up';
    case 'down':
      return 'down';
    default:
      return 'flat';
  }
};

const MonthTrendCard: React.FC<Props> = ({ monthTrend, onSeeBoard }) => {
  const { t, i18n } = useTranslation();
  const unitLabel = (unit?: string) => (unit ? (i18n.language?.startsWith('zh') ? unit : ` ${unit}`) : '');

  const metrics = monthTrend.metrics || [];
  const up = metrics.filter((m) => m.direction === 'up').length;
  const down = metrics.filter((m) => m.direction === 'down').length;
  const noBaseline = metrics.filter((m) => m.direction === 'no_baseline').length;

  // 整卡结论：只沿用「有结论的指标」；全部无基准时不写「在变好」这类无依据的结论。
  const headline = (): string => {
    if (up > 0 && down === 0) return t('dashboard.monthTrendUp', { up });
    if (down > 0 && up === 0) return t('dashboard.monthTrendDown', { down });
    if (up > 0 || down > 0) return t('dashboard.monthTrendMixed', { up, down });
    return t('dashboard.monthTrendFlat');
  };

  return (
    <div className="week-compare-content">
      <p className="story-sentence">{headline()}</p>

      <ul className="week-compare-rows">
        {metrics.map((m) => {
          const pct = m.percent;
          const dir = directionClass(m.direction);
          const isNoBaseline = m.direction === 'no_baseline' || pct === null || pct === undefined;
          const unit = unitLabel(m.unit);
          return (
            <li className="week-compare-row" key={`month-${m.metric_id}`}>
              <span className="week-row-name">
                <span className="week-row-metric">{m.metric_name}</span>
                <span className="week-row-product">{m.product_name}</span>
              </span>
              <span className="week-row-values">
                {/* 「本月 X vs 上月同期 Y」：把两个数都写出来，读者才能自己判断 +Z% 从哪到哪。 */}
                <span className="week-row-now">{`${formatMetricNumber(toNum(m.current))}${unit}`}</span>
                <span className="week-row-last">
                  {isNoBaseline
                    ? t('dashboard.monthTrendNoBaselineRow')
                    : t('dashboard.monthTrendLastMonth', { value: `${formatMetricNumber(toNum(m.last_month))}${unit}` })}
                </span>
              </span>
              {/* 配色复用周对比卡的 week-row-delta（up=红/down=灰/flat=浅灰），不另造一套。 */}
              <span className={`week-row-delta ${dir}`}>
                {isNoBaseline
                  ? t('dashboard.monthTrendNoBaseline')
                  : Math.round((pct as number) * 10) === 0
                    ? t('dashboard.monthTrendFlatPercent')
                    : t('dashboard.monthTrendPercent', {
                        percent: (pct as number) > 0 ? `+${(pct as number).toFixed(1)}` : (pct as number).toFixed(1),
                      })}
              </span>
            </li>
          );
        })}
      </ul>

      {noBaseline > 0 && up + down > 0 && (
        <p className="week-compare-idle">{t('dashboard.monthTrendNoBaselineHint', { count: noBaseline })}</p>
      )}

      <button type="button" className="story-link" onClick={onSeeBoard}>
        {t('dashboard.monthTrendSeeBoard')}
      </button>
    </div>
  );
};

export default MonthTrendCard;
