import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MetricChart from './MetricChart';

const echartsState = vi.hoisted(() => ({ options: [] as any[] }));
vi.mock('echarts-for-react', () => ({
  default: ({ option }: { option: any }) => {
    echartsState.options.push(option);
    return <div data-testid="echarts" />;
  },
}));

const isoDaysAgo = (daysAgo: number) => {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString();
};

describe('MetricChart', () => {
  beforeEach(() => {
    echartsState.options.length = 0;
  });

  test('renders the given data with smart labels and title', () => {
    const data = [
      { date: isoDaysAgo(6), value: 1 },
      { date: isoDaysAgo(0), value: 2 },
    ];
    render(<MetricChart title="Stars" data={data} unit="个" color="#abc123" />);
    expect(screen.getByTestId('echarts')).toBeInTheDocument();
    const option = echartsState.options.at(-1);
    expect(option.title.text).toBe('Stars');
    expect(option.xAxis.data).toHaveLength(2);
    expect(option.series[0].data).toEqual([1, 2]);
    expect(option.series[0].lineStyle.color).toBe('#abc123');
    expect(option.series[0].areaStyle.color.colorStops[0].color).toBe('#abc12355');
    expect(option.series[0].areaStyle.color.colorStops[1].color).toBe('#abc12312');
    expect(option.xAxis.axisLabel.rotate).toBe(0);
    expect(option.xAxis.axisLabel.interval).toBe(0);
  });

  test('grays out empty data into seven zero points', () => {
    render(<MetricChart title="T" data={[]} />);
    const option = echartsState.options.at(-1);
    expect(option.series[0].data).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(option.xAxis.data).toHaveLength(7);
  });

  test('rotates and auto-intervals labels for many points', () => {
    const data = Array.from({ length: 25 }, (_, index) => ({
      date: isoDaysAgo(30 - index),
      value: index,
    }));
    render(<MetricChart title="T" data={data} />);
    const option = echartsState.options.at(-1);
    expect(option.xAxis.axisLabel.rotate).toBe(45);
    expect(option.xAxis.axisLabel.interval).toBe('auto');
    // 跨度在 30 天内，标签为月/日。
    expect(option.xAxis.data[0]).toMatch(/\d{1,2}\/\d{1,2}/);
  });

  test('uses year/month labels when the range exceeds 30 days', () => {
    render(
      <MetricChart
        title="T"
        data={[{ date: isoDaysAgo(90), value: 1 }, { date: isoDaysAgo(0), value: 2 }]}
      />,
    );
    const option = echartsState.options.at(-1);
    expect(option.xAxis.data[0]).toMatch(/\d{4}\/\d{1,2}/);
  });

  // 2 小时内与 1 天内都按「时:分」展示：精确到 10 分钟/整点会让相邻点出现
  // 重复标签（5 分钟一次的拉取指标整排显示同一个 HH:00）。
  test('uses HH:mm within two hours', () => {
    const now = new Date();
    const earlier = new Date(now.getTime() - 90 * 60 * 1000);
    render(
      <MetricChart
        title="T"
        data={[{ date: earlier.toISOString(), value: 1 }, { date: now.toISOString(), value: 2 }]}
      />,
    );
    const option = echartsState.options.at(-1);
    for (const label of option.xAxis.data) {
      expect(label).toMatch(/^\d{2}:\d{2}$/);
    }
  });

  test('uses HH:mm within one day', () => {
    const now = new Date();
    const earlier = new Date(now.getTime() - 20 * 60 * 60 * 1000);
    render(
      <MetricChart
        title="T"
        data={[{ date: earlier.toISOString(), value: 1 }, { date: now.toISOString(), value: 2 }]}
      />,
    );
    const option = echartsState.options.at(-1);
    for (const label of option.xAxis.data) {
      expect(label).toMatch(/\d{2}:\d{2}/);
    }
  });

  test('compresses within-hour timestamps to HH:mm', () => {
    const now = new Date();
    const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);
    render(
      <MetricChart
        title="T"
        data={[{ date: tenMinutesAgo.toISOString(), value: 1 }, { date: now.toISOString(), value: 2 }]}
      />,
    );
    const option = echartsState.options.at(-1);
    for (const label of option.xAxis.data) {
      expect(label).toMatch(/^\d{2}:\d{2}$/);
    }
  });

  test('tooltip formatter includes axis value, title and unit', () => {
    render(<MetricChart title="Stars" data={[{ date: isoDaysAgo(0), value: 5 }]} unit="个" />);
    const option = echartsState.options.at(-1);
    expect(option.tooltip.formatter([{ axisValue: 'x', value: 5 }])).toBe('x<br/>Stars: 5个');
  });

  test('y-axis formatter shortens large numbers by 万 / 亿', () => {
    render(<MetricChart title="T" data={[{ date: isoDaysAgo(0), value: 1 }]} />);
    const option = echartsState.options.at(-1);
    const fmt = option.yAxis.axisLabel.formatter;
    // 下载量级（8 亿）不再显示成 834046.0k。
    expect(fmt(834046492)).toBe('8.34亿');
    expect(fmt(12345)).toBe('1.2万');
    expect(fmt(12)).toBe('12');
    expect(fmt(0)).toBe('0');
  });

  test('reads theme css variables when present', () => {
    document.documentElement.style.setProperty('--theme-text-primary', '#111111');
    document.documentElement.style.setProperty('--theme-border-primary', '#222222');
    render(<MetricChart title="T" data={[{ date: isoDaysAgo(0), value: 1 }]} />);
    const option = echartsState.options.at(-1);
    expect(option.title.textStyle.color).toBe('#111111');
    expect(option.xAxis.axisLine.lineStyle.color).toBe('#222222');
    document.documentElement.style.removeProperty('--theme-text-primary');
    document.documentElement.style.removeProperty('--theme-border-primary');
  });

  test('falls back to defaults when css variables are missing', () => {
    render(<MetricChart title="T" data={[{ date: isoDaysAgo(0), value: 1 }]} />);
    const option = echartsState.options.at(-1);
    expect(option.title.textStyle.color).toBe('#e5e7eb');
    expect(option.yAxis.axisLabel.color).toBe('#94a3b8');
  });
});
