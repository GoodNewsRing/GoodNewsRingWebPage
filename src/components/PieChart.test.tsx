import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PieChart from './PieChart';

const echartsState = vi.hoisted(() => ({ options: [] as any[] }));
vi.mock('echarts-for-react', () => ({
  default: ({ option }: { option: any }) => {
    echartsState.options.push(option);
    return <div data-testid="echarts" />;
  },
}));

describe('PieChart', () => {
  beforeEach(() => {
    echartsState.options.length = 0;
  });

  test('maps the given data with explicit colors', () => {
    render(
      <PieChart
        title="Distribution"
        data={[
          { name: 'A', value: 3, color: '#123456' },
          { name: 'B', value: 2 },
        ]}
      />,
    );
    expect(screen.getByTestId('echarts')).toBeInTheDocument();
    const option = echartsState.options.at(-1);
    expect(option.series[0].type).toBe('pie');
    expect(option.series[0].data).toEqual([
      { name: 'A', value: 3, itemStyle: { color: '#123456' } },
      { name: 'B', value: 2, itemStyle: { color: '#667eea' } },
    ]);
  });

  test('falls back to demo data when empty', () => {
    render(<PieChart title="Demo" data={[]} />);
    const option = echartsState.options.at(-1);
    expect(option.series[0].data.map((d: any) => d.name)).toEqual([
      'GitHub Stars',
      'GitHub Forks',
      'Issues',
      'Pull Requests',
    ]);
  });

  test('random animation delay stays within bounds', () => {
    render(<PieChart title="T" data={[{ name: 'A', value: 1 }]} />);
    const delay = echartsState.options.at(-1).series[0].animationDelay;
    const spies = Array.from({ length: 5 }, () => delay(0));
    for (const v of spies) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(200);
    }
  });
});
