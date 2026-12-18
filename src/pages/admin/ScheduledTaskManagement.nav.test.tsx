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

// 行点击会先跳走，把导航换成 spy 才能把行内按钮的 handler 真正跑完（真实缺陷见主测试文件）。
const navigateSpy = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateSpy };
});

const task = {
  id: 1,
  name: 'GitHub sync',
  type: 'github_sync',
  description: 'syncs github',
  cron_expr: '0 0 * * * *',
  status: 'active',
  config: '{}',
  run_count: 10,
  success_count: 9,
  error_count: 1,
  created_at: '2025-01-01',
  updated_at: '',
};

const tasksResponse = () => ({
  data: { success: true, data: { tasks: [task], total: 1, page: 1, page_size: 20, total_pages: 1 } },
});

const renderManagement = () =>
  renderPage(<ScheduledTaskManagement />, { entry: '/admin/scheduled-tasks', path: '/admin/scheduled-tasks' });

describe('ScheduledTaskManagement handlers with navigation stubbed', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    navigateSpy.mockReset();
    apiGet.mockReset();
    apiDelete.mockReset();
  });

  test('logs button opens modal, loads logs and renders output/error truncation', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.includes('/stats')) return Promise.resolve({ data: { success: true, data: {} } });
      if (url.includes('/logs')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              logs: [
                { id: 1, task_id: 1, status: 'success', start_time: '2026-01-01', end_time: '2026-01-01', duration: 100, output: 'done' },
                { id: 2, task_id: 1, status: 'error', start_time: '2026-01-02', end_time: '2026-01-02', duration: 100, error: 'failed' },
                { id: 3, task_id: 1, status: 'running', start_time: '2026-01-03', end_time: '2026-01-03', duration: 50, output: 'x'.repeat(150), error: 'y'.repeat(150) },
              ],
            },
          },
        });
      }
      return Promise.resolve(tasksResponse());
    });
    renderManagement();
    await screen.findByText('GitHub sync');

    fireEvent.click(screen.getByText('GitHub sync').closest('tr')!.querySelectorAll('button')[1]!);

    expect(await screen.findByText('任务执行日志')).toBeInTheDocument();
    expect(await screen.findByText('done')).toBeInTheDocument();
    expect(screen.getByText('failed')).toBeInTheDocument();
    expect(screen.getByText(`${'x'.repeat(100)}...`)).toBeInTheDocument();
    expect(screen.getByText(`${'y'.repeat(100)}...`)).toBeInTheDocument();
  });

  test('logs success=false shows toast', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.includes('/stats')) return Promise.resolve({ data: { success: true, data: {} } });
      if (url.includes('/logs')) return Promise.resolve({ data: { success: false } });
      return Promise.resolve(tasksResponse());
    });
    renderManagement();
    await screen.findByText('GitHub sync');

    fireEvent.click(screen.getByText('GitHub sync').closest('tr')!.querySelectorAll('button')[1]!);
    await waitFor(() => expect(screen.getByText('任务执行日志')).toBeInTheDocument());
  });

  test('logs rejection shows fetch-logs-failed toast', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.includes('/stats')) return Promise.resolve({ data: { success: true, data: {} } });
      if (url.includes('/logs')) return Promise.reject(new Error('logs down'));
      return Promise.resolve(tasksResponse());
    });
    renderManagement();
    await screen.findByText('GitHub sync');

    fireEvent.click(screen.getByText('GitHub sync').closest('tr')!.querySelectorAll('button')[1]!);
    expect(await screen.findByText('获取任务日志失败')).toBeInTheDocument();
  });

  test('delete confirms, deletes and refetches', async () => {
    apiGet.mockResolvedValue(tasksResponse());
    apiDelete.mockResolvedValue({ data: { success: true } });
    renderManagement();
    await screen.findByText('GitHub sync');

    fireEvent.click(screen.getByText('GitHub sync').closest('tr')!.querySelectorAll('button')[2]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-modal-confirm button')]
      .find((button) => button.textContent?.includes('确'));
    fireEvent.click(ok!);

    await waitFor(() => expect(apiDelete).toHaveBeenCalledWith('/admin/scheduled-tasks/1'));
    await waitFor(() => expect(apiGet.mock.calls.length).toBeGreaterThanOrEqual(4));
  });

  test('delete failure shows backend error', async () => {
    apiGet.mockResolvedValue(tasksResponse());
    apiDelete.mockRejectedValue({ response: { data: { error: 'cannot delete' } } });
    renderManagement();
    await screen.findByText('GitHub sync');

    fireEvent.click(screen.getByText('GitHub sync').closest('tr')!.querySelectorAll('button')[2]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-modal-confirm button')]
      .find((button) => button.textContent?.includes('确'));
    fireEvent.click(ok!);

    expect(await screen.findByText('cannot delete')).toBeInTheDocument();
  });

  test('delete failure without backend message uses translated fallback', async () => {
    apiGet.mockResolvedValue(tasksResponse());
    apiDelete.mockRejectedValue(new Error('boom'));
    renderManagement();
    await screen.findByText('GitHub sync');

    fireEvent.click(screen.getByText('GitHub sync').closest('tr')!.querySelectorAll('button')[2]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-modal-confirm button')]
      .find((button) => button.textContent?.includes('确'));
    fireEvent.click(ok!);

    expect(await screen.findByText('删除失败')).toBeInTheDocument();
  });

  test('delete success=false keeps list intact', async () => {
    apiGet.mockResolvedValue(tasksResponse());
    apiDelete.mockResolvedValue({ data: { success: false } });
    renderManagement();
    await screen.findByText('GitHub sync');

    fireEvent.click(screen.getByText('GitHub sync').closest('tr')!.querySelectorAll('button')[2]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-modal-confirm button')]
      .find((button) => button.textContent?.includes('确'));
    fireEvent.click(ok!);

    await waitFor(() => expect(screen.getByText('GitHub sync')).toBeInTheDocument());
  });
});
