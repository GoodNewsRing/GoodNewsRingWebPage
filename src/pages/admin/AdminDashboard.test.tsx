import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminDashboard from './AdminDashboard';
import { changeLanguage, renderPage, setLocalStorage } from '../../test/pageTestUtils';

const apiGet = vi.fn();
vi.mock('../../services/api', () => ({ default: { get: (...args: unknown[]) => apiGet(...args) } }));
vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, username: 'admin' } }),
}));

const renderAdmin = () =>
  renderPage(<AdminDashboard />, {
    entry: '/admin',
    path: '/admin',
    extraRoutes: [
      { path: '/admin/users', element: <div>users-route</div> },
      { path: '/admin/scheduled-tasks', element: <div>tasks-route</div> },
    ],
  });

const ok = (data: unknown) => ({ data: { success: true, data } });

describe('AdminDashboard', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    apiGet.mockReset();
  });

  test('renders stats and quick actions', async () => {
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('/users/stats')
          ? ok({ total_users: 10, active_users: 8, banned_users: 1, admin_users: 1 })
          : ok({ total_tasks: 4, active_tasks: 3, error_tasks: 0, today_executions: 12 }),
      ),
    );
    renderAdmin();

    expect(await screen.findByText('管理员控制台')).toBeInTheDocument();
    expect(screen.getByText(/欢迎回来，admin/)).toBeInTheDocument();
    expect(screen.getAllByText('10').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('4').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('12').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('10 个用户')).toBeInTheDocument();
    expect(screen.getByText('系统状态详情')).toBeInTheDocument();
  });

  test('shows system alert when error tasks > 0', async () => {
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('/users/stats')
          ? ok({ total_users: 10, active_users: 8, banned_users: 1, admin_users: 1 })
          : ok({ total_tasks: 4, active_tasks: 1, error_tasks: 2, today_executions: 12 }),
      ),
    );
    renderAdmin();

    expect(await screen.findByText('系统提醒')).toBeInTheDocument();
    expect(screen.getByText(/当前有 2 个定时任务出现错误/)).toBeInTheDocument();
  });

  test('stats failure leaves the loading placeholder text in quick actions', async () => {
    apiGet.mockRejectedValue(new Error('denied'));
    renderAdmin();

    await waitFor(() => expect(screen.getByText('管理员控制台')).toBeInTheDocument());
    // stats 为 null 时快捷操作显示「加载中...」
    expect(screen.getAllByText('加载中...').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('系统状态详情')).not.toBeInTheDocument();
  });

  test('success=false responses leave stats empty', async () => {
    apiGet.mockResolvedValue({ data: { success: false } });
    renderAdmin();

    await waitFor(() => expect(screen.getByText('管理员控制台')).toBeInTheDocument());
    expect(screen.queryByText('系统状态详情')).not.toBeInTheDocument();
  });

  test('quick action cards navigate to admin pages', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('/users/stats')
          ? ok({ total_users: 1, active_users: 1, banned_users: 0, admin_users: 1 })
          : ok({ total_tasks: 1, active_tasks: 1, error_tasks: 0, today_executions: 0 }),
      ),
    );
    const { location } = renderAdmin();

    await screen.findByText('用户管理');
    await user.click(screen.getByText('用户管理'));
    await waitFor(() => expect(location.get()).toBe('/admin/users'));
  });

  test('task quick action navigates to scheduled tasks', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('/users/stats')
          ? ok({ total_users: 1, active_users: 1, banned_users: 0, admin_users: 1 })
          : ok({ total_tasks: 1, active_tasks: 1, error_tasks: 0, today_executions: 0 }),
      ),
    );
    const { location } = renderAdmin();

    // 统计卡和快捷操作卡都带「定时任务」文案，点快捷操作卡里的那个
    await screen.findByText('定时任务');
    const taskCards = screen.getAllByText('定时任务').filter((el) => el.closest('.action-card'));
    await user.click(taskCards[0]);
    await waitFor(() => expect(location.get()).toBe('/admin/scheduled-tasks'));
  });
});
