import React, { useEffect, useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Empty, Spin, Typography } from 'antd';
import { API_URL } from '../config/api';
import { formatMetricNumber } from '../utils/numberFormat';
import './DashboardWidget.css';

const { Text } = Typography;

/** 看板卡片可选的图表类型，与后端 DashboardWidgetType 对齐。 */
export type WidgetType = 'line' | 'bar' | 'gauge' | 'pie' | 'stat' | 'area' | 'heatmap' | 'events';

export interface DashboardWidgetModel {
  id: number;
  user_id: number;
  type: WidgetType;
  title: string;
  /** 后端存 JSON 字符串，前端读进来后解析 */
  metric_ids: string;
  span: number;
  order: number;
  height: number;
  time_range: number;
  color: string;
  /** 阈值：值越过它时用 threshold_color（只在 stat / gauge 生效） */
  threshold_value?: number;
  threshold_direction?: 'above' | 'below' | '';
  threshold_color?: string;
}

export interface WidgetMetricOption {
  id: number;
  name: string;
  unit: string;
  product_id: number;
  product_name: string;
  target_value?: number;
}

interface ReportPoint {
  value: number;
  created_at: string;
}

interface DashboardWidgetProps {
  widget: DashboardWidgetModel;
  /** 可选指标全集（用于解析 metric_ids 得到名称/单位与拉历史） */
  metricOptions: WidgetMetricOption[];
  /** events 卡片用：最近事件 */
  events?: Array<{ id: number; product_id: number; title: string; event_type: string; created_at: string }>;
}

/** 每种图表类型的默认颜色，用户没指定色值时才用。 */
const TYPE_COLORS: Record<WidgetType, string> = {
  line: '#1677ff',
  area: '#722ed1',
  bar: '#fa8c16',
  pie: '#13c2c2',
  gauge: '#52c41a',
  stat: '#eb2f96',
  heatmap: '#2f54eb',
  events: '#8c8c8c',
};

/** 解析后端存的 metric_ids（可能是 JSON 数组字符串，也可能是空串）。 */
export const parseMetricIDs = (raw: string): number[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number).filter((n) => !Number.isNaN(n)) : [];
  } catch {
    return [];
  }
};

/**
 * 读主题变量。
 *
 * 只在「变量值真的适配当前卡片底色」时才用：首页看板卡片是白底，而主题变量
 * 在未切换主题时可能是深色值（白字），直接套用会出现白字白底、刻度数字
 * 完全看不见。返回前判断亮度，太浅就回退到浅色主题可读的深灰。
 */
