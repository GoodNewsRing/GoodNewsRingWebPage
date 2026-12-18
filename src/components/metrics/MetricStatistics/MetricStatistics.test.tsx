import { beforeEach, describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { setLanguage } from '../../../test/component-test-utils';
import MetricStatistics from './MetricStatistics';

vi.mock('../../StatisticsPanel', () => ({
  default: ({ title, statistics }: { title: string; statistics: Array<{ title: string; color: string }> }) => (
    <div data-testid="statistics">
      <span>{title}</span>
      {statistics.map((stat, index) => (
        <span key={index}>{`${stat.title}:${stat.color}`}</span>
      ))}
    </div>
  ),
}));

const metric = (name: string, extra: Record<string, unknown> = {}) => ({
  id: 1,
  name,
  value: 10,
  unit: '个',
  change: 1,
  changeType: 'increase' as const,
  ...extra,
});

describe('MetricStatistics', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('uses the default title and maps star metrics', () => {
    render(<MetricStatistics metrics={[metric('Stars')]} />);
    expect(screen.getByTestId('statistics')).toBeInTheDocument();
    expect(screen.getByText('Project Overview Statistics')).toBeInTheDocument();
    expect(screen.getByText('Stars:#f39c12')).toBeInTheDocument();
  });

  test('honours a custom title and class', () => {
    const { container } = render(
      <MetricStatistics metrics={[]} title="Custom" className="extra" />,
    );
    expect(screen.getByText('Custom')).toBeInTheDocument();
    expect(container.querySelector('.metric-statistics')).toHaveClass('extra');
  });

  test('maps forks, issues and pull requests', () => {
    const { container } = render(
      <MetricStatistics
        metrics={[metric('Forks'), metric('Issues'), metric('PRs')]}
      />,
    );
    expect(container.textContent).toContain('Forks:#3498db');
    expect(container.textContent).toContain('Issues:#e74c3c');
    expect(container.textContent).toContain('PRs:#2ecc71');
  });

  test('cycles default icons and colors by index', () => {
    const { container } = render(
      <MetricStatistics metrics={[metric('Custom A'), metric('Custom B')]} />,
    );
    // 第 0 个兜底色 #1890ff，第 1 个 #52c41a。
    expect(container.textContent).toContain('Custom A:#1890ff');
    expect(container.textContent).toContain('Custom B:#52c41a');
  });
});
