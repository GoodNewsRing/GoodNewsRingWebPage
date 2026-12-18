import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MetricCard from './MetricCard';

describe('MetricCard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  test('renders the value with the unit and an increase indicator', () => {
    const { container } = render(
      <MetricCard id={1} name="Stars" value={100} unit="个" change={5} changeType="increase" />,
    );
    expect(screen.getByText('Stars')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(container.querySelector('.anticon-arrow-up')).toBeInTheDocument();
    expect(container.querySelector('.change-indicator')?.textContent).toBe('+5');
    expect(container.querySelector('.metric-card')).toHaveClass('increase');
  });

  test('renders a decrease indicator and negative change', () => {
    const { container } = render(
      <MetricCard id={1} name="Forks" value={3} unit="" change={-2} changeType="decrease" className="extra" />,
    );
    expect(container.querySelector('.anticon-arrow-down')).toBeInTheDocument();
    expect(container.querySelector('.change-indicator')?.textContent).toBe('-2');
    expect(container.querySelector('.metric-card')).toHaveClass('decrease');
    expect(container.querySelector('.metric-card')).toHaveClass('extra');
  });

  test('omits the indicator and prefix for zero change', () => {
    const { container } = render(
      <MetricCard id={1} name="Issues" value={0} unit="" change={0} changeType="increase" />,
    );
    expect(container.querySelector('.anticon-arrow-up')).toBeNull();
    expect(container.querySelector('.change-indicator')).toBeNull();
  });
});

// 目标值只在设了目标才展示；已达成时不显示「还差负数」。
describe('MetricCard target progress', () => {
  test('shows progress and remaining when a target is set', () => {
    const { container } = render(
      <MetricCard id={1} name="Stars" value={120} unit="个" change={5} changeType="increase"
        targetValue={200} progressPercent={60} remaining={80} />,
    );
    expect(container.querySelector('.metric-target')).toBeTruthy();
    expect(container.textContent).toContain('60%');
    expect(container.textContent).toContain('还差 80个');
  });

  test('says achieved instead of a negative remaining', () => {
    const { container } = render(
      <MetricCard id={1} name="Stars" value={220} unit="个" change={5} changeType="increase"
        targetValue={200} progressPercent={100} remaining={-20} />,
    );
    expect(container.textContent).toContain('已达成目标');
    expect(container.textContent).not.toContain('还差');
  });

  test('renders no target block when target is zero', () => {
    const { container } = render(
      <MetricCard id={1} name="Stars" value={3} unit="个" change={1} changeType="increase" targetValue={0} />,
    );
    expect(container.querySelector('.metric-target')).toBeNull();
  });
});
