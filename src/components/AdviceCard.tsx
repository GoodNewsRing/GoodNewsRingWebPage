import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Typography } from 'antd';
import { ArrowRightOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { formatMetricNumber } from '../utils/numberFormat';
import './AdviceCard.css';

/**
 * 「今天先做这几件事」卡。
 *
 * 为什么单独一张卡：首页已经有战报（今天发生了什么）、周对比（比上周好还是差）、
 * 动量（这个速度在加速还是失速）。三张卡各自都成立，但用户真正的问题是
 * 「那我今天该做什么」。没有这一层，用户要么全看一遍（累），要么只读最上面那张（漏）。
 *
 * 三条硬规则（都来自后端契约）：
 *   1. code=all_clear 是**正面结论**（今天该配的都配好了），不是空数组；
 *      空数组在页面上看起来像「功能坏了」。
 *   2. 每条建议都必须有 path 才能点——没有入口的建议后端就不会下发；
 *      前端也不自己编「去看看」这种含糊链接。
 *   3. all_clear / no_products 的结论行不可点击（后端给空 path）。
 */

// formatReachedDate 把达成时刻渲染成本地日期；解析不了的字符串不编日期，返回 null。
const formatReachedDate = (raw: string): string | null => {
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString();
};

export interface AdviceItem {
  code: string;
  title_code: string;
  params?: Record<string, unknown>;
  path: string;
  priority: number;
  product_id?: number;
  product_name?: string;
  metric_id?: number;
  metric_name?: string;
  /**
   * 行内一次性动作（后端 Advice.Action）。目前只有 'enable_digest'：
   * 点击不是「跳到某个设置页再手动打开」，而是直接调一键开启接口。
   * 为空表示普通跳转建议。
   */
  action?: string;
}

/** 建议行可执行的行内动作（与后端 services.AdviceAction* 常量一一对应）。 */
export const ADVICE_ACTION_ENABLE_DIGEST = 'enable_digest';

export interface DigestEnableOutcome {
  productId: number;
  enabled: number;
  already_on: number;
  digest_time: string;
}

export interface AdviceToday {
  code: 'has_advice' | 'all_clear' | 'no_products' | string;
  advices: AdviceItem[];
  total: number;
  more: number;
  checked_at?: string;
}

interface Props {
  advice: AdviceToday;
  onOpen: (path: string) => void;
  onGoProducts: () => void;
  /**
   * 行内动作：给某产品的所有启用渠道一键开日报。成功由卡片自己展示结果，
   * 失败原样抛出并让点击方提示——卡片不吞错，否则用户点了没反应。
   */
  onEnableDigest?: (productId: number) => Promise<DigestEnableOutcome>;
}

const toNum = (v: unknown, fallback = 0): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return fallback;
};

/** 上手步骤的本地化名：后端给的是稳定机器码（product/metric/alert/channel/first_ring）。 */
const onboardingStepKey = (step: unknown): string => {
  switch (String(step ?? '')) {
    case 'product':
      return 'dashboard.adviceStepProduct';
    case 'metric':
      return 'dashboard.adviceStepMetric';
    case 'alert':
      return 'dashboard.adviceStepAlert';
    case 'channel':
      return 'dashboard.adviceStepChannel';
    case 'first_ring':
      return 'dashboard.adviceStepRing';
    default:
      return 'dashboard.adviceStepGeneric';
  }
};

