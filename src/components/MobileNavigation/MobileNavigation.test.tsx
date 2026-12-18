import { describe, expect, test, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../../test/component-test-utils';
import MobileNavigation from './MobileNavigation';

describe('MobileNavigation', () => {
  test('renders the default items translated', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(<MobileNavigation activeKey="overview" onSelect={vi.fn()} />);
    expect(screen.getByText('概览')).toBeInTheDocument();
    expect(screen.getByText('上报')).toBeInTheDocument();
    expect(screen.getByText('JS')).toBeInTheDocument();
    expect(screen.getByText('Python')).toBeInTheDocument();
  });

  test('marks only the active item', async () => {
    await setLanguage('zh-CN');
    const { container } = renderWithI18n(
      <MobileNavigation activeKey="python" onSelect={vi.fn()} />,
    );
    const items = container.querySelectorAll('.mobile-nav-item');
    expect(items).toHaveLength(4);
    expect(items[3]).toHaveClass('active');
    expect(items[0]).not.toHaveClass('active');
  });

  test('falls back to the raw label when no translation exists', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(
      <MobileNavigation
        activeKey="custom"
        onSelect={vi.fn()}
        items={[{ key: 'custom', label: 'Custom tab', icon: <span /> }]}
      />,
    );
    expect(screen.getByText('Custom tab')).toBeInTheDocument();
  });

  test('missing translations fall back to the raw label', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(
      <MobileNavigation
        activeKey="ghost"
        onSelect={vi.fn()}
        items={[{ key: 'ghost', label: 'Ghost', icon: <span /> }]}
      />,
    );
    expect(screen.getByText('Ghost')).toBeInTheDocument();
  });

  test('renders nothing when given an empty item list', async () => {
    await setLanguage('zh-CN');
    const { container } = renderWithI18n(
      <MobileNavigation activeKey="" onSelect={vi.fn()} items={[]} />,
    );
    expect(container.querySelector('.mobile-navigation')).toBeInTheDocument();
    expect(container.querySelectorAll('.mobile-nav-item')).toHaveLength(0);
  });

  test('calls onSelect with the clicked key', async () => {
    await setLanguage('zh-CN');
    const onSelect = vi.fn();
    renderWithI18n(<MobileNavigation activeKey="overview" onSelect={onSelect} />);
    fireEvent.click(screen.getByText('上报'));
    fireEvent.click(screen.getByText('Python'));
    expect(onSelect).toHaveBeenNthCalledWith(1, 'report-metric');
    expect(onSelect).toHaveBeenNthCalledWith(2, 'python');
  });
});
