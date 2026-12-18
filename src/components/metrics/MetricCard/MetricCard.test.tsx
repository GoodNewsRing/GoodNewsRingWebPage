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
