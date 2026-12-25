import React from 'react';

/**
 * 分享页上的走势折线：原生 SVG，不引图表库。
 *
 * 为什么不引库：分享页是对外链接，首屏加载直接影响别人对产品的第一印象；
 * 一条折线不值得多一个 100KB+ 的依赖，而且项目全局约束禁止引用外部 CDN。
 * 这里只需要六件事：把值域映射到高度、把日期映射到宽度、描线、填面积、
 * 端点标出最新值、没有点时给出占位。
 *
 * 数据契约来自后端：points 按 date 升序，值是「当天收盘值」，最后一个点
 * 一定等于卡片上的大数字。
 */

export interface SharePoint {
  date: string;
  value: number;
}

export interface TrendLineProps {
  points: SharePoint[];
  unit?: string;
  /** 坐标轴内外共用的一条说明，如「近 30 天」。 */
  caption?: string;
  /** 没有点时的占位文案，由页面按 i18n 传入。 */
  emptyText: string;
}

const W = 260;
const H = 72;
const PAD_X = 6;
const PAD_Y = 10;

/** 只保留月-日，x 轴标签太挤时也还读得懂。 */
const shortDate = (date: string): string => (date.length >= 10 ? date.slice(5) : date);

const TrendLine: React.FC<TrendLineProps> = ({ points, unit, caption, emptyText }) => {
  // 少于 2 个点连不成趋势：一个点画成线会让人误以为「平的」。
  if (!points || points.length < 2) {
    return <div className="share-trend-empty">{emptyText}</div>;
  }

  const values = points.map((p) => (Number.isFinite(p.value) ? p.value : 0));
  const min = Math.min(...values);
  const max = Math.max(...values);
  // 全部相等时（max == min）除数会是 0：把线画在垂直正中，这是「持平」的正确表达。
  const range = max - min;

  // x 轴按「真实天数」映射而不是按序号等距：后端只给有上报的日期，
  // 中间若有空档，按序号画会把空档压扁，让一段缺数据看起来像「持平」——
  // 那是编造。按天数映射，缺的那几天会如实留白。
  const dayOf = (date: string): number => {
    const t = Date.parse(`${date}T00:00:00`);
    return Number.isFinite(t) ? Math.floor(t / 86400000) : NaN;
  };
  const dayNums = points.map((p) => dayOf(p.date));
  const spanDays = dayNums[dayNums.length - 1] - dayNums[0];
  const span = points.length - 1;

  const x = (i: number) => {
    const ratio = Number.isFinite(spanDays) && spanDays > 0
      ? (dayNums[i] - dayNums[0]) / spanDays
      : i / span;
    return PAD_X + ratio * (W - PAD_X * 2);
  };
  const y = (v: number) => (range === 0
    ? H / 2
    : H - PAD_Y - ((v - min) / range) * (H - PAD_Y * 2));

  const coords = values.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`);
  const linePath = `M${coords.join(' L')}`;
  // 面积填充用同一条线加底边闭合。
  const areaPath = `${linePath} L${x(span).toFixed(2)},${H} L${x(0).toFixed(2)},${H} Z`;
  const lastValue = values[values.length - 1];
  const rising = lastValue >= values[0];

  return (
    <div className="share-trend">
      <svg
        className="share-trend-svg"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={caption || emptyText}
      >
        <path className="share-trend-area" d={areaPath} />
        <path className={`share-trend-line ${rising ? 'trend-up' : 'trend-down'}`} d={linePath} />
        {/* 最新一点画个圈，让人一眼看到「现在在哪」。 */}
        <circle
          className={`share-trend-dot ${rising ? 'trend-up' : 'trend-down'}`}
          cx={x(span)}
          cy={y(lastValue)}
          r={3}
        />
      </svg>
      <div className="share-trend-axis">
        <span>{shortDate(points[0].date)}</span>
        <span className="share-trend-last">
          {lastValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          {unit ? ` ${unit}` : ''}
        </span>
        <span>{shortDate(points[points.length - 1].date)}</span>
      </div>
    </div>
  );
};

export default TrendLine;
