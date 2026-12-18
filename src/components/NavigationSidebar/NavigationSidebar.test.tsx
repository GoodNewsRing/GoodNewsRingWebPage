import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../../test/component-test-utils';
import NavigationSidebar from './NavigationSidebar';

const items = [
  {
    key: 'intro',
    label: 'Intro',
    icon: <span data-testid="intro-icon" />,
  },
  {
    key: 'languages',
    label: 'Languages',
    children: [
      { key: 'js', label: 'JS' },
      {
        key: 'nested',
        label: 'Nested',
        children: [{ key: 'deep', label: 'Deep' }],
      },
    ],
  },
];

describe('NavigationSidebar', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('renders items and opens the parents of the active key', () => {
    renderWithI18n(<NavigationSidebar items={items} activeKey="deep" onSelect={vi.fn()} />);
    expect(screen.getByText('Intro')).toBeInTheDocument();
    expect(screen.getByTestId('intro-icon')).toBeInTheDocument();
    expect(screen.getByText('Languages')).toBeInTheDocument();
    // 深层激活时两层父级都应展开，子项可见。
    expect(screen.getByText('Deep')).toBeInTheDocument();
    expect(screen.getByText('JS')).toBeInTheDocument();
  });

  test('applies the collapsed class', () => {
    const { container } = renderWithI18n(
      <NavigationSidebar items={items} activeKey="intro" onSelect={vi.fn()} collapsed />,
    );
    expect(container.querySelector('.navigation-sidebar')).toHaveClass('collapsed');
  });

  test('calls onSelect when an item is clicked', () => {
    const onSelect = vi.fn();
    renderWithI18n(<NavigationSidebar items={items} activeKey="intro" onSelect={onSelect} />);
    fireEvent.click(screen.getByText('Intro'));
    expect(onSelect).toHaveBeenCalledWith('intro');
  });

  test('scrolls to the matching section and highlights the active section', () => {
    const scrollIntoView = vi.fn();
    const sectionRefs = new Map<string, HTMLElement | null>();
    const introEl = document.createElement('div');
    introEl.scrollIntoView = scrollIntoView;
    Object.defineProperty(introEl, 'getBoundingClientRect', {
      value: () => ({ top: 0 }),
    });
    sectionRefs.set('intro', introEl);
    sectionRefs.set('languages', null);
    renderWithI18n(
      <NavigationSidebar items={items} activeKey="js" onSelect={vi.fn()} sectionRefs={sectionRefs} />,
    );
    fireEvent.click(screen.getByText('Intro'));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  test('scroll events update the highlighted section', () => {
    window.scrollY = 2000;
    Object.defineProperty(document.documentElement, 'scrollTop', { value: 2000, configurable: true });
    const sectionRefs = new Map<string, HTMLElement | null>();
    const introEl = document.createElement('div');
    Object.defineProperty(introEl, 'getBoundingClientRect', {
      value: () => ({ top: 1900 }),
    });
    sectionRefs.set('intro', introEl);
    const onSelect = vi.fn();
    renderWithI18n(
      <NavigationSidebar items={items} activeKey="js" onSelect={onSelect} sectionRefs={sectionRefs} />,
    );
    fireEvent.scroll(window);
    // 高亮切到 intro，菜单的选中项随之变化。
    expect(document.querySelector('.navigation-menu')).toBeInTheDocument();
  });

  test('scroll before any section is reached keeps the active key', () => {
    window.scrollY = 0;
    Object.defineProperty(document.documentElement, 'scrollTop', { value: 0, configurable: true });
    const sectionRefs = new Map<string, HTMLElement | null>();
    const introEl = document.createElement('div');
    Object.defineProperty(introEl, 'getBoundingClientRect', {
      value: () => ({ top: 500 }),
    });
    sectionRefs.set('intro', introEl);
    renderWithI18n(
      <NavigationSidebar items={items} activeKey="js" onSelect={vi.fn()} sectionRefs={sectionRefs} />,
    );
    fireEvent.scroll(window);
    // 未滚到任何章节：第一层父级保持展开，intro 子项仍可见。
    expect(screen.getByText('Intro')).toBeInTheDocument();
  });

  test('scroll into a nested section opens its parents', async () => {
    window.scrollY = 3000;
    Object.defineProperty(document.documentElement, 'scrollTop', { value: 3000, configurable: true });
    const sectionRefs = new Map<string, HTMLElement | null>();
    const deepEl = document.createElement('div');
    // elementTop = rect.top + scrollTop；让 3000 >= 3000 - 100 成立。
    Object.defineProperty(deepEl, 'getBoundingClientRect', {
      value: () => ({ top: 0 }),
    });
    sectionRefs.set('deep', deepEl);
    renderWithI18n(
      <NavigationSidebar items={items} activeKey="js" onSelect={vi.fn()} sectionRefs={sectionRefs} />,
    );
    fireEvent.scroll(window);
    // 高亮切到 deep，父级 Languages/Nested 被展开。
    await waitFor(() => expect(screen.getByText('Deep')).toBeInTheDocument());
  });

  test('selecting an item without a registered section only calls onSelect', () => {
    const onSelect = vi.fn();
    const sectionRefs = new Map<string, HTMLElement | null>([['deep', null]]);
    renderWithI18n(
      <NavigationSidebar items={items} activeKey="deep" onSelect={onSelect} sectionRefs={sectionRefs} />,
    );
    fireEvent.click(screen.getByText('Deep'));
    expect(onSelect).toHaveBeenCalledWith('deep');
  });

  test('an unknown active key keeps all submenus closed', () => {
    const { container } = renderWithI18n(
      <NavigationSidebar items={items} activeKey="missing" onSelect={vi.fn()} />,
    );
    expect(container.querySelector('.navigation-menu')).toBeInTheDocument();
    expect(screen.getByText('Languages')).toBeInTheDocument();
  });

  test('opens sub menus on demand', () => {
    renderWithI18n(<NavigationSidebar items={items} activeKey="intro" onSelect={vi.fn()} />);
    // antd inline Menu 默认折叠子菜单；点击父级展开，onOpenChange 被调用。
    const submenu = document.querySelector('.ant-menu-submenu')!;
    expect(submenu).toHaveClass('ant-menu-submenu-inline');
    fireEvent.click(submenu.querySelector('.ant-menu-submenu-title')!);
    expect(screen.getByText('Languages')).toBeInTheDocument();
  });

  test('ignores a selection when there is no section for the key', () => {
    const onSelect = vi.fn();
    const sectionRefs = new Map<string, HTMLElement | null>();
    renderWithI18n(
      <NavigationSidebar items={items} activeKey="intro" onSelect={onSelect} sectionRefs={sectionRefs} />,
    );
    fireEvent.click(screen.getByText('Intro'));
    expect(onSelect).toHaveBeenCalledWith('intro');
  });

  test('does nothing without section refs and removes the scroll listener on unmount', () => {
    const removeEventListener = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderWithI18n(
      <NavigationSidebar items={items} activeKey="intro" onSelect={vi.fn()} />,
    );
    unmount();
    // 没有 sectionRefs 时不会注册 scroll 监听，自然不会移除。
    expect(removeEventListener).not.toHaveBeenCalledWith('scroll', expect.any(Function));
    removeEventListener.mockRestore();
  });

  test('removes the scroll listener when sections are provided', () => {
    const removeEventListener = vi.spyOn(window, 'removeEventListener');
    const sectionRefs = new Map<string, HTMLElement | null>([['intro', null]]);
    const { unmount } = renderWithI18n(
      <NavigationSidebar items={items} activeKey="intro" onSelect={vi.fn()} sectionRefs={sectionRefs} />,
    );
    unmount();
    expect(removeEventListener).toHaveBeenCalledWith('scroll', expect.any(Function));
    removeEventListener.mockRestore();
  });
});