const themeVar = (name: string, fallback: string): string => {
  if (typeof window === 'undefined') return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!raw) return fallback;
  // 白色系（白名单或 alpha 很高的白）在浅色卡片上都不可读
  const lightish = /rgb\(\s*2[0-9]{2}/.test(raw) || /rgba\(\s*255/.test(raw) || raw.toLowerCase() === '#fff' || raw.toLowerCase() === '#ffffff';
  return lightish ? fallback : raw;
};

const baseChartOption = () => ({
  animationDuration: 400,
  // containLabel: true 让 ECharts 把轴标签计入边距，否则刻度文字会被画布裁掉
  // （表现为「坐标轴有刻度线但没有数字」）。
  grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
  textStyle: { fontFamily: 'inherit' },
});

/** 「1/2」「912」这种紧凑短日期标签。 */
const shortDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

/**
 * 看板上的单张卡片。
 *
 * 图表统一用 ECharts 直接渲染而不复用 MetricChart/BarChart 等组件：
 * 那些组件自带 Card 外壳、标题与固定的 300px 高度，套进看板会两层卡片、
 * 高度也对不上；这里需要「填满父容器」的裸图表。
 */
const DashboardWidget: React.FC<DashboardWidgetProps> = ({ widget, metricOptions, events }) => {
  const metricIDs = useMemo(() => parseMetricIDs(widget.metric_ids), [widget.metric_ids]);
  const metrics = useMemo(
    () => metricIDs.map((id) => metricOptions.find((m) => m.id === id)).filter(Boolean) as WidgetMetricOption[],
    [metricIDs, metricOptions],
  );
  const baseColor = widget.color || TYPE_COLORS[widget.type] || '#1677ff';

  /** 阈值命中时返回警示色，否则用主题色。只在 stat / gauge 用。 */
  const resolveColor = (value: number): string => {
    const t = widget.threshold_value || 0;
    const dir = widget.threshold_direction || '';
    if (!t || !dir) return baseColor;
    const hit = dir === 'above' ? value > t : value < t;
    return hit ? (widget.threshold_color || '#cf1322') : baseColor;
  };

  const [histories, setHistories] = useState<Record<number, ReportPoint[]>>({});
  const [loading, setLoading] = useState(false);

  // stat / gauge 也要拉历史：它们展示的「当前值」与变化量都取自最近两次上报，
  // 只有 events 卡片完全不依赖指标历史。
  const needsHistory = widget.type !== 'events';

  useEffect(() => {
    if (!needsHistory || metrics.length === 0) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const token = localStorage.getItem('token');
      const next: Record<number, ReportPoint[]> = {};
      await Promise.all(
        metrics.map(async (m) => {
          try {
            const res = await fetch(
              `${API_URL}/metrics/${m.id}/history?days=${widget.time_range || 30}`,
              { headers: { Authorization: `Bearer ${token}` } },
            );
            if (!res.ok) return;
            const data = await res.json();
            next[m.id] = (data.history || []).map((r: { value: number; created_at: string }) => ({
              value: r.value,
              created_at: r.created_at,
            }));
          } catch {
            // 单个指标失败不影响其它卡片
          }
        }),
      );
      if (!cancelled) {
        setHistories(next);
        setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
    // widget.time_range 变化要重新拉；metrics 引用每次渲染都新，用 ids 做依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsHistory, metricIDs.join(','), widget.time_range]);

  const latestOf = (id: number): number => {
    const h = histories[id] || [];
    return h.length ? h[h.length - 1].value : 0;
  };
  const changeOf = (id: number): number => {
    const h = histories[id] || [];
    if (h.length < 2) return 0;
    return h[h.length - 1].value - h[h.length - 2].value;
  };

  // ---------- 图表 option 构造 ----------
  const axisTheme = () => ({
    axisLine: { show: true, lineStyle: { color: themeVar('--theme-border-primary', '#d9d9d9') } },
    axisTick: { show: true, lineStyle: { color: themeVar('--theme-border-primary', '#d9d9d9') } },
    // 刻度标签必须显式给颜色：ECharts 默认深灰在部分主题下会被卡片底色吞掉，
    // 之前 y 轴看起来「没有刻度」就是这个原因。
    axisLabel: { show: true, color: themeVar('--theme-text-secondary', '#595959'), fontSize: 11 },
    splitLine: { lineStyle: { color: themeVar('--theme-border-primary', '#f0f0f0') } },
  });

  const lineOption = (area: boolean) => {
    const first = metrics[0];
    const points = (histories[first?.id] || []);
    return {
      ...baseChartOption(),
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: points.map((p) => shortDate(p.created_at)),
        ...axisTheme(),
      },
      yAxis: { type: 'value', name: first?.unit || '', ...axisTheme() },
      series: [{
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: points.map((p) => p.value),
        lineStyle: { color: baseColor, width: 2 },
        itemStyle: { color: baseColor },
        areaStyle: area ? { opacity: 0.18, color: baseColor } : undefined,
      }],
    };
  };

  const barOption = () => ({
    ...baseChartOption(),
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: metrics.map((m) => m.name),
      ...axisTheme(),
    },
    yAxis: { type: 'value', ...axisTheme() },
    series: [{
      type: 'bar',
      barMaxWidth: 48,
      data: metrics.map((m, i) => ({
        value: latestOf(m.id),
        itemStyle: { color: i === 0 ? baseColor : undefined },
      })),
      itemStyle: { color: baseColor, borderRadius: [4, 4, 0, 0] },
      label: { show: metrics.length <= 4, position: 'top', color: themeVar('--theme-text-secondary', '#64748b'), fontSize: 11 },
    }],
  });

  const pieOption = () => ({
    ...baseChartOption(),
    grid: undefined,
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: themeVar('--theme-text-secondary', '#64748b'), fontSize: 11 } },
    series: [{
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '46%'],
      data: metrics.map((m) => ({ name: m.name, value: latestOf(m.id) })),
      label: { show: false },
      itemStyle: { borderRadius: 4 },
    }],
  });

  const gaugeOption = () => {
    const m = metrics[0];
    const value = latestOf(m?.id ?? 0);
    const max = m?.target_value && m.target_value > 0 ? m.target_value * 1.2 : Math.max(value * 1.4, 1);
    const gaugeColor = resolveColor(value);
    return {
      ...baseChartOption(),
      grid: undefined,
      series: [{
        type: 'gauge',
        min: 0,
        max,
        splitNumber: 4,
        center: ['50%', '58%'],
        radius: '92%',
        axisLine: { lineStyle: { width: 10, color: [[1, themeVar('--theme-border-primary', '#e5e7eb')]] } },
        axisLabel: { color: themeVar('--theme-text-secondary', '#64748b'), fontSize: 10 },
        axisTick: { show: false },
        splitLine: { length: 6, lineStyle: { color: themeVar('--theme-border-primary', '#e5e7eb') } },
        pointer: { width: 4, itemStyle: { color: gaugeColor } },
        detail: {
          valueAnimation: true,
          formatter: (v: number) => `${formatMetricNumber(v)}${m?.unit || ''}`,
          color: themeVar('--theme-text-primary', '#1f2937'),
          fontSize: 16,
          offsetCenter: [0, '72%'],
        },
        title: { show: false },
        data: [{ value, itemStyle: { color: gaugeColor } }],
        progress: { show: true, width: 10, itemStyle: { color: gaugeColor } },
      }],
    };
  };

  // 热力图：指标 × (最近 N 个时间段的平均变化强度)
  const heatmapOption = () => {
    // 把各指标历史按「最近 24 个桶」重采样成变化强度
    const buckets = 24;
    const data: [number, number, number][] = [];
    const xLabels: string[] = [];
    const first = metrics[0];
    const pts = histories[first?.id] || [];
    for (let i = 0; i < buckets; i++) {
      if (pts.length) {
        const idx = Math.floor((i / buckets) * pts.length);
        xLabels.push(shortDate(pts[idx]?.created_at || ''));
      }
    }
    metrics.forEach((m, yi) => {
      const h = histories[m.id] || [];
      for (let i = 0; i < buckets; i++) {
        const idx = Math.floor((i / buckets) * h.length);
        const cur = h[idx]?.value ?? 0;
        const prev = h[Math.max(0, idx - 1)]?.value ?? cur;
        data.push([i, yi, Math.abs(cur - prev)]);
      }
    });
    return {
      ...baseChartOption(),
      grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
      tooltip: { position: 'top' },
      xAxis: { type: 'category', data: xLabels.length ? xLabels : undefined, ...axisTheme() },
      yAxis: { type: 'category', data: metrics.map((m) => m.name), ...axisTheme() },
      visualMap: {
        min: 0,
        max: 1,
        calculable: false,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
        inRange: { color: ['#f5f5f5', baseColor] },
        textStyle: { color: themeVar('--theme-text-secondary', '#64748b'), fontSize: 10 },
      },
      series: [{
        type: 'heatmap',
        data,
        itemStyle: { borderRadius: 2 },
        emphasis: { itemStyle: { shadowBlur: 6, shadowColor: 'rgba(0,0,0,0.2)' } },
      }],
    };
  };

  // ---------- 渲染 ----------
  const renderBody = () => {
    if (widget.type === 'events') {
      const list = (events || []).slice(0, 8);
      if (list.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无事件" />;
      return (
        <div className="widget-events">
          {list.map((e) => (
            <div className="widget-event-row" key={e.id}>
              <span className={`widget-event-dot ${e.event_type === 'metric_increase' ? 'up' : ''}`} />
              <Text ellipsis className="widget-event-title">{e.title}</Text>
              <Text type="secondary" className="widget-event-time">{shortDate(e.created_at)}</Text>
            </div>
          ))}
        </div>
      );
    }

    if (metrics.length === 0) {
      return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="未选择指标" />;
    }

    if (widget.type === 'stat') {
      const m = metrics[0];
      const value = latestOf(m.id);
      const change = changeOf(m.id);
      const statColor = resolveColor(value);
      return (
        <div className="widget-stat">
          <div className="widget-stat-value" style={{ color: statColor }}>
            {formatMetricNumber(value)}
            <span className="widget-stat-unit">{m.unit}</span>
          </div>
          <div className="widget-stat-meta">
            <span className={`widget-stat-change ${change >= 0 ? 'up' : 'down'}`}>
              {change >= 0 ? '+' : ''}{formatMetricNumber(change)}
            </span>
            <Text type="secondary" className="widget-stat-source">
              {m.product_name} · {m.name}
            </Text>
          </div>
        </div>
      );
    }

    if (loading) {
      return <div className="widget-loading"><Spin size="small" /></div>;
    }

    const option =
      widget.type === 'line' ? lineOption(false)
        : widget.type === 'area' ? lineOption(true)
          : widget.type === 'bar' ? barOption()
            : widget.type === 'pie' ? pieOption()
              : widget.type === 'gauge' ? gaugeOption()
                : heatmapOption();

    return (
      <ReactECharts
        option={option}
        style={{ height: '100%', width: '100%' }}
        opts={{ renderer: 'canvas' }}
        notMerge
        lazyUpdate
      />
    );
  };

  return <div className="dashboard-widget-body">{renderBody()}</div>;
};

export default DashboardWidget;
