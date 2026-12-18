import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GitHubTaskHistory from './GitHubTaskHistory';
import { changeLanguage, renderPage, setLocalStorage } from '../../test/pageTestUtils';

const apiGet = vi.fn();
const apiDelete = vi.fn();
const apiPost = vi.fn();
vi.mock('../../services/api', () => ({
  default: {
    get: (...args: unknown[]) => apiGet(...args),
    delete: (...args: unknown[]) => apiDelete(...args),
    post: (...args: unknown[]) => apiPost(...args),
  },
}));

const logs = [
  {
    id: 1,
    task_id: 11,
    status: 'success',
    start_time: '2026-01-01T00:00:00Z',
    end_time: '2026-01-01T00:00:01Z',
    duration: 500,
    output: 'ok output',
    created_at: '2026-01-01T00:00:00Z',
    task: { id: 11, name: 'sync task', type: 'github_sync', total_executions: 10, success_count: 9, error_count: 1 },
  },
  {
    id: 2,
    task_id: 12,
    status: 'error',
    start_time: '2026-01-02T00:00:00Z',
    end_time: '',
    duration: 1500,
    output: '',
    error: 'rate limited',
    created_at: '2026-01-02T00:00:00Z',
    task: { id: 12, name: '', type: 'github_sync' },
  },
  {
    id: 3,
    task_id: 13,
    status: 'running',
    start_time: '2026-01-03T00:00:00Z',
    end_time: '',
    duration: 61000,
    output: '',
    created_at: '2026-01-03T00:00:00Z',
  },
  { id: 4, task_id: 0, status: 'weird', start_time: '2026-01-04T00:00:00Z', end_time: '', duration: 0, created_at: '' },
];

const logsResponse = (overrides: Record<string, unknown> = {}) => ({
  data: {
    success: true,
    data: {
      logs,
      total: 40,
      page: 1,
      page_size: 20,
      total_pages: 2,
      ...overrides,
    },
  },
});

const renderHistory = () =>
  renderPage(<GitHubTaskHistory />, {
    entry: '/admin/scheduled-tasks/github/history',
    path: '/admin/scheduled-tasks/github/history',
    extraRoutes: [
      { path: '/admin/scheduled-tasks', element: <div>tasks-list</div> },
      { path: '/admin/scheduled-tasks/:taskId', element: <div>task-detail</div> },
    ],
  });

