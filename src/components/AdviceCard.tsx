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

const AdviceCard: React.FC<Props> = ({ advice, onOpen, onGoProducts }) => {
  const { t, i18n } = useTranslation();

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
    switch (item.title_code) {
      case 'broken_channel':
        return t('dashboard.adviceChannelBroken', { product });
      case 'untested_channel':
        return t('dashboard.adviceChannelUntested', { product });
      case 'no_alerts':
        return t('dashboard.adviceNoAlerts', { metric });
      case 'repo_without_metric':
        return t('dashboard.adviceRepoWithoutMetric', { product });
      case 'stale_metric':
        return t('dashboard.adviceStaleMetric', { metric });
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
  if (advice.code === 'all_clear') {
    const first = advice.advices.find((a) => a.title_code === 'all_clear');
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
          const clickable = Boolean(item.path);
          const content = (
            <>
              <span className="advice-priority">{idx + 1}</span>
              <span className="advice-title">{titleOf(item)}</span>
              {clickable && <ArrowRightOutlined className="advice-arrow" />}
            </>
          );
          return (
            <li key={`${item.code}-${idx}`} className={`advice-item${clickable ? ' advice-item-clickable' : ''}`}>
              {clickable ? (
                <button type="button" className="advice-row" onClick={() => onOpen(item.path)}>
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
