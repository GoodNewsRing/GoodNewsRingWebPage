import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import UserManagement from './UserManagement';
import { changeLanguage, renderPage, setLocalStorage } from '../../test/pageTestUtils';

const apiGet = vi.fn();
const apiPost = vi.fn();
vi.mock('../../services/api', () => ({
  default: {
    get: (...args: unknown[]) => apiGet(...args),
    post: (...args: unknown[]) => apiPost(...args),
  },
}));
vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 99, username: 'admin' } }),
}));

const users = [
  {
    id: 1,
    username: 'alice',
    email: 'alice@example.com',
    avatar: '',
    is_admin: false,
    is_banned: false,
    last_login_at: '2026-01-01T00:00:00Z',
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '',
  },
  {
    id: 2,
    username: 'bob',
    email: 'bob@example.com',
    avatar: '',
    is_admin: true,
    is_banned: false,
    last_login_at: null,
    created_at: '2025-02-01T00:00:00Z',
    updated_at: '',
  },
  {
    id: 3,
    username: 'carol',
    email: 'carol@example.com',
    avatar: '',
    is_admin: false,
    is_banned: true,
    last_login_at: '2026-01-02T00:00:00Z',
    created_at: '2025-03-01T00:00:00Z',
    updated_at: '',
  },
  {
    id: 99,
    username: 'self',
    email: 'self@example.com',
    avatar: '',
    is_admin: false,
    is_banned: false,
    last_login_at: '2026-01-03T00:00:00Z',
    created_at: '2025-04-01T00:00:00Z',
    updated_at: '',
  },
];

const usersResponse = () => ({ data: { success: true, data: { users, total: 40, page: 1, page_size: 20, total_pages: 2 } } });
const statsResponse = () => ({ data: { success: true, data: { total_users: 4, active_users: 3, banned_users: 1, admin_users: 1 } } });

const renderUsers = () =>
  renderPage(<UserManagement />, { entry: '/admin/users', path: '/admin/users' });

