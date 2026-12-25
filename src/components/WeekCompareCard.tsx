import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatMetricNumber } from '../utils/numberFormat';
import './DashboardStoryCard.css';

/**
 * 与上周同日对比：今日战报回答「今天发生了什么」，这张卡回答「这算好还是不好」。
 *
 * 三条硬规则（都来自后端契约）：
 *   1. code=no_baseline 时 last_week/percent 是 null —— 绝不显示 0%，
 *      0% 会被读成「一点没涨」，那是假结论。此时明确说「上周同日还没有数据」。
 *   2. percent 为 null 但 change 存在时（基准是 0），只说涨了多少绝对值。
 *   3. code=no_data 的指标不进主列表，只在折叠里出现——它们没有信息量。
 */

export interface WeekCompareMetric {
  code: 'compared' | 'no_baseline' | 'no_data' | string;
  metric_id: number;
  metric_name: string;
  unit?: string;
  product_id: number;
  product_name: string;
  current: number;
  current_at?: string;
  last_week?: number | null;
  last_week_at?: string;
  change?: number | null;
  percent?: number | null;
}

export interface WeekCompare {
  code: 'has_data' | 'no_data' | string;
  compared_count: number;
  metrics: WeekCompareMetric[];
  generated_at?: string;
}

interface Props {
  compare: WeekCompare;
  onSeeBoard: () => void;
  onGoProducts: () => void;
}

const toNum = (v: unknown, fallback = 0): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return fallback;
};

/** 百分比格式化：最多一位小数，正数带 + 号（「+12.5%」比「12.5%」更像变化）。
 *  返回 null 表示变化小到一位小数都看不出来——此时渲染「基本持平」，
 *  而不是一个会被读成「一点没涨」的 0%。 */
const formatPercent = (p: number): string | null => {
  const rounded = Math.round(p * 10) / 10;
  if (Math.abs(rounded) < 0.1) return null;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toLocaleString('zh-CN', { maximumFractionDigits: 1 })}%`;
};

const WeekCompareCardContent: React.FC<Props> = ({ compare, onSeeBoard, onGoProducts }) => {
  const { t, i18n } = useTranslation();
  const zh = i18n.language?.startsWith('zh');
  const unitLabel = (unit?: string) => (unit ? (zh ? unit : ` ${unit}`) : '');

  const metrics = compare.metrics || [];
  const compared = metrics.filter((m) => m.code === 'compared');
  const noBaseline = metrics.filter((m) => m.code === 'no_baseline');
  const mainRows = [...compared, ...noBaseline].slice(0, 5);
  const idle = metrics.filter((m) => m.code === 'no_data');

  if (metrics.length === 0) {
    return (
      <div className="week-compare-empty">
        <p className="story-sentence">{t('dashboard.weekNoData')}</p>
        <button type="button" className="story-link" onClick={onGoProducts}>
          {t('dashboard.weekGoProducts')}
        </button>
      </div>
    );
  }

  return (
    <div className="week-compare-content">
      <p className="story-sentence">
        {compared.length > 0
          ? t('dashboard.weekSentence', { count: compared.length })
          : noBaseline.length > 0
            ? t('dashboard.weekNoBaselineSentence')
            // 指标一个都没上报过：说「还没有可对比的数据」，与空态同一句话。
            : t('dashboard.weekNoData')}
      </p>

      {mainRows.length > 0 && (
        <ul className="week-compare-rows">
          {mainRows.map((m) => {
            const hasPercent = typeof m.percent === 'number' && Number.isFinite(m.percent);
            const pctText = hasPercent ? formatPercent(m.percent as number) : null;
            // 有百分比但小到看不见（|p| < 0.1%）：说「基本持平」比说「0%」诚实。
            const dir = m.code === 'no_baseline'
              ? 'unknown'
              : hasPercent
                ? (m.percent as number) > 0.05 ? 'up' : (m.percent as number) < -0.05 ? 'down' : 'flat'
                : 'flat';
            return (
              <li className="week-compare-row" key={`w-${m.metric_id}`}>
                <span className="week-row-name">
                  <span className="week-row-metric">{m.metric_name}</span>
                  <span className="week-row-product">{m.product_name}</span>
                </span>
                <span className="week-row-values">
                  <span className="week-row-last">
                    {m.code === 'compared'
                      ? `${formatMetricNumber(toNum(m.last_week))}${unitLabel(m.unit)}`
                      : '—'}
                  </span>
                  <span className="week-row-arrow" aria-hidden="true">→</span>
                  <span className="week-row-now">{`${formatMetricNumber(toNum(m.current))}${unitLabel(m.unit)}`}</span>
                </span>
                <span className={`week-row-delta ${dir}`}>
                  {m.code === 'no_baseline'
                    ? t('dashboard.weekNoBaselineTag')
                    : hasPercent
                      ? (pctText ?? t('dashboard.weekFlatTag'))
                      // 基准为 0：只说绝对差值，百分比无意义。
                      : `${(toNum(m.change) > 0 ? '+' : '') + formatMetricNumber(toNum(m.change))}${unitLabel(m.unit)}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {idle.length > 0 && (
        <p className="week-compare-idle">
          {t('dashboard.weekIdleHint', { count: idle.length })}
        </p>
      )}

      <button type="button" className="story-link" onClick={onSeeBoard}>
        {t('dashboard.weekSeeBoard')}
      </button>
    </div>
  );
};

export default WeekCompareCardContent;
