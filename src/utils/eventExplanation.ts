/**
 * 事件解释（explanation）的渲染工具。
 *
 * 后端 EventExplainer 只返回结构化数据：
 *   explanation = { code, status, params }
 *   explanation_items = [{ alert_name, kind, reason_code, reason, resume_at }]
 *
 * 这里把它翻成一句人话，中文/英文各一套。之所以不在后端拼句子：
 * 后端一次返回就能同时服务中文界面、英文界面和 AI 助手，不必各写一份。
 */

export interface EventExplanationParams {
  alert_name?: string;
  action_count?: number;
  evaluated?: number;
  milestone?: string;
  resume_at?: string;
  /** 夜间勿扰推迟时被影响的渠道数（后端 quiet_hours 判定）。 */
  channel_count?: number;
  not_matched?: string[];
  not_matched_reasons?: Record<string, { code?: string; text?: string }>;
  [key: string]: unknown;
}

export interface EventExplanation {
  code: string;
  status: string;
  params?: EventExplanationParams;
}

export interface EventAnomaly {
  code: string;
  change: number;
  baseline: number;
  ratio?: number | null;
  zscore?: number | null;
  sample_size: number;
  window_days: number;
  direction: 'up' | 'down' | string;
}

export interface ExplainItem {
  alert_name: string;
  kind: string;
  reason_code?: string;
  reason?: string;
  resume_at?: string;
}

type TFn = (key: string, options?: Record<string, unknown>) => string;

/** 原因代码 → i18n key 后缀 */
const REASON_KEY: Record<string, string> = {
  any_increase: 'reasonAnyIncrease',
  no_increase: 'reasonNoIncrease',
  any_decrease: 'reasonAnyDecrease',
  no_decrease: 'reasonNoDecrease',
  threshold_reached: 'reasonThresholdReached',
  threshold_not_reached: 'reasonThresholdNotReached',
  base_zero_positive: 'reasonBaseZeroPositive',
  percent_reached: 'reasonPercentReached',
  percent_not_reached: 'reasonPercentNotReached',
  compare_lt_crossed: 'reasonCompareLTCrossed',
  compare_lt_sustained: 'reasonCompareLTSustained',
  compare_lt_not_below: 'reasonCompareLTNotBelow',
  compare_gt_crossed: 'reasonCompareGTCrossed',
  compare_gt_sustained: 'reasonCompareGTSustained',
  compare_gt_not_above: 'reasonCompareGTNotAbove',
  compare_no_direction: 'reasonCompareNoDirection',
  milestone_crossed: 'reasonMilestoneCrossed',
  milestone_not_crossed: 'reasonMilestoneNotCrossed',
  target_reached: 'reasonTargetReached',
  target_not_reached: 'reasonTargetNotReached',
  target_unset: 'reasonTargetUnset',
  unknown_type: 'reasonUnknownType',
};

/** 把一条解释渲染成一句人话。没有解释时返回空串，调用方据此隐藏该行。 */
export function renderExplanation(
  explanation: EventExplanation | undefined | null,
  t: TFn,
): string {
  if (!explanation || !explanation.code) return '';
  const p = explanation.params ?? {};
  const count = p.action_count ?? 0;
  const alert = p.alert_name ?? '';

  switch (explanation.code) {
    case 'fired':
      return t('eventList.explanationFired', { alert, count });
    case 'milestone':
      return t('eventList.explanationMilestone', { milestone: p.milestone ?? '', alert });
    case 'cooldown':
      return t('eventList.explanationCooldown', {
        alert,
        resume: p.resume_at ?? '',
      });
    case 'quiet_hours':
      // 夜间勿扰：与 cooldown 的关键区别是「会补发」。文案必须说清这一点，
      // 否则用户会读成「这条消息被丢了」。
      return t('eventList.explanationQuietHours', {
        count: p.channel_count ?? 0,
        resume: p.resume_at ?? '',
      });
    case 'not_matched': {
      const n = p.not_matched?.length ?? p.evaluated ?? 0;
      return t('eventList.explanationNotMatched', { count: n });
    }
    case 'no_alerts':
      return t('eventList.explanationNoAlerts');
    case 'config_error':
      return t('eventList.explanationConfigError');
    default:
      return '';
  }
}

/**
 * 渲染「这次变化算大还是算小」的异常结论。
 *
 * 只用后端给的倍率与历史典型值，不自行推断原因：基线只能说明「这次不寻常」，
 * 说明白原因需要上下文（投放、渠道故障、数据源变更）。典型/不看结论的代码
 * （typical 之外的 insufficient_history、not_applicable）也用短句说明「为什么没给结论」，
 * 而不是静默——静默会被读成「没什么特别的」。
 */
export function renderAnomaly(
  anomaly: EventAnomaly | undefined | null,
  t: TFn,
  formatNumber: (v: number) => string,
): string {
  if (!anomaly || !anomaly.code) return '';
  const baseline = formatNumber(anomaly.baseline);
  const change = formatNumber(anomaly.change);
  const ratio = typeof anomaly.ratio === 'number' ? anomaly.ratio : null;
  switch (anomaly.code) {
    case 'spike':
      return t('eventList.anomalySpike', {
        change,
        baseline,
        ratio: ratio === null ? '' : ratio.toFixed(1),
      });
    case 'lower_than_expected':
      return t('eventList.anomalyLower', { change, baseline });
    case 'typical':
      return t('eventList.anomalyTypical', { change, baseline });
    case 'insufficient_history':
      return t('eventList.anomalyInsufficient', { sample: anomaly.sample_size, days: anomaly.window_days });
    case 'not_applicable':
      return '';
    default:
      return '';
  }
}

/** 渲染「为什么没响」的逐条依据（提醒名 + 原因）。 */
export function renderExplainItems(
  items: ExplainItem[] | undefined,
  t: TFn,
): string[] {
  if (!items || items.length === 0) return [];
  return items.map((it) => {
    if (it.kind === 'cooldown') {
      const resume = it.resume_at ?? '';
      return `${it.alert_name}：${t('eventList.whyNotItemCooldown', { resume })}`;
    }
    if (it.kind === 'quiet_hours') {
      const resume = it.resume_at ?? '';
      return `${it.alert_name}：${t('eventList.whyNotItemQuietHours', { resume })}`;
    }
    const key = it.reason_code ? REASON_KEY[it.reason_code] : undefined;
    const reason = key ? t(`eventList.${key}`) : (it.reason ?? '');
    return `${it.alert_name}：${reason}`;
  });
}