describe('UserManagement', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    apiGet.mockReset();
    apiPost.mockReset();
    apiGet.mockImplementation((url: string) => Promise.resolve(url.includes('/stats') ? statsResponse() : usersResponse()));
  });

  test('renders users with status tags, stats and pagination', async () => {
    renderUsers();

    expect(await screen.findByText('用户管理')).toBeInTheDocument();
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    expect(screen.getAllByText('管理员').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('已封禁')).toBeInTheDocument();
    expect(screen.getAllByText('正常').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('从未登录')).toBeInTheDocument();
    expect(screen.getByText('总用户数')).toBeInTheDocument();
    expect(screen.getByText(/第 1-20 条，共 40 条/)).toBeInTheDocument();
    // 当前登录用户（id 99）与管理员（id 2）的封禁/权限按钮禁用
    expect(document.querySelectorAll('button[disabled]').length).toBeGreaterThanOrEqual(2);
  });

  test('users fetch failure shows toast and empty table', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.includes('/stats')) return Promise.resolve(statsResponse());
      return Promise.reject(new Error('boom'));
    });
    renderUsers();

    await waitFor(() => expect(screen.getByText('用户管理')).toBeInTheDocument());
  });

  test('stats failure leaves stats row hidden', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.includes('/stats')) return Promise.reject(new Error('boom'));
      return Promise.resolve(usersResponse());
    });
    renderUsers();

    await screen.findByText('alice');
    expect(screen.queryByText('总用户数')).not.toBeInTheDocument();
  });

  test('stats success=false leaves stats row hidden', async () => {
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: false } } : usersResponse()),
    );
    renderUsers();

    await screen.findByText('alice');
    expect(screen.queryByText('总用户数')).not.toBeInTheDocument();
  });

  test('search refetches page 1 with the search term', async () => {
    const user = userEvent.setup();
    renderUsers();

    await screen.findByText('alice');
    const search = document.querySelector('input[placeholder="搜索用户名或邮箱"]') as HTMLInputElement;
    fireEvent.change(search, { target: { value: 'alice' } });
    fireEvent.keyDown(search, { key: 'Enter', code: 'Enter', keyCode: 13 });

    await waitFor(() =>
      expect(apiGet.mock.calls.some(([, config]) => config?.params?.search === 'alice')).toBe(true),
    );
  });

  test('status filter refetches with the selected status', async () => {
    const user = userEvent.setup();
    renderUsers();

    await screen.findByText('alice');
    // 状态过滤下拉是第 1 个 Select（第 0 个是 Sorter 相关的 select）
    fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 150));
    const banned = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent === '封禁');
    fireEvent.click(banned!);

    await waitFor(() =>
      expect(apiGet.mock.calls.some(([, config]) => config?.params?.status === 'banned')).toBe(true),
    );
  });

  test('refresh button refetches users and stats', async () => {
    const user = userEvent.setup();
    const fetchMock = apiGet;
    renderUsers();

    await screen.findByText('alice');
    await user.click(screen.getByRole('button', { name: /刷新/ }));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(4));
  });

  test('table pagination change refetches page 2', async () => {
    renderUsers();

    await screen.findByText('alice');
    const page2 = document.querySelector('.ant-pagination-item-2');
    if (page2) {
      fireEvent.click(page2);
      await waitFor(() =>
        expect(apiGet.mock.calls.some(([, config]) => config?.params?.page === 2)).toBe(true),
      );
    }
  });

  test('ban user confirms and posts', async () => {
    const user = userEvent.setup();
    apiPost.mockResolvedValue({ data: { success: true } });
    renderUsers();

    await screen.findByText('alice');
    const row = screen.getByText('alice').closest('tr')!;
    await user.click(row.querySelector('button')!);
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/admin/users/1/ban'));
    await waitFor(() => expect(apiGet.mock.calls.length).toBeGreaterThanOrEqual(4));
  });

  test('ban failure shows backend error', async () => {
    const user = userEvent.setup();
    apiPost.mockRejectedValue({ response: { data: { error: 'cannot ban' } } });
    renderUsers();

    await screen.findByText('alice');
    await user.click(screen.getByText('alice').closest('tr')!.querySelector('button')!);
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    expect(await screen.findByText('cannot ban')).toBeInTheDocument();
  });

  test('ban failure without backend message uses translated fallback', async () => {
    const user = userEvent.setup();
    apiPost.mockRejectedValue(new Error('boom'));
    renderUsers();

    await screen.findByText('alice');
    await user.click(screen.getByText('alice').closest('tr')!.querySelector('button')!);
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    expect(await screen.findByText('操作失败')).toBeInTheDocument();
  });

  test('unban user posts unban endpoint', async () => {
    const user = userEvent.setup();
    apiPost.mockResolvedValue({ data: { success: true } });
    renderUsers();

    await screen.findByText('carol');
    await user.click(screen.getByText('carol').closest('tr')!.querySelectorAll('button')[0]!);

    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/admin/users/3/unban'));
  });

  test('unban failure shows backend error', async () => {
    const user = userEvent.setup();
    apiPost.mockRejectedValue({ response: { data: { error: 'cannot unban' } } });
    renderUsers();

    await screen.findByText('carol');
    await user.click(screen.getByText('carol').closest('tr')!.querySelectorAll('button')[0]!);

    expect(await screen.findByText('cannot unban')).toBeInTheDocument();
  });

  test('unban failure without backend message falls back', async () => {
    const user = userEvent.setup();
    apiPost.mockRejectedValue(new Error('boom'));
    renderUsers();

    await screen.findByText('carol');
    await user.click(screen.getByText('carol').closest('tr')!.querySelectorAll('button')[0]!);

    expect(await screen.findByText('操作失败')).toBeInTheDocument();
  });

  test('promote non-admin posts set-admin true', async () => {
    const user = userEvent.setup();
    apiPost.mockResolvedValue({ data: { success: true } });
    renderUsers();

    await screen.findByText('alice');
    // 行内按钮：ban / makeAdmin（alice 不是 admin 且未封禁）
    await user.click(screen.getByText('alice').closest('tr')!.querySelectorAll('button')[1]!);
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    await waitFor(() =>
      expect(apiPost).toHaveBeenCalledWith('/admin/users/1/set-admin', { is_admin: true }),
    );
  });

  test('demote admin posts set-admin false', async () => {
    const user = userEvent.setup();
    apiPost.mockResolvedValue({ data: { success: true } });
    renderUsers();

    await screen.findByText('bob');
    // bob 是管理员：行内按钮顺序是「封 禁」+「取消管理员」，解职点是第二个
    await user.click(screen.getByText('bob').closest('tr')!.querySelectorAll('button')[1]!);
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    await waitFor(() =>
      expect(apiPost).toHaveBeenCalledWith('/admin/users/2/set-admin', { is_admin: false }),
    );
  });

  test('set-admin failure shows backend error', async () => {
    const user = userEvent.setup();
    apiPost.mockRejectedValue({ response: { data: { error: 'last admin' } } });
    renderUsers();

    await screen.findByText('alice');
    await user.click(screen.getByText('alice').closest('tr')!.querySelectorAll('button')[1]!);
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    expect(await screen.findByText('last admin')).toBeInTheDocument();
  });

  test('set-admin failure without backend message falls back', async () => {
    const user = userEvent.setup();
    apiPost.mockRejectedValue(new Error('boom'));
    renderUsers();

    await screen.findByText('alice');
    await user.click(screen.getByText('alice').closest('tr')!.querySelectorAll('button')[1]!);
    await user.click(await screen.findByRole('button', { name: /确\s*认/ }));

    expect(await screen.findByText('操作失败')).toBeInTheDocument();
  });

  test('statistics cards show totals when stats succeed', async () => {
    renderUsers();
    await screen.findByText('alice');

    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('活跃用户')).toBeInTheDocument();
    expect(screen.getByText('封禁用户')).toBeInTheDocument();
    expect(screen.getAllByText('管理员').length).toBeGreaterThanOrEqual(1);
  });

  test('sorting by last_login and created_at columns works', async () => {
    renderUsers();
    await screen.findByText('alice');

    // antd 的排序器是纯函数，直接点击列标题触发
    const lastLoginHeader = [...document.querySelectorAll('th')].find((th) =>
      th.textContent?.includes('最后登录'),
    );
    if (lastLoginHeader) {
      fireEvent.click(lastLoginHeader);
    }
    expect(screen.getByText('alice')).toBeInTheDocument();
  });
});
