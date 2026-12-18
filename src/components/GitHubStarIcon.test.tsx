import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import GitHubStarIcon from './GitHubStarIcon';

describe('GitHubStarIcon', () => {
  test('renders the formatted count and default medium size', () => {
    const { container } = render(<GitHubStarIcon count={12345} />);
    expect(screen.getByText((12345).toLocaleString())).toBeInTheDocument();
    expect(container.querySelector('.github-star-icon')).toHaveClass('medium');
  });

  test('applies size and extra class names', () => {
    const { container } = render(<GitHubStarIcon count={7} size="large" className="extra" />);
    const root = container.querySelector('.github-star-icon')!;
    expect(root).toHaveClass('large');
    expect(root).toHaveClass('extra');
  });

  test('renders zero count', () => {
    render(<GitHubStarIcon count={0} />);
    expect(screen.getByText('0')).toBeInTheDocument();
  });
});
