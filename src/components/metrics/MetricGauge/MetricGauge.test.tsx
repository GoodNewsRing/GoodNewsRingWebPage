import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import MetricGauge from './MetricGauge';

vi.mock('../../GaugeChart', () => ({
  default: ({ title, value, max, unit, color }: { title: string; value: number; max: number; unit: string; color: string }) => (
    <div data-testid="gauge">
      <span>{title}</span>
      <span>{`max=${max}`}</span>
      <span>{`color=${color}`}</span>
      <span>{`value=${value}`}</span>
      <span>{`unit=${unit}`}</span>
    </div>
  ),
}));

describe('MetricGauge', () => {
  test('uses the star scale for star metrics', () => {
    render(<MetricGauge id={1} name="Stars" value={100} unit="个" />);
    expect(screen.getByText('Stars Monitor')).toBeInTheDocument();
    expect(screen.getByText('max=200')).toBeInTheDocument();
    expect(screen.getByText('color=#f39c12')).toBeInTheDocument();
  });

  test('scales the max with the value when it exceeds the floor', () => {
    render(<MetricGauge id={1} name="Stars" value={400} unit="个" />);
    expect(screen.getByText('max=600')).toBeInTheDocument();
  });

  test('handles forks, issues and pull requests', () => {
    const { container } = render(<MetricGauge id={1} name="Forks" value={10} unit="个" />);
    expect(container.textContent).toContain('color=#3498db');
    expect(container.textContent).toContain('max=100');
  });

  test('handles issues with its own color', () => {
    const { container } = render(<MetricGauge id={1} name="Issues" value={10} unit="个" />);
    expect(container.textContent).toContain('color=#e74c3c');
    expect(container.textContent).toContain('max=50');
  });

  test('handles pull requests with its own color', () => {
    const { container } = render(<MetricGauge id={1} name="PRs" value={10} unit="个" />);
    expect(container.textContent).toContain('color=#2ecc71');
    expect(container.textContent).toContain('max=50');
  });

  test('cycles default colors by id for other metrics', () => {
    const { container } = render(<MetricGauge id={6} name="Custom" value={10} unit="m" className="extra" />);
    // id % 5 === 1 => colors[1]。
    expect(container.textContent).toContain('color=#52c41a');
    expect(container.textContent).toContain('max=100');
    expect(container.querySelector('.metric-gauge')).toHaveClass('extra');
  });

  test('matches lowercase star names too', () => {
    const { container } = render(<MetricGauge id={2} name="my-star-count" value={5} unit="" />);
    expect(container.textContent).toContain('color=#f39c12');
  });
});
