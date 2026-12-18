import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import GaugeChart from './GaugeChart';

const echartsState = vi.hoisted(() => ({ options: [] as any[] }));
vi.mock('echarts-for-react', () => ({
  default: ({ option }: { option: any }) => {
    echartsState.options.push(option);
    return <div data-testid="echarts" />;
  },
}));

describe('GaugeChart', () => {
  beforeEach(() => {
    echartsState.options.length = 0;
  });

  test('builds gauge option with defaults', () => {
    render(<GaugeChart title="Stars" value={42} />);
    expect(screen.getByTestId('echarts')).toBeInTheDocument();
    const option = echartsState.options.at(-1);
    expect(option.series[0].type).toBe('gauge');
    expect(option.series[0].max).toBe(200);
    expect(option.series[0].data).toEqual([{ value: 42, name: 'Stars' }]);
    expect(option.series[0].progress.itemStyle.color.colorStops[0].color).toBe('#667eea');
    expect(option.series[0].progress.itemStyle.color.colorStops[1].color).toBe('#667eea80');
    expect(option.tooltip.formatter).toContain('{c}');
  });

  test('honours custom max, unit, color, height', () => {
    const { container } = render(
      <GaugeChart title="Forks" value={10} max={100} unit="个" color="#f39c12" height={260} />,
    );
    const option = echartsState.options.at(-1);
    expect(option.series[0].max).toBe(100);
    expect(option.tooltip.formatter).toContain('个');
    expect(option.tooltip.borderColor).toBe('#f39c12');
    expect(option.series[0].pointer.itemStyle.color).toBe('#f39c12');
    expect(container.querySelector('.metric-chart-card')).toBeInTheDocument();
    expect(screen.getByTestId('echarts').getAttribute('style')).toBeNull();
  });

  test('axis label and detail formatters', () => {
    render(<GaugeChart title="T" value={1} unit="%" />);
    const series = echartsState.options.at(-1).series[0];
    expect(series.axisLabel.formatter(1500)).toBe('1.5k');
    expect(series.axisLabel.formatter(50)).toBe('50');
    expect(series.detail.formatter(5)).toBe('{value|5}{unit|%}');
  });
});