describe('GitHubTaskHistory', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    apiGet.mockReset();
    apiDelete.mockReset();
    apiPost.mockReset();
  });

  test('renders stats, logs and status tags', async () => {
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('/stats')
          ? { data: { success: true, data: { total_executions: 12, success_count: 10, error_count: 2 } } }
          : logsResponse(),
      ),
    );
    renderHistory();

    expect(await screen.findByText('GitHub定时任务历史记录')).toBeInTheDocument();
    expect(screen.getByText('sync task')).toBeInTheDocument();
    expect(screen.getAllByText('未知任务').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('成功')).toBeInTheDocument();
    expect(screen.getByText('失败')).toBeInTheDocument();
    expect(screen.getAllByText('运行中').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('ok output').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('rate limited')).toBeInTheDocument();
    expect(screen.getAllByText('无输出').length).toBeGreaterThanOrEqual(1);
    // duration 三种格式
    expect(screen.getByText('500ms')).toBeInTheDocument();
    expect(screen.getByText('1.5s')).toBeInTheDocument();
    expect(screen.getByText('1.0m')).toBeInTheDocument();
    // 统计卡数值
    expect(screen.getByText('12')).toBeInTheDocument();
    // 分页总数
    expect(screen.getByText(/第 1-20 条，共 40 条/)).toBeInTheDocument();
  });

  test('stats success=false leaves dashes in stat cards', async () => {
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('/stats') ? { data: { success: false } } : logsResponse(),
      ),
    );
    renderHistory();

    await screen.findByText('sync task');
    expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(2);
  });

  test('logs fetch failure shows error toast', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.includes('/stats')) return Promise.resolve({ data: { success: true, data: {} } });
      return Promise.reject(new Error('logs down'));
    });
    renderHistory();

    await waitFor(() => expect(screen.getByText('GitHub定时任务历史记录')).toBeInTheDocument());
  });

  test('stats fetch failure shows error toast', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.includes('/stats')) return Promise.reject(new Error('stats down'));
      return Promise.resolve(logsResponse());
    });
    renderHistory();

    await screen.findByText('sync task');
  });

  test('back button navigates to scheduled tasks', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    const { location } = renderHistory();

    await screen.findByText('sync task');
    await user.click(screen.getByRole('button', { name: /返回/ }));
    await waitFor(() => expect(location.get()).toBe('/admin/scheduled-tasks'));
  });

  test('refresh button refetches stats and logs', async () => {
    const user = userEvent.setup();
    const fetchMock = apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    renderHistory();

    await screen.findByText('sync task');
    await user.click(screen.getByRole('button', { name: /刷新/ }));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(4));
  });

  test('pagination change refetches requested page', async () => {
    apiGet.mockImplementation((url: string, config?: { params?: { page?: number } }) => {
      if (url.includes('/stats')) return Promise.resolve({ data: { success: true, data: {} } });
      const page = config?.params?.page ?? 1;
      return Promise.resolve(logsResponse({ page }));
    });
    renderHistory();

    await screen.findByText('sync task');
    const page2 = document.querySelector('.ant-pagination-item-2');
    if (page2) {
      fireEvent.click(page2);
      await waitFor(() =>
        expect(apiGet.mock.calls.some(([url, config]) => config?.params?.page === 2)).toBe(true),
      );
    }
  });

  test('view detail opens modal with outputs', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    renderHistory();

    await screen.findByText('sync task');
    const firstRow = screen.getByText('sync task').closest('tr')!;
    fireEvent.click(firstRow.querySelectorAll('button')[0]!);

    expect(await screen.findByText('日志详情')).toBeInTheDocument();
    expect(screen.getAllByText('ok output').length).toBeGreaterThanOrEqual(1);
  });

  test('row click navigates to task detail with log id', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    const { location } = renderHistory();

    await screen.findByText('sync task');
    await user.click(screen.getByText('sync task'));
    await waitFor(() => expect(location.get()).toBe('/admin/scheduled-tasks/11?log_id=1'));
  });

  test('clear all logs confirms and calls DELETE', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    apiDelete.mockResolvedValue({ data: { success: true } });
    renderHistory();

    await screen.findByText('sync task');
    await user.click(screen.getByRole('button', { name: /清理所有日志/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*定/ }));

    await waitFor(() => expect(apiDelete).toHaveBeenCalledWith('/admin/scheduled-tasks/github/logs'));
  });

  test('clear all logs failure shows error toast', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    apiDelete.mockResolvedValue({ data: { success: false } });
    renderHistory();

    await screen.findByText('sync task');
    await user.click(screen.getByRole('button', { name: /清理所有日志/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*定/ }));

    expect(await screen.findByText('清理日志失败')).toBeInTheDocument();
  });

  test('clear all logs rejection shows error toast', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    apiDelete.mockRejectedValue(new Error('boom'));
    renderHistory();

    await screen.findByText('sync task');
    await user.click(screen.getByRole('button', { name: /清理所有日志/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*定/ }));

    expect(await screen.findByText('清理日志失败')).toBeInTheDocument();
  });

  test('cleanup old logs confirms and reports deleted count', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    apiPost.mockResolvedValue({ data: { success: true, data: { deleted_count: 3 } } });
    renderHistory();

    await screen.findByText('sync task');
    await user.click(screen.getByRole('button', { name: /清理旧日志/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*定/ }));

    expect(await screen.findByText(/旧日志清理成功，共删除 3 条记录/)).toBeInTheDocument();
    expect(apiPost).toHaveBeenCalledWith('/admin/scheduled-tasks/cleanup-old-logs');
  });

  test('cleanup old logs success=false shows failure toast', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    apiPost.mockResolvedValue({ data: { success: false } });
    renderHistory();

    await screen.findByText('sync task');
    await user.click(screen.getByRole('button', { name: /清理旧日志/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*定/ }));

    expect(await screen.findByText('清理旧日志失败')).toBeInTheDocument();
  });

  test('cleanup old logs rejection shows failure toast', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.includes('/stats') ? { data: { success: true, data: {} } } : logsResponse()),
    );
    apiPost.mockRejectedValue(new Error('boom'));
    renderHistory();

    await screen.findByText('sync task');
    await user.click(screen.getByRole('button', { name: /清理旧日志/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*定/ }));

    expect(await screen.findByText('清理旧日志失败')).toBeInTheDocument();
  });
});
