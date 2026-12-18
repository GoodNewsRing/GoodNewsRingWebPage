import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import BarChart from './BarChart';

// echarts 在 jsdom 下无法初始化 canvas，这里用记录 option 的桩代替。
const echartsState = vi.hoisted(() => ({ options: [] as any[] }));
vi.mock('echarts-for-react', () => ({
  default: ({ option }: { option: any }) => {
    echartsState.options.push(option);
    return <div data-testid="echarts" />;
  },
}));

describe('BarChart', () => {
  beforeEach(() => {
    echartsState.options.length = 0;
  });
  afterEach(() => vi.restoreAllMocks());

  test('renders inside a card and passes a vertical bar option', () => {
    const { container } = render(
      <BarChart title="Stars" data={[{ name: 'A', value: 10, color: '#f00' }]} />,
    );
    expect(container.querySelector('.metric-chart-card')).toBeInTheDocument();
    expect(screen.getByTestId('echarts')).toBeInTheDocument();
    const option = echartsState.options.at(-1);
    expect(option.title.text).toBe('Stars');
    expect(option.xAxis.type).toBe('category');
    expect(option.xAxis.data).toEqual(['A']);
    expect(option.series[0].data[0].itemStyle.color.colorStops[0].color).toBe('#f00');
    expect(option.series[0].data[0].itemStyle.borderRadius).toEqual([4, 4, 0, 0]);
  });

  test('renders horizontally with bars and value axis swapped', () => {
    render(
      <BarChart
        title="Forks"
        horizontal
        height={200}
        data={[{ name: 'A', value: 1 }]}
      />,
    );
    const option = echartsState.options.at(-1);
    expect(option.xAxis.type).toBe('value');
    expect(option.xAxis.data).toBeUndefined();
    expect(option.yAxis.type).toBe('category');
    expect(option.yAxis.data).toEqual(['A']);
    expect(option.series[0].data[0].itemStyle.borderRadius).toEqual([0, 4, 4, 0]);
    expect(option.series[0].data[0].itemStyle.color.colorStops[0].color).toBe('#667eea');
  });

  test('uses default demo data for an empty array', () => {
    render(<BarChart title="Demo" data={[]} />);
    const option = echartsState.options.at(-1);
    expect(option.xAxis.data).toEqual([
      'GitHub Stars',
      'GitHub Forks',
      'Issues',
      'Pull Requests',
    ]);
    expect(option.series[0].data).toHaveLength(4);
  });

  test('y-axis label formatter shortens thousands', () => {
    render(<BarChart title="T" data={[{ name: 'A', value: 5 }]} />);
    const option = echartsState.options.at(-1);
    expect(option.yAxis.axisLabel.formatter(1500)).toBe('1.5k');
    expect(option.yAxis.axisLabel.formatter(999)).toBe('999');
    expect(option.series[0].animationDelay(3)).toBe(300);
  });
});
