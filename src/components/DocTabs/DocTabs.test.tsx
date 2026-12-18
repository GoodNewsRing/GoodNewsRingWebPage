import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../../test/component-test-utils';
import DocTabs from './DocTabs';

const items = [
  { key: 'overview', label: 'Overview', children: <div>overview body</div> },
  { key: 'javascript', label: 'JS', children: <div>js body</div> },
  { key: 'python', label: 'Python', icon: <span data-testid="custom-icon" />, children: <div>py body</div> },
];

describe('DocTabs', () => {
  // setup.ts 把 localStorage 替换成了 vi.fn，这里按需设定 getItem 的返回值。
  const stored = (value: string | null) =>
    vi.spyOn(window.localStorage, 'getItem').mockReturnValue(value);

  beforeEach(() => {
    window.location.hash = '';
    vi.restoreAllMocks();
  });

  test('starts on the default tab and renders its body', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(<DocTabs items={items} />);
    expect(screen.getByText('overview body')).toBeInTheDocument();
    expect(screen.queryByText('js body')).toBeNull();
  });

  test('picks the initial tab from the URL hash', async () => {
    await setLanguage('zh-CN');
    window.location.hash = '#javascript';
    renderWithI18n(<DocTabs items={items} />);
    expect(screen.getByText('js body')).toBeInTheDocument();
  });

  test('ignores an unknown hash and falls back to localStorage', async () => {
    await setLanguage('zh-CN');
    window.location.hash = '#nope';
    stored('python');
    renderWithI18n(<DocTabs items={items} />);
    expect(screen.getByText('py body')).toBeInTheDocument();
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
  });

  test('ignores an unknown stored tab', async () => {
    await setLanguage('zh-CN');
    stored('whatever');
    renderWithI18n(<DocTabs items={items} />);
    expect(screen.getByText('overview body')).toBeInTheDocument();
  });

  test('honours a custom default key and storage key', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(
      <DocTabs items={items} defaultActiveKey="javascript" storageKey="custom-key" />,
    );
    expect(screen.getByText('js body')).toBeInTheDocument();
  });

  test('switching tabs updates hash, storage and callback', async () => {
    await setLanguage('zh-CN');
    const onTabChange = vi.fn();
    const setItem = vi.spyOn(window.localStorage, 'setItem');
    renderWithI18n(<DocTabs items={items} onTabChange={onTabChange} />);
    fireEvent.click(screen.getByText('JS'));
    expect(onTabChange).toHaveBeenCalledWith('javascript');
    expect(window.location.hash).toBe('#javascript');
    expect(setItem).toHaveBeenCalledWith('api-docs-tab', 'javascript');
    expect(screen.getByText('js body')).toBeInTheDocument();
  });

  test('reacts to hashchange for a known tab', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(<DocTabs items={items} />);
    window.location.hash = '#python';
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(screen.getByText('py body')).toBeInTheDocument();
  });

  test('ignores hashchange for unknown tabs and removes the listener on unmount', async () => {
    await setLanguage('zh-CN');
    const removeEventListener = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderWithI18n(<DocTabs items={items} />);
    window.location.hash = '#unknown';
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(screen.getByText('overview body')).toBeInTheDocument();
    unmount();
    expect(removeEventListener).toHaveBeenCalledWith('hashchange', expect.any(Function));
    removeEventListener.mockRestore();
  });
});
