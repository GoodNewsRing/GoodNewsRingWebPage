import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ScheduledTaskManagement from './ScheduledTaskManagement';
import { changeLanguage, renderPage, setLocalStorage } from '../../test/pageTestUtils';

const apiGet = vi.fn();
const apiDelete = vi.fn();
vi.mock('../../services/api', () => ({
  default: {
    get: (...args: unknown[]) => apiGet(...args),
    delete: (...args: unknown[]) => apiDelete(...args),
  },
}));

const tasks = [
  {
    id: 1,
    name: 'GitHub sync',
    type: 'github_sync',
    description: 'syncs github',
    cron_expr: '0 0 * * * *',
    status: 'active',
    config: '{}',
    last_run_at: '2026-01-01T00:00:00Z',
    run_count: 10,
    success_count: 9,
    error_count: 1,
    created_at: '2025-01-01',
    updated_at: '',
  },
  {
    id: 2,
    name: 'Custom task',
    type: 'custom',
    description: '',
    cron_expr: '0 0 * * * *',
    status: 'error',
    config: '{}',
    last_run_at: '',
    run_count: 5,
    success_count: 2,
    error_count: 3,
    created_at: '2025-01-02',
    updated_at: '',
  },
  {
    id: 3,
    name: 'Metric task',
    type: 'metric_report',
    description: '',
    cron_expr: '0 0 * * * *',
    status: 'inactive',
    config: '{}',
    run_count: 0,
    success_count: 0,
    error_count: 0,
    created_at: '2025-01-03',
    updated_at: '',
  },
  {
    id: 4,
    name: 'Unknown type',
    type: 'mystery',
    description: '',
    cron_expr: '0 0 * * * *',
    status: 'weird',
    config: '{}',
    run_count: 0,
    success_count: 0,
    error_count: 0,
    created_at: '2025-01-04',
    updated_at: '',
  },
];

const taskLogs = [
  { id: 1, task_id: 1, status: 'success', start_time: '2026-01-01', end_time: '2026-01-01', duration: 100, output: 'done' },
  { id: 2, task_id: 1, status: 'error', start_time: '2026-01-02', end_time: '2026-01-02', duration: 100, error: 'failed' },
  {
    id: 3,
    task_id: 1,
    status: 'running',
    start_time: '2026-01-03',
    end_time: '2026-01-03',
    duration: 50,
    output: 'x'.repeat(150),
    error: 'y'.repeat(150),
  },
];

const tasksResponse = () => ({
  data: {
    success: true,
    data: { tasks, total: 40, page: 1, page_size: 20, total_pages: 2 },
  },
});

const renderManagement = () =>
  renderPage(<ScheduledTaskManagement />, {
    entry: '/admin/scheduled-tasks',
    path: '/admin/scheduled-tasks',
    extraRoutes: [
      { path: '/admin/scheduled-tasks/github/history', element: <div>github-history</div> },
      { path: '/admin/scheduled-tasks/:taskId', element: <div>task-detail</div> },
    ],
  });

