import { beforeEach, describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import StatisticsPanel from './StatisticsPanel';

describe('StatisticsPanel', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('renders every statistic and the total', () => {
    renderWithI18n(
      <StatisticsPanel
        title="Overview"
        statistics={[
          { title: 'Stars', value: 100, unit: '个', icon: <span data-testid="icon" />, color: '#f39c12' },
          { title: 'Forks', value: 40 },
        ]}
      />,
    );
    expect(screen.getByText('Overview')).toBeInTheDocument();
    expect(screen.getByText('Stars')).toBeInTheDocument();
    expect(screen.getByText('Forks')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText(/总计: 140 项指标/)).toBeInTheDocument();
    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });

  test('renders an empty panel with total zero', () => {
    renderWithI18n(<StatisticsPanel title="Empty" statistics={[]} />);
    expect(screen.getByText(/总计: 0 项指标/)).toBeInTheDocument();
  });

  test('shows increase indicators and change text', () => {
    const { container } = renderWithI18n(
      <StatisticsPanel
        title="T"
        statistics={[{ title: 'Stars', value: 10, change: 5, changeType: 'increase' }]}
      />,
    );
    expect(container.querySelector('.anticon-arrow-up')).toBeInTheDocument();
    expect(container.textContent).toContain('+5');
  });

  test('shows decrease indicators and change text', () => {
    const { container } = renderWithI18n(
      <StatisticsPanel
        title="T"
        statistics={[{ title: 'Forks', value: -10, change: -2, changeType: 'decrease' }]}
      />,
    );
    expect(container.querySelector('.anticon-arrow-down')).toBeInTheDocument();
    expect(container.textContent).toContain('-2');
  });

  test('hides change decoration when change is zero or undefined', () => {
    const { container } = renderWithI18n(
      <StatisticsPanel
        title="T"
        statistics={[
          { title: 'A', value: 1, change: 0, changeType: 'increase' },
          { title: 'B', value: 1 },
        ]}
      />,
    );
    expect(container.querySelector('.anticon-arrow-up')).toBeNull();
    expect(container.querySelector('.anticon-arrow-down')).toBeNull();
  });

  test('renders in English', async () => {
    await setLanguage('en-US');
    renderWithI18n(<StatisticsPanel title="T" statistics={[{ title: 'A', value: 3 }]} />);
    expect(screen.getByText(/Total: 3/)).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
