import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import Layout from './Layout';

const logout = vi.fn();
// 用 location 探针代替 mock useNavigate：真实路由会落到目标地址。
const locations: string[] = [];
const LocationProbe = () => {
  locations.push(useLocation().pathname);
  return null;
};
let currentUser: { username?: string; avatar?: string; is_admin?: boolean } | null = null;
let pinnedProducts: Array<{ id: number; product: { id: number; name: string; description?: string } }> = [];
const unreadCount = 3;

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: currentUser, logout }),
}));

vi.mock('../contexts/PinnedProductContext', () => ({
  usePinnedProducts: () => ({ pinnedProducts }),
}));

vi.mock('../hooks/useUnreadMessages', () => ({
  useUnreadMessages: () => ({ unreadCount }),
}));

vi.mock('./Breadcrumb', () => ({
  default: () => <div data-testid="breadcrumb" />,
}));

vi.mock('./LanguageSwitcher', () => ({
  default: () => <div data-testid="language-switcher" />,
}));



const renderAt = (pathname: string) =>
  renderWithI18n(
    <MemoryRouter initialEntries={[pathname]}>
      <LocationProbe />
      <Routes>
        <Route
          path="*"
          element={
            <Layout>
              <div data-testid="child">child</div>
            </Layout>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

describe('Layout', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
    logout.mockReset();
    locations.length = 0;
    currentUser = null;
    pinnedProducts = [];
    // jsdom 没有 window.open 的返回值，这里只是间谍。
    vi.spyOn(window, 'open').mockImplementation(() => null);
  });

  test('renders the user menu, logo and children', async () => {
    currentUser = { username: 'alice', avatar: 'a.png' };
    const { container } = renderAt('/dashboard');
    expect(screen.getByTestId('child')).toBeInTheDocument();
    expect(screen.getByAltText('捷音坊')).toBeInTheDocument();
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(screen.getByTestId('language-switcher')).toBeInTheDocument();
    // 头像徽标显示未读数。
    expect(container.querySelector('.ant-badge')).toBeInTheDocument();
    // 点击用户菜单里的消息项跳转到消息页。
    fireEvent.mouseEnter(container.querySelector('.user-info')!);
    const messagesItem = await screen.findByText('消息');
    fireEvent.click(messagesItem);
    expect(locations.at(-1)).toBe('/messages');
  });

  test('clicking the logo navigates to the dashboard', () => {
    renderAt('/products');
    fireEvent.click(screen.getByAltText('捷音坊'));
    expect(locations.at(-1)).toBe('/dashboard');
  });

  test('clicking the GitHub icon opens the repo', () => {
    const { container } = renderAt('/dashboard');
    fireEvent.click(container.querySelector('.github-link')!);
    expect(window.open).toHaveBeenCalledWith(
      'https://github.com/GoodNewsRing/GoodNewsRing',
      '_blank',
    );
  });

  test('renders pinned product menu items and navigates to the product', () => {
    pinnedProducts = [
      {
        id: 1,
        product: { id: 10, name: 'Widget', description: 'A widget' },
      },
    ];
    const { container } = renderAt('/products');
    fireEvent.click(screen.getByText('Widget'));
    expect(locations.at(-1)).toBe('/products/10');
    expect(container.querySelector('.pinned-product-menu-item')).toBeInTheDocument();
  });

  test('uses the per-user alias and icon for pinned items, falling back to defaults', () => {
    pinnedProducts = [
      { id: 1, alias: '短名', icon: 'rocket', color: '#ff4d4f', product: { id: 10, name: 'Widget' } },
      { id: 2, product: { id: 11, name: 'Plain' } },
    ];
    const { container } = renderAt('/products');
    // 有简称时顶栏只显示简称，悬停提示里带产品全名。
    expect(screen.getByText('短名')).toBeInTheDocument();
    // 没设置简称时回落产品名。
    expect(screen.getByText('Plain')).toBeInTheDocument();
    // 自定义图标显示出来，默认图标隐藏（不占宽度）。
    const icons = container.querySelectorAll('.pinned-product-icon');
    expect(icons[0].className).toContain('pinned-product-icon-custom');
    // jsdom 会把 hex 归一化成 rgb()，这里两种写法都接受
    expect((icons[0] as HTMLElement).style.color).toMatch(/#ff4d4f|rgb\(255, 77, 79\)/);

    fireEvent.click(screen.getByText('短名'));
    expect(locations.at(-1)).toBe('/products/10');
  });

  test('selects the pinned key when on a product detail page', () => {
    pinnedProducts = [{ id: 1, product: { id: 10, name: 'Widget' } }];
    const { container } = renderAt('/products/10');
    const menu = container.querySelector('.top-nav-menu');
    expect(menu).toBeInTheDocument();
    // antd 的选中项有 ant-menu-item-selected 类。
    expect(container.querySelector('.ant-menu-item-selected')?.textContent).toContain('Widget');
  });

  test('product detail page of a non-pinned product falls back to the pathname', () => {
    pinnedProducts = [{ id: 1, product: { id: 10, name: 'Widget' } }];
    const { container } = renderAt('/products/99');
    // 99 不在 pin 映射里，选中项回落到 pathname 本身。
    expect(container.querySelector('.top-nav-menu')).toBeInTheDocument();
    expect(screen.queryByText('Widget')).toBeInTheDocument();
  });

  test('many pinned products all stay reachable (inline or folded into the overflow menu)', () => {
    // 顶栏放不下时，尾部置顶产品应被折进「…」下拉而不是只靠横向滚动藏起来，
    // 所以无论固定多少个，每一项都必须在渲染结果里出现、且能点。
    const names = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'];
    pinnedProducts = names.map((name, i) => ({
      id: i + 1,
      product: { id: 20 + i, name },
    }));
    const { container } = renderAt('/products');
    expect(container.querySelectorAll('.pinned-product-menu-item').length).toBe(names.length);
    for (const name of names) {
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    }
    // 折叠入口存在（rc-overflow 的 rest 子菜单），保证放不下的产品有入口。
    expect(container.querySelector('.ant-menu-overflow-item-rest')).toBeInTheDocument();
  });

  test('selecting a base menu item navigates using the key', () => {
    renderAt('/dashboard');
    fireEvent.click(screen.getByText('产品列表'));
    expect(locations.at(-1)).toBe('/products');
  });

  test('admin entries only appear for admins and navigate', async () => {
    currentUser = { username: 'root', is_admin: true };
    const { container } = renderAt('/admin/users');
    expect(screen.getByText('root')).toBeInTheDocument();
    // 打开头像下拉，管理员才能看到「管理后台」入口。
    fireEvent.mouseEnter(container.querySelector('.user-info')!);
    await waitFor(() => expect(screen.getAllByText('管理后台').length).toBeGreaterThanOrEqual(1));
    fireEvent.click(screen.getAllByText('管理后台')[0]);
    await waitFor(() => expect(locations.at(-1)).toBe('/admin/users'));
    fireEvent.click(screen.getAllByText('管理后台')[1]);
    await waitFor(() => expect(locations.at(-1)).toBe('/admin/scheduled-tasks'));
  });

  test('non-admin users do not see admin entries', async () => {
    currentUser = { username: 'bob', is_admin: false };
    const { container } = renderAt('/dashboard');
    fireEvent.mouseEnter(container.querySelector('.user-info')!);
    await waitFor(() => expect(screen.getByText('置顶产品')).toBeInTheDocument());
    expect(screen.queryByText('管理后台')).toBeNull();
  });

  test('user menu items navigate to their pages', async () => {
    currentUser = { username: 'alice' };
    const { container } = renderAt('/dashboard');
    fireEvent.mouseEnter(container.querySelector('.user-info')!);
    await waitFor(() => expect(screen.getByText('API 文档')).toBeInTheDocument());
    fireEvent.click(screen.getByText('API 文档'));
    await waitFor(() => expect(locations.at(-1)).toBe('/api-docs'));
  });

  test('remaining user menu items navigate to their pages', async () => {
    currentUser = { username: 'alice' };
    const { container } = renderAt('/dashboard');
    fireEvent.mouseEnter(container.querySelector('.user-info')!);
    for (const [label, path] of [
      ['API 令牌', '/api-tokens'],
      ['GitHub API Token', '/github-api-tokens'],
      ['置顶产品', '/pinned-products'],
    ] as const) {
      fireEvent.click(await screen.findByText(label));
      await waitFor(() => expect(locations.at(-1)).toBe(path));
    }
  });

  test('logout menu item calls logout', async () => {
    currentUser = { username: 'alice' };
    const { container } = renderAt('/dashboard');
    fireEvent.mouseEnter(container.querySelector('.user-info')!);
    await waitFor(() => expect(screen.getByText('退出登录')).toBeInTheDocument());
    fireEvent.click(screen.getByText('退出登录'));
    expect(logout).toHaveBeenCalled();
  });

  test('renders the breadcrumb above the children', () => {
    renderAt('/products');
    expect(screen.getByTestId('breadcrumb')).toBeInTheDocument();
  });

  test('localizes menu labels in English', async () => {
    await setLanguage('en-US');
    renderAt('/dashboard');
    expect(screen.getByText('Products')).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