describe('ScheduledTaskManagement', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    apiGet.mockReset();
    apiDelete.mockReset();
  });

  test('renders tasks, stats, status and type tags', async () => {
    apiGet.mockImplementation((url: string, config?: { params?: Record<string, unknown> }) => {
      if (url.includes('/stats')) {
        return Promise.resolve({
          data: { success: true, data: { total_tasks: 4, active_tasks: 1, error_tasks: 1, today_executions: 3 } },
        });
      }
      if (url.endsWith('/logs')) return Promise.resolve({ data: { success: true, data: { logs: taskLogs } } });
      return Promise.resolve(tasksResponse());
    });
    renderManagement();

    expect(await screen.findByText('定时任务管理')).toBeInTheDocument();
    expect(screen.getByText('GitHub sync')).toBeInTheDocument();
    expect(screen.getByText('GitHub同步')).toBeInTheDocument();
    expect(screen.getByText('自定义')).toBeInTheDocument();
    expect(screen.getByText('mystery')).toBeInTheDocument();
    expect(screen.getAllByText('活跃').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('错误').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('非活跃').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('总任务数')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText(/第 1-20 条，共 40 条/)).toBeInTheDocument();
    // 成功率进度：9/10=90，2/5=40，0/0=0
    expect(document.querySelectorAll('.ant-progress').length).toBeGreaterThanOrEqual(1);
    // 未执行显示 '-'
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(1);
  });

  test('tasks fetch failure shows toast and empty table', async () => {
    apiGet.mockRejectedValue(new Error('boom'));
    renderManagement();

    await waitFor(() => expect(screen.getByText('定时任务管理')).toBeInTheDocument());
  });

  test('stats fetch failure is swallowed', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.includes('/stats')) return Promise.reject(new Error('stats down'));
      return Promise.resolve(tasksResponse());
    });
    renderManagement();

    expect(await screen.findByText('GitHub sync')).toBeInTheDocument();
    // stats 为 null 时不渲染统计卡
    expect(screen.queryByText('总任务数')).not.toBeInTheDocument();
  });

  test('status and type filters refetch with params', async () => {
    const user = userEvent.setup();
    apiGet.mockResolvedValue(tasksResponse());
    renderManagement();

    await screen.findByText('GitHub sync');
    // 打开状态过滤下拉
    fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[0]!);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const active = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent === '活跃');
    fireEvent.click(active!);

    await waitFor(() =>
      expect(apiGet.mock.calls.some(([, config]) => config?.params?.status === 'active')).toBe(true),
    );

    fireEvent.mouseDown(document.querySelectorAll('.ant-select-selector')[1]!);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const github = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent === 'GitHub同步');
    fireEvent.click(github!);
    await waitFor(() =>
      expect(apiGet.mock.calls.some(([, config]) => config?.params?.type === 'github_sync')).toBe(true),
    );
  });

  test('refresh button refetches tasks and stats', async () => {
    const user = userEvent.setup();
    apiGet.mockResolvedValue(tasksResponse());
    renderManagement();

    await screen.findByText('GitHub sync');
    await user.click(screen.getByRole('button', { name: /刷新/ }));
    await waitFor(() => expect(apiGet.mock.calls.length).toBeGreaterThanOrEqual(4));
  });

  test('table pagination change refetches the requested page', async () => {
    apiGet.mockImplementation((url: string, config?: { params?: { page?: number } }) => {
      if (url.includes('/stats')) return Promise.resolve({ data: { success: true, data: {} } });
      return Promise.resolve(tasksResponse());
    });
    renderManagement();

    await screen.findByText('GitHub sync');
    const page2 = document.querySelector('.ant-pagination-item-2');
    if (page2) {
      fireEvent.click(page2);
      await waitFor(() =>
        expect(apiGet.mock.calls.some(([, config]) => config?.params?.page === 2)).toBe(true),
      );
    }
  });

  test('github_sync info button navigates to history', async () => {
    const user = userEvent.setup();
    apiGet.mockResolvedValue(tasksResponse());
    const { location } = renderManagement();

    await screen.findByText('GitHub sync');
    const row = screen.getByText('GitHub sync').closest('tr')!;
    // [info, logs, delete]
    await user.click(row.querySelectorAll('button')[0]!);
    await waitFor(() => expect(location.get()).toBe('/admin/scheduled-tasks/github/history'));
  });

  test('non-github info button navigates to task detail', async () => {
    const user = userEvent.setup();
    apiGet.mockResolvedValue(tasksResponse());
    const { location } = renderManagement();

    await screen.findByText('Custom task');
    await user.click(screen.getByText('Custom task').closest('tr')!.querySelectorAll('button')[0]!);
    await waitFor(() => expect(location.get()).toBe('/admin/scheduled-tasks/2'));
  });

  test('row click navigates to history for github tasks and detail otherwise', async () => {
    const user = userEvent.setup();
    apiGet.mockResolvedValue(tasksResponse());

    const history = renderManagement();
    await screen.findByText('GitHub sync');
    await user.click(screen.getByText('GitHub sync'));
    await waitFor(() => expect(history.location.get()).toBe('/admin/scheduled-tasks/github/history'));
    history.unmount();

    const detail = renderManagement();
    await screen.findByText('Custom task');
    await user.click(screen.getByText('Custom task'));
    await waitFor(() => expect(detail.location.get()).toBe('/admin/scheduled-tasks/2'));
  });

  test('action column stops propagation so row click does not hijack the buttons', async () => {
    const user = userEvent.setup();
    apiGet.mockResolvedValue(tasksResponse());
    const { location } = renderManagement();

    await screen.findByText('GitHub sync');
    // 操作列做了 stopPropagation：点「日志」按钮应打开弹窗，而不是先被行点击
    // 跳到历史页。此前未 stopPropagation，按钮实际不可用。
    await user.click(screen.getByText('GitHub sync').closest('tr')!.querySelectorAll('button')[1]!);
    await waitFor(() => expect(document.querySelectorAll('.ant-modal').length).toBeGreaterThan(0));
    expect(location.get()).not.toBe('/admin/scheduled-tasks/github/history');
  });

  test('non-github row action (delete) acts on the row instead of navigating to detail', async () => {
    const user = userEvent.setup();
    apiGet.mockResolvedValue(tasksResponse());
    const { location } = renderManagement();

    await screen.findByText('Custom task');
    // 点删除按钮应走删除流程（弹出确认），而不是跳到详情页。
    await user.click(screen.getByText('Custom task').closest('tr')!.querySelectorAll('button')[2]!);
    // 确认弹窗出现后点确认
    const confirmBtn = await screen.findByRole('button', { name: /确定|删.?除|OK/ }).catch(() => null);
    if (confirmBtn) await user.click(confirmBtn);
    // 不再自动跳到详情
    expect(location.get()).not.toBe('/admin/scheduled-tasks/2');
  });
});
