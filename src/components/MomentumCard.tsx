import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatMetricNumber } from '../utils/numberFormat';
import './DashboardStoryCard.css';

/**
 * 动量卡：周对比回答「比上周同日好多少」，这张卡回答「这个速度是在加速还是失速、
 * 照这样多久到目标」。
 *
 * 三条硬规则（都来自后端契约）：
 *   1. code=no_data 的指标不进主列表——样本不足时给「加速 300%」是拿噪声当信号。
 *   2. eta_days / milestone_eta_days 为 null 时不显示「预计 N 天」，速度为 0 或负时
 *      后端刻意不给日期；前端不能用「永远」之类的自撰结论兜底。
 *   3. 速度为负时显示下降，而不是把负数藏起来当 0——「最近在掉」本身就是结论。
 */

export type MomentumState = 'accelerating' | 'steady' | 'decelerating' | 'flat' | 'no_data' | string;

export interface MomentumMetric {
  code: MomentumState;
  metric_id: number;
  metric_name: string;
  unit?: string;
  product_id: number;
  product_name: string;
  current: number;
  sample_days?: number;
  speed?: number;
  prev_speed?: number;
  speed_change?: number | null;
  target_value?: number | null;
  /** 目标已达成：true 时后端不再给 remaining/eta_days，前端也不能再说「还差」。 */
  target_reached?: boolean;
  target_reached_at?: string | null;
  target_reached_value?: number | null;
  remaining?: number | null;
  eta_days?: number | null;
  on_track?: boolean | null;
  next_milestone?: number | null;
  milestone_eta_days?: number | null;
}

export interface Momentum {
  code: 'has_data' | 'no_data' | string;
  metrics: MomentumMetric[];
  skipped?: MomentumMetric[];
  generated_at?: string;
}

interface Props {
  momentum: Momentum;
  onSeeBoard: () => void;
  onGoProducts: () => void;
}

const toNum = (v: unknown, fallback = 0): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return fallback;
};

/** 速度格式化：最多两位小数，正数带 + 号。整数不带小数点，读起来更利落。 */
const formatSpeed = (v: number): string => {
  const rounded = Math.round(v * 100) / 100;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`;
};

// 「加速 → 红、失速 → 灰」沿用了周对比卡的红/灰配色（项目主色是红，涨是好消息）。
// 但语义不同：周对比的红要盖住整串「+0.2%」，动量这里红只该盖住「加速/失速」这个
// 标签，后面的「8 天后突破 3,200」是刻度说明，不该跟着变红。
const stateClass = (code: MomentumState): string => {
  switch (code) {
    case 'accelerating':
      return 'up';
    case 'decelerating':
      return 'down';
    default:
      return 'flat';
  }
};

const MomentumCardContent: React.FC<Props> = ({ momentum, onSeeBoard, onGoProducts }) => {
  const { t, i18n } = useTranslation();
  const zh = i18n.language?.startsWith('zh');
  const unitLabel = (unit?: string) => (unit ? (zh ? unit : ` ${unit}`) : '');

  const metrics = momentum.metrics || [];
  // 主列表只放有结论的指标；样本不足的在尾部给一句提示，不占正文。
  const shown = metrics.slice(0, 5);
  const moreCount = Math.max(0, metrics.length - shown.length);
  const skipped = momentum.skipped || [];

  if (shown.length === 0) {
    return (
      <div className="week-compare-empty">
        <p className="story-sentence">{t('dashboard.momentumNoData')}</p>
        <button type="button" className="story-link" onClick={onGoProducts}>
          {t('dashboard.momentumGoProducts')}
        </button>
      </div>
    );
  }

  const accelerating = metrics.filter((m) => m.code === 'accelerating').length;
  const decelerating = metrics.filter((m) => m.code === 'decelerating').length;

  return (
    <div className="week-compare-content">
      <p className="story-sentence">
        {accelerating > 0
          ? t('dashboard.momentumSentenceAccelerating', { count: accelerating })
          : decelerating > 0
            ? t('dashboard.momentumSentenceDecelerating', { count: decelerating })
            : t('dashboard.momentumSentenceSteady')}
      </p>

      <ul className="week-compare-rows">
        {shown.map((m) => {
          const eta = typeof m.eta_days === 'number' && m.eta_days > 0 ? m.eta_days : null;
          const milestoneEta = typeof m.milestone_eta_days === 'number' && m.milestone_eta_days > 0
            ? m.milestone_eta_days
            : null;
          const target = toNum(m.target_value);
          const remaining = typeof m.remaining === 'number' ? m.remaining : null;
          const reached = m.target_reached === true;
          const reachedDate = reached && m.target_reached_at
            ? new Date(m.target_reached_at)
            : null;
          return (
            <li className="week-compare-row" key={`m-${m.metric_id}`}>
              <span className="week-row-name">
                <span className="week-row-metric">{m.metric_name}</span>
                <span className="week-row-product">{m.product_name}</span>
              </span>
              <span className="week-row-values">
                <span className="week-row-now">{`${formatMetricNumber(toNum(m.current))}${unitLabel(m.unit)}`}</span>
                <span className="week-row-last">
                  {t('dashboard.momentumSpeed', {
                    speed: `${formatSpeed(toNum(m.speed))}${unitLabel(m.unit)}`,
                  })}
                </span>
              </span>
              <span className="week-row-delta momentum-delta">
                <span className={`momentum-tag ${stateClass(m.code)}`}>
                  {m.code === 'accelerating'
                    ? t('dashboard.momentumTagAccelerating')
                    : m.code === 'decelerating'
                      ? t('dashboard.momentumTagDecelerating')
                      : m.code === 'steady'
                        ? t('dashboard.momentumTagSteady')
                        : t('dashboard.momentumTagFlat')}
                </span>
                {reached && target > 0 && (
                  <span className="week-row-eta momentum-reached">
                    {reachedDate && !Number.isNaN(reachedDate.getTime())
                      ? t('dashboard.momentumTargetReached', {
                          target: `${formatMetricNumber(target)}${unitLabel(m.unit)}`,
                          date: reachedDate.toLocaleDateString(),
                        })
                      : t('dashboard.momentumTargetReachedNoDate', {
                          target: `${formatMetricNumber(target)}${unitLabel(m.unit)}`,
                        })}
                  </span>
                )}
                {!reached && eta !== null && target > 0 && (
                  <span className="week-row-eta">
                    {t('dashboard.momentumEtaTarget', { days: eta })}
                    {m.on_track === false && ` · ${t('dashboard.momentumOffTrack')}`}
                  </span>
                )}
                {!reached && eta === null && target > 0 && remaining !== null && (
                  <span className="week-row-eta">
                    {t('dashboard.momentumRemaining', {
                      value: `${formatMetricNumber(remaining)}${unitLabel(m.unit)}`,
                    })}
                  </span>
                )}
                {milestoneEta !== null && target <= 0 && (
                  <span className="week-row-eta">
                    {t('dashboard.momentumEtaMilestone', {
                      value: `${formatMetricNumber(toNum(m.next_milestone))}${unitLabel(m.unit)}`,
                      days: milestoneEta,
                    })}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      {(moreCount > 0 || skipped.length > 0) && (
        <p className="week-compare-idle">
          {skipped.length > 0
            ? t('dashboard.momentumSkippedHint', { count: skipped.length })
            : t('dashboard.momentumMoreHint', { count: moreCount })}
        </p>
      )}

      <button type="button" className="story-link" onClick={onSeeBoard}>
        {t('dashboard.momentumSeeBoard')}
      </button>
    </div>
  );
};

export default MomentumCardContent;