const AdviceCard: React.FC<Props> = ({ advice, onOpen, onGoProducts, onEnableDigest }) => {
  const { t, i18n } = useTranslation();
  // 行内动作的进行中/已完成状态。已完成时那一行直接原地换成结论，
  // 而不是等整页刷新——用户点完必须立刻看到「开了」，否则会以为没生效。
  const [pendingAction, setPendingAction] = React.useState<string | null>(null);
  const [digestDone, setDigestDone] = React.useState<Record<string, DigestEnableOutcome>>({});

  /** 单位在中文里紧贴数字，英文里前面留空格（与其它卡一致的渲染口径）。 */
  const unitSuffix = (unit: unknown): string => {
    const u = String(unit ?? '');
    if (!u) return '';
    return i18n.language?.startsWith('zh') ? u : ` ${u}`;
  };

  /** 一条建议的句子：只按 title_code + params 渲染，不自行推断原因。 */
  const titleOf = (item: AdviceItem): string => {
    const p = item.params || {};
    const metric = String(p.metric_name ?? item.metric_name ?? '');
    const product = String(p.product_name ?? item.product_name ?? '');
    const unit = unitSuffix(p.unit);
    /**
     * 「多久前」短语：用后端给的 age_hours，不读浏览器时钟。
     * 没有 age_hours 时返回空串，句子模板里对应位置自然消失（i18n 会去掉多余空格）。
     */
    const freshnessPhrase = (params: Record<string, unknown>): string => {
      const raw = params.age_hours;
      const hours = typeof raw === 'number' ? raw : Number(raw);
      if (!Number.isFinite(hours) || hours <= 0) return '';
      if (hours < 1) {
        return t('freshness.minutesAgo', { count: Math.max(1, Math.round(hours * 60)) });
      }
      if (hours < 24) {
        return t('freshness.hoursAgo', { count: Math.round(hours) });
      }
      return t('freshness.daysAgo', { count: Math.floor(hours / 24) });
    };
    switch (item.title_code) {
      case 'broken_channel':
        return t('dashboard.adviceChannelBroken', { product });
      case 'untested_channel':
        return t('dashboard.adviceChannelUntested', { product });
      case 'no_alerts':
        return t('dashboard.adviceNoAlerts', { metric });
      case 'repo_without_metric':
        return t('dashboard.adviceRepoWithoutMetric', { product });
      case 'stale_metric': {
        // 通用句：reason 未知时（旧版后端或 silent_gap）只说「多久没更新」，
        // 不猜是拉取坏了还是没人用；没有 age 时退回「有一阵子」句，
        // 不能留一个空占位（「in the last  —」读起来像坏了）。
        const age = freshnessPhrase(p);
        return age
          ? t('dashboard.adviceStaleMetric', { metric, age })
          : t('dashboard.adviceStaleMetricNoAge', { metric });
      }
      case 'metric_never_reported':
        return t('dashboard.adviceMetricNeverReported', { metric });
      case 'metric_pull_failing': {
        // 体检已报过这条指标、拉取也正在连续失败时，后端会把次数补进 params。
        // 说得出次数时换成带次数的句子：只说「一直没送来」看不出是刚断还是断了几天。
        const count = toNum(p.consecutive_failures);
        return count >= 2
          ? t('dashboard.adviceMetricPullFailingWithCount', { metric, count })
          : t('dashboard.adviceMetricPullFailing', { metric, age: freshnessPhrase(p) });
      }
      case 'pull_failure':
      case 'pull_failure_repo': {
        // 拉取告警表来的建议：还没到体检的 24h 阈值，但站内信已经发了，
        // 首页必须说同一件事（否则「消息里有、首页没有」会让人以为首页没跟上）。
        // 次数与时间点不能焊在同一句：「已经连续 25 次拉取失败2 小时前」读不通，
        // 时间只做括号后缀，没有 age_hours 时整段省略。
        const hint = freshnessPhrase(p);
        const age = hint ? t('dashboard.adviceAgeHint', { age: hint }) : '';
        if (item.title_code === 'pull_failure_repo') {
          return t('dashboard.advicePullFailureRepo', {
            product,
            repo: String(p.repo ?? ''),
            count: toNum(p.consecutive_failures),
            age,
          });
        }
        return t('dashboard.advicePullFailure', {
          metric,
          count: toNum(p.consecutive_failures),
          age,
        });
      }
      case 'onboarding_step':
        return t('dashboard.adviceOnboardingStep', {
          step: t(onboardingStepKey(p.step)),
          done: toNum(p.done_count),
          total: toNum(p.total),
        });
      case 'momentum_falling':
        return t('dashboard.adviceMomentumFalling', {
          metric,
          speed: formatMetricNumber(toNum(p.speed)),
          prev: formatMetricNumber(toNum(p.prev_speed)),
          unit,
        });
      case 'momentum_milestone':
        return t('dashboard.adviceMomentumMilestone', {
          metric,
          milestone: formatMetricNumber(toNum(p.milestone)),
          days: toNum(p.days),
          remaining: formatMetricNumber(toNum(p.remaining)),
          unit,
        });
      case 'target_reached':
        // 完成态：不再说「还差 X」，只确认达成事实 + 下一步（定下个目标）。
        return p.reached_at
          ? t('dashboard.adviceTargetReached', {
              metric,
              target: formatMetricNumber(toNum(p.target)),
              unit,
              date: formatReachedDate(String(p.reached_at)),
            })
          : t('dashboard.adviceTargetReachedNoDate', {
              metric,
              target: formatMetricNumber(toNum(p.target)),
              unit,
            });
      case 'target_near':
        return t('dashboard.adviceTargetNear', {
          metric,
          days: toNum(p.days),
          target: formatMetricNumber(toNum(p.target)),
          remaining: formatMetricNumber(toNum(p.remaining)),
          unit,
        });
      case 'target_off_track':
        return t('dashboard.adviceTargetOffTrack', {
          metric,
          remaining: formatMetricNumber(toNum(p.remaining)),
          target: formatMetricNumber(toNum(p.target)),
          unit,
        });
      case 'all_clear':
        return t('dashboard.adviceAllClear', { products: toNum(p.products) });
      case 'digest_off':
        return t('dashboard.adviceDigestOff', {
          product,
          time: String(p.digest_time ?? '09:00'),
          channels: toNum(p.channels),
        });
      case 'zero_cooldown':
        // 体检的机器码原样复用：同一件事在体检页、建议卡、日报建议段叫同一个名字。
        return t('dashboard.adviceZeroCooldown', {
          metric,
          alert: String(p.alert_name ?? metric),
        });
      case 'milestone_tier':
        return t('dashboard.adviceMilestoneTier', { metric });
      case 'target_value':
        return t('dashboard.adviceTargetValue', { metric });
      case 'compare_widget':
        return t('dashboard.adviceCompareWidget');
      case 'all_configured':
        return t('dashboard.adviceAllConfigured', { products: toNum(p.products) });
      default:
        // 未知 code 一律降级成「有一件事要看」而不是抛错——建议是增强项。
        return t('dashboard.adviceGeneric', { metric });
    }
  };

  // no_products：给一张引导卡，而不是空表。
  if (advice.code === 'no_products') {
    return (
      <div className="advice-body">
        <div className="advice-empty">
          <Typography.Text type="secondary">{t('dashboard.adviceNoProducts')}</Typography.Text>
          <Button type="link" icon={<ArrowRightOutlined />} onClick={onGoProducts}>
            {t('dashboard.adviceGoProducts')}
          </Button>
        </div>
      </div>
    );
  }

  // all_clear：正面结论的图钉样式，不可点击。
  // 正文可能是 all_clear（今天没有要修的问题）或更强的 all_configured（连进阶四步都做完了），
  // 两者都是正面结论，只是后者的句子更值得让用户看见一次。
  if (advice.code === 'all_clear') {
    const first = advice.advices.find(
      (a) => a.title_code === 'all_clear' || a.title_code === 'all_configured' || a.code === 'all_configured',
    );
    return (
      <div className="advice-body">
        <div className="advice-all-clear">
          <CheckCircleOutlined className="advice-all-clear-icon" />
          <Typography.Text>{titleOf(first || { title_code: 'all_clear', params: {}, path: '', priority: 0, code: '' })}</Typography.Text>
        </div>
      </div>
    );
  }

  const items = advice.advices || [];
  if (items.length === 0) {
    // 后端说 has_advice 却一条都没有：降级成 all_clear 的文案，不显示空表。
    return (
      <div className="advice-body">
        <div className="advice-all-clear">
          <CheckCircleOutlined className="advice-all-clear-icon" />
          <Typography.Text>{t('dashboard.adviceAllClearFallback')}</Typography.Text>
        </div>
      </div>
    );
  }

  return (
    <div className="advice-body">
      <ol className="advice-list">
        {items.map((item, idx) => {
          const isInlineAction = item.action === ADVICE_ACTION_ENABLE_DIGEST && Boolean(onEnableDigest);
          const clickable = isInlineAction || Boolean(item.path);
          const key = `${item.code}-${idx}`;
          const done = digestDone[key];

          // 已经点过并成功：这一行原地变成正面结论，同时保留结论里的「每天几点发给几个渠道」。
          if (isInlineAction && done) {
            return (
              <li key={key} className="advice-item">
                <div className="advice-row advice-row-done">
                  <CheckCircleOutlined className="advice-done-icon" />
                  <span className="advice-title">
                    {t('dashboard.adviceDigestEnabled', {
                      product: String(item.params?.product_name ?? item.product_name ?? ''),
                      time: done.digest_time,
                      channels: done.enabled + done.already_on,
                    })}
                  </span>
                </div>
              </li>
            );
          }

          const content = (
            <>
              <span className="advice-priority">{idx + 1}</span>
              <span className="advice-title">{titleOf(item)}</span>
              {isInlineAction && (
                // 行内动作给一个明确的小标签：读起来就知道「点这里会开」，而不是跳转。
                <span className="advice-action-label">
                  {pendingAction === key ? t('dashboard.adviceDigestEnabling') : t('dashboard.adviceDigestEnable')}
                </span>
              )}
              {clickable && !isInlineAction && <ArrowRightOutlined className="advice-arrow" />}
            </>
          );
          const handleClick = async () => {
            if (isInlineAction) {
              if (pendingAction === key) return; // 防连点：同一行只允许一次进行中的请求
              const productId = toNum(item.product_id ?? item.params?.product_id);
              if (!productId) return;
              setPendingAction(key);
              try {
                const outcome = await onEnableDigest!(productId);
                setDigestDone((prev) => ({ ...prev, [key]: outcome }));
              } finally {
                setPendingAction(null);
              }
              return;
            }
            onOpen(item.path);
          };
          return (
            <li key={key} className={`advice-item${clickable ? ' advice-item-clickable' : ''}`}>
              {clickable ? (
                <button type="button" className="advice-row" onClick={handleClick} disabled={pendingAction === key}>
                  {content}
                </button>
              ) : (
                <div className="advice-row">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      {advice.more > 0 && (
        <Typography.Text type="secondary" className="advice-more">
          {t('dashboard.adviceMore', { count: advice.more })}
        </Typography.Text>
      )}
    </div>
  );
};

export default AdviceCard;
