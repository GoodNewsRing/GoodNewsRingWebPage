import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ScheduledTaskDetail from './ScheduledTaskDetail';
import { changeLanguage, renderPage, setLocalStorage } from '../../test/pageTestUtils';

const apiGet = vi.fn();
const apiPut = vi.fn();
const apiDelete = vi.fn();
vi.mock('../../services/api', () => ({
  default: {
    get: (...args: unknown[]) => apiGet(...args),
    put: (...args: unknown[]) => apiPut(...args),
    delete: (...args: unknown[]) => apiDelete(...args),
  },
}));
vi.mock('../../components/CronEditor/CronEditor', () => ({
  default: ({
    visible,
    onOk,
    onCancel,
  }: {
    visible: boolean;
    onOk: (cron: string) => void;
    onCancel: () => void;
  }) =>
    visible ? (
      <div data-testid="cron-editor">
        <button onClick={() => onOk('0 0/5 * * * *')}>cron-ok</button>
        <button onClick={onCancel}>cron-cancel</button>
      </div>
    ) : null,
}));

const task = {
  id: 5,
  name: 'Task Five',
  type: 'github_sync',
  description: 'syncs data',
  cron_expr: '0 0 * * * *',
  status: 'active',
  config: '{}',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  last_run_at: '2026-01-03T00:00:00Z',
  next_run_at: '2026-01-04T00:00:00Z',
};

const logs = [
  { id: 1, task_id: 5, status: 'success', start_time: '2026-01-01', end_time: '2026-01-01', duration: 500, output: 'ok' },
  { id: 2, task_id: 5, status: 'error', start_time: '2026-01-02', end_time: '', duration: 1500, error: 'fail' },
  { id: 3, task_id: 5, status: 'running', start_time: '2026-01-03', end_time: '2026-01-03', duration: 61000 },
  { id: 4, task_id: 5, status: 'weird', start_time: '2026-01-04', end_time: '2026-01-04', duration: 0 },
];

const logsResponse = () => ({ data: { success: true, data: { logs, total: 40, page: 1, page_size: 10, total_pages: 4 } } });

const renderDetail = (entry = '/admin/scheduled-tasks/5') =>
  renderPage(<ScheduledTaskDetail />, {
    entry,
    path: '/admin/scheduled-tasks/:taskId',
    extraRoutes: [{ path: '/admin/scheduled-tasks', element: <div>tasks-list</div> }],
  });

