import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatMetricNumber } from '../utils/numberFormat';
import './DashboardStoryCard.css';

/**
 * 今日战报的「一句话 + 展开明细」内容区。
 *
 * 为什么单独抽出来：这张卡是首页最上方的主叙述，文案规则与 Dashboard 的
 * 统计卡片完全不同（code → 本地化模板），放在 Dashboard.tsx 里会把那个
 * 已经 600 多行的文件继续撑大，也不好单独测。
 *
 * 后端只给 code + params（后端不硬编码中文），句子在这里按 i18n 渲染。
 * 任何未知 code 一律降级成「今天没有数据变化」，绝不抛错——战报是增强项。
 */

// reachedDateLabel 把达成时刻渲染成本地日期；空值或解析失败时返回空串，
// 由调用方走不带日期的模板（不编一个假日期）。
const reachedDateLabel = (raw?: string): string => {
  if (!raw) return '';
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
};

export interface TodayHighlight {
  code: 'new_record' | 'target_reached' | 'first_value' | string;
  product_id: number;
  product_name: string;
  metric_id?: number;
  metric_name: string;
  unit?: string;
  from: number;
  to: number;
  milestone?: number;
  at?: string;
}

export interface TodayStoryLine {
  code: string;
  params?: Record<string, unknown>;
  product_id: number;
  product_name: string;
  at?: string;
}

export interface TodayStory {
  code: 'no_products' | 'quiet' | 'updates_only' | 'highlights' | string;
  params?: Record<string, unknown>;
  lines: TodayStoryLine[];
  highlights: TodayHighlight[];
  generated_at?: string;
}

interface StoryCardContentProps {
  story: TodayStory;
  onGoProducts: () => void;
  onSeeBoard: () => void;
}

const toNum = (v: unknown, fallback = 0): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return fallback;
};

const DashboardStoryCardContent: React.FC<StoryCardContentProps> = ({ story, onGoProducts, onSeeBoard }) => {
  const { t, i18n } = useTranslation();

  const highlightText = (h: TodayHighlight): string => {
    const values = {
      product: h.product_name,
      metric: h.metric_name,
      unit: h.unit ? (i18n.language?.startsWith('zh') ? h.unit : ` ${h.unit}`) : '',
      from: formatMetricNumber(toNum(h.from)),
      to: formatMetricNumber(toNum(h.to)),
      milestone: formatMetricNumber(toNum(h.milestone)),
      target: formatMetricNumber(toNum(h.milestone)),
    };
    switch (h.code) {
      case 'new_record':
        // 3100 恰好落在整百档位上：「跨过 3100」还是它自己，读起来像同义反复。
        // 只有里程碑小于新值才提「跨过多少」。
        return toNum(h.milestone) > 0 && toNum(h.milestone) < toNum(h.to)
          ? t('dashboard.storyNewRecord', values)
          : t('dashboard.storyNewRecordExact', values);
      case 'target_reached':
        // 达成目标：条目标题说「首次完成目标」，把达成日补上——后端 at 是
        // 第一条越过目标的那条上报时刻，与动量卡/建议层同一个事实来源。
        // 没有 at（历史导入缺时刻）时退回不带日期的模板，绝不编日期。
        const date = reachedDateLabel(h.at);
        return date
          ? t('dashboard.storyTargetReachedWithDate', {
              ...values,
              target: formatMetricNumber(toNum(h.milestone)),
              date,
            })
          : t('dashboard.storyTargetReached', values);
      case 'first_value':
        return t('dashboard.storyFirstValue', values);
      default:
        return h.metric_name;
    }
  };

  const sentence = (): string => {
    const params = story.params || {};
    const products = toNum(params.products);
    const activeProducts = toNum(params.active_products);
    const updates = toNum(params.updates);
    const highlights = toNum(params.highlights, story.highlights?.length || 0);

    switch (story.code) {
      case 'no_products':
        return t('dashboard.storyNoProducts');
      case 'quiet':
        return t('dashboard.storyQuiet', { products });
      case 'updates_only':
        return t('dashboard.storyUpdatesOnly', { activeProducts, updates });
      case 'highlights': {
        const first = story.highlights?.[0];
        if (!first) return t('dashboard.storyNoChanges');
        const extra = highlights > 1 ? t('dashboard.storyHighlightJoin', { count: highlights - 1 }) : '';
        return t('dashboard.storyHighlights', {
          highlights,
          first: highlightText(first),
        }) + extra;
      }
      default:
        return t('dashboard.storyNoChanges');
    }
  };

  const renderLine = (line: TodayStoryLine, index: number) => {
    const p = line.params || {};
    const metric = String(p.metric ?? line.product_name);
    const unit = String(p.unit ?? '');
    const newValue = formatMetricNumber(toNum(p.new));
    const oldValue = formatMetricNumber(toNum(p.old));
    const eventType = String(p.event ?? '');
    const notified = p.notified === true;
    // 中文习惯数字与单位之间不留空格（「3,100单」），英文留一个空格（「3,100 orders」）。
    const unitLabel = unit ? (i18n.language?.startsWith('zh') ? unit : ` ${unit}`) : '';
    const values = { metric, unit: unitLabel, old: oldValue, new: newValue };
    const text = eventType === 'metric_decrease'
      ? t('dashboard.storyLineDecrease', values)
      : t('dashboard.storyLineIncrease', values);
    return (
      <li className="story-line" key={`${line.at || ''}-${index}`}>
        <span className="story-line-product">{line.product_name}</span>
        <span className="story-line-text">{text}</span>
        <span className={`story-line-flag ${notified ? 'sent' : 'unsent'}`}>
          {notified ? t('dashboard.storyLineNotified') : t('dashboard.storyLineNotNotified')}
        </span>
      </li>
    );
  };

  if (story.code === 'no_products') {
    return (
      <div className="story-empty">
        <p className="story-sentence">{sentence()}</p>
        <button type="button" className="story-link" onClick={onGoProducts}>
          {t('dashboard.storyGoProducts')}
        </button>
      </div>
    );
  }

  return (
    <div className="story-content">
      <p className="story-sentence">{sentence()}</p>
      {story.code === 'quiet' && (
        <button type="button" className="story-link" onClick={onSeeBoard}>
          {t('dashboard.storySeeBoard')}
        </button>
      )}
      {story.lines && story.lines.length > 0 && (
        <ul className="story-lines">
          {story.lines.map(renderLine)}
        </ul>
      )}
    </div>
  );
};

export default DashboardStoryCardContent;