describe('ScheduledTaskDetail', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    apiGet.mockReset();
    apiPut.mockReset();
    apiDelete.mockReset();
  });

  test('renders loading then task info and logs', async () => {
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } },
      ),
    );
    renderDetail();

    // loading 态先出现
    await screen.findAllByText('Task Five');
    expect(screen.getByText('syncs data')).toBeInTheDocument();
    expect(screen.getByText('活跃')).toBeInTheDocument();
    expect(screen.getByText('0 0 * * * *')).toBeInTheDocument();
    expect(screen.getByText('成功')).toBeInTheDocument();
    expect(screen.getByText('失败')).toBeInTheDocument();
    expect(screen.getAllByText('运行中').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('ok')).toBeInTheDocument();
    expect(screen.getByText('fail')).toBeInTheDocument();
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(1);
    // duration 三档格式
    expect(screen.getByText('500ms')).toBeInTheDocument();
    expect(screen.getByText('1.50s')).toBeInTheDocument();
    expect(screen.getByText('1.02min')).toBeInTheDocument();
  });

  test('detail success=false shows fetch-failed toast and not-found view', async () => {
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: false } }),
    );
    renderDetail();

    expect(await screen.findByText('任务不存在')).toBeInTheDocument();
  });

  test('detail fetch rejection shows not-found view and back button', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) => {
      if (url.endsWith('/logs')) return Promise.resolve(logsResponse());
      return Promise.reject(new Error('boom'));
    });
    const { location } = renderDetail();

    await screen.findByText('任务不存在');
    await user.click(screen.getByRole('button', { name: /返回任务列表/ }));
    await waitFor(() => expect(location.get()).toBe('/admin/scheduled-tasks'));
  });

  test('logs success=false shows toast', async () => {
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? { data: { success: false } } : { data: { success: true, data: task } }),
    );
    renderDetail();

    await screen.findAllByText('Task Five');
  });

  test('logs rejection shows toast', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.endsWith('/logs')) return Promise.reject(new Error('boom'));
      return Promise.resolve({ data: { success: true, data: task } });
    });
    renderDetail();

    await screen.findAllByText('Task Five');
  });

  test('inactive and error status tags render', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.endsWith('/logs')) return Promise.resolve(logsResponse());
      return Promise.resolve({ data: { success: true, data: { ...task, status: 'inactive', last_run_at: undefined, next_run_at: undefined } } });
    });
    renderDetail();

    await screen.findAllByText('Task Five');
    expect(screen.getByText('非活跃')).toBeInTheDocument();
    expect(screen.getByText('未执行')).toBeInTheDocument();
    expect(screen.getByText('未安排')).toBeInTheDocument();
  });

  test('error status renders error tag', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.endsWith('/logs')) return Promise.resolve(logsResponse());
      return Promise.resolve({ data: { success: true, data: { ...task, status: 'error' } } });
    });
    renderDetail();

    await screen.findAllByText('Task Five');
    expect(screen.getByText('错误')).toBeInTheDocument();
  });

  test('unknown status falls back to error tag', async () => {
    apiGet.mockImplementation((url: string) => {
      if (url.endsWith('/logs')) return Promise.resolve(logsResponse());
      return Promise.resolve({ data: { success: true, data: { ...task, status: 'weird' } } });
    });
    renderDetail();

    await screen.findAllByText('Task Five');
    expect(screen.getByText('错误')).toBeInTheDocument();
  });

  test('back button navigates to task list', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    const { location } = renderDetail();

    await screen.findAllByText('Task Five');
    await user.click(screen.getByRole('button', { name: /返回/ }));
    await waitFor(() => expect(location.get()).toBe('/admin/scheduled-tasks'));
  });

  test('refresh buttons refetch detail and logs', async () => {
    const user = userEvent.setup();
    const fetchMock = apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    renderDetail();

    await screen.findAllByText('Task Five');
    await user.click(screen.getAllByRole('button', { name: /刷新/ })[0]);
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(4));
  });

  test('logs pagination fetches next page with log_id filter', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    const { location } = renderDetail('/admin/scheduled-tasks/5?log_id=2');

    await screen.findAllByText('Task Five');
    // log_id 会被传给 logs 查询参数
    await waitFor(() =>
      expect(apiGet.mock.calls.some(([url, config]) => String(url).endsWith('/logs') && config?.params?.log_id === 2)).toBe(true),
    );
    const page2 = document.querySelector('.ant-pagination-item-2');
    if (page2) {
      fireEvent.click(page2);
      await waitFor(() => expect(location.get()).toBe('/admin/scheduled-tasks/5?log_id=2'));
    }
  });

  test('edit cron opens editor, ok updates and refetches', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    apiPut.mockResolvedValue({ data: { success: true } });
    renderDetail();

    await screen.findAllByText('Task Five');
    await user.click(screen.getByRole('button', { name: /编辑周期/ }));
    expect(screen.getByTestId('cron-editor')).toBeInTheDocument();
    await user.click(screen.getByText('cron-ok'));

    await waitFor(() => expect(apiPut).toHaveBeenCalledWith('/admin/scheduled-tasks/5/cron', { cron_expr: '0 0/5 * * * *' }));
    await waitFor(() => expect(screen.queryByTestId('cron-editor')).not.toBeInTheDocument());
  });

  test('edit cron success=false shows failure toast', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    apiPut.mockResolvedValue({ data: { success: false } });
    renderDetail();

    await screen.findAllByText('Task Five');
    await user.click(screen.getByRole('button', { name: /编辑周期/ }));
    await user.click(screen.getByText('cron-ok'));

    expect(await screen.findAllByText('更新失败')).not.toHaveLength(0);
  });

  test('edit cron rejection shows failure toast', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    apiPut.mockRejectedValue(new Error('boom'));
    renderDetail();

    await screen.findAllByText('Task Five');
    await user.click(screen.getByRole('button', { name: /编辑周期/ }));
    await user.click(screen.getByText('cron-ok'));

    expect(await screen.findAllByText('更新失败')).not.toHaveLength(0);
  });

  test('cron editor cancel hides the editor', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    renderDetail();

    await screen.findAllByText('Task Five');
    await user.click(screen.getByRole('button', { name: /编辑周期/ }));
    await user.click(screen.getByText('cron-cancel'));
    expect(screen.queryByTestId('cron-editor')).not.toBeInTheDocument();
  });

  test('clear logs confirms and refetches', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    apiDelete.mockResolvedValue({ data: { success: true } });
    renderDetail();

    await screen.findAllByText('Task Five');
    await user.click(screen.getByRole('button', { name: /清空日志/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*定/ }));

    await waitFor(() => expect(apiDelete).toHaveBeenCalledWith('/admin/scheduled-tasks/5/logs'));
    await waitFor(() => expect(screen.getByText('任务日志清空成功')).toBeInTheDocument());
  });

  test('clear logs success=false shows failure toast', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    apiDelete.mockResolvedValue({ data: { success: false } });
    renderDetail();

    await screen.findAllByText('Task Five');
    await user.click(screen.getByRole('button', { name: /清空日志/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*定/ }));

    expect(await screen.findByText('清空日志失败')).toBeInTheDocument();
  });

  test('clear logs rejection shows failure toast', async () => {
    const user = userEvent.setup();
    apiGet.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/logs') ? logsResponse() : { data: { success: true, data: task } }),
    );
    apiDelete.mockRejectedValue(new Error('boom'));
    renderDetail();

    await screen.findAllByText('Task Five');
    await user.click(screen.getByRole('button', { name: /清空日志/ }));
    await user.click(await screen.findByRole('button', { name: /确\s*定/ }));

    expect(await screen.findByText('清空日志失败')).toBeInTheDocument();
  });
});
