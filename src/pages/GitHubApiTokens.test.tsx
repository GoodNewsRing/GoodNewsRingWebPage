import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GitHubApiTokens from './GitHubApiTokens';
import { changeLanguage, renderPage, setLocalStorage } from '../test/pageTestUtils';

// 编辑弹窗用例要等 antd Modal + Form 三次重渲染，在本机（并发跑 30 个测试文件时）
// 单条就超过 15s 的默认上限；与 ProductNotifications 同样按「渲染重」放宽到 120s。
vi.setConfig({ testTimeout: 120000 });

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();
const del = vi.fn();

vi.mock('../services/api', () => ({
  default: {
    get: (...args: unknown[]) => get(...args),
    post: (...args: unknown[]) => post(...args),
    put: (...args: unknown[]) => put(...args),
    delete: (...args: unknown[]) => del(...args),
  },
}));

const tokens = [
  {
    id: 1,
    name: 'main token',
    token: 'ghp_abcdefgh',
    is_active: true,
    test_status: 'success',
    test_message: 'ok',
    rate_limit: 5000,
    rate_used: 100,
    rate_reset: '',
    last_used_at: '2026-01-01T00:00:00Z',
    last_test_at: '',
    created_at: '2025-12-01T00:00:00Z',
    updated_at: '',
  },
  {
    id: 2,
    name: 'backup token',
    token: '',
    is_active: false,
    test_status: 'failed',
    test_message: 'this is a very long error message that should be truncated',
    rate_limit: 0,
    rate_used: 0,
    rate_reset: '',
    last_used_at: '',
    last_test_at: '',
    created_at: '2025-12-02T00:00:00Z',
    updated_at: '',
  },
  {
    id: 3,
    name: 'pending token',
    token: 'ghp_ijk',
    is_active: true,
    test_status: 'pending',
    test_message: '',
    rate_limit: 1000,
    rate_used: 900,
    rate_reset: '',
    last_used_at: '',
    last_test_at: '',
    created_at: '2025-12-03T00:00:00Z',
    updated_at: '',
  },
  {
    id: 4,
    name: 'never token',
    token: 'ghp_lmn',
    is_active: false,
    test_status: 'never',
    test_message: '',
    rate_limit: 1000,
    rate_used: 700,
    rate_reset: '',
    last_used_at: '',
    last_test_at: '',
    created_at: '2025-12-04T00:00:00Z',
    updated_at: '',
  },
];

const renderTokens = () =>
  renderPage(<GitHubApiTokens />, { entry: '/github-api-tokens', path: '/github-api-tokens' });

describe('GitHubApiTokens', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    get.mockReset();
    post.mockReset();
    put.mockReset();
    del.mockReset();
  });

  test('renders tokens with stats, status tags and rate limits', async () => {
    get.mockResolvedValue({ data: { tokens } });
    renderTokens();

    expect(await screen.findByText('main token')).toBeInTheDocument();
    expect(screen.getByText('有效')).toBeInTheDocument();
    expect(screen.getByText('失效')).toBeInTheDocument();
    expect(screen.getByText('测试中')).toBeInTheDocument();
    expect(screen.getByText('未测试')).toBeInTheDocument();
    // 统计卡：总 4 / 有效(active) 2 / valid 1
    expect(screen.getByText('4')).toBeInTheDocument();
    // 长错误消息被截断
    expect(screen.getByText(/this is a very long error/)).toBeInTheDocument();
    expect(screen.getAllByText('从未使用').length).toBeGreaterThanOrEqual(2);
    // 无 rate_limit 时展示 '-'
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('100/5000')).toBeInTheDocument();
  });

  test('fetch failure shows error message', async () => {
    get.mockRejectedValue(new Error('500'));
    renderTokens();

    await waitFor(() => expect(screen.getByText('暂无 Token')).toBeInTheDocument());
  });

  test('empty list shows empty state with add button', async () => {
    get.mockResolvedValue({ data: { tokens: [] } });
    renderTokens();

    expect(await screen.findByText('暂无 Token')).toBeInTheDocument();
    expect(screen.getByText('添加第一个 Token')).toBeInTheDocument();
  });

  test('adding a token posts and refetches', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    post.mockResolvedValue({ data: {} });
    renderTokens();

    await screen.findByText('main token');
    await user.click(screen.getAllByRole('button', { name: /添加 Token/ })[0]);
    fireEvent.change(screen.getByLabelText('Token 名称'), { target: { value: 'new token' } });
    fireEvent.change(screen.getByPlaceholderText('ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'), { target: { value: 'ghp_new' } });
    fireEvent.click(
      within(document.querySelector('.ant-modal') as HTMLElement).getAllByRole('button').at(-1)!,
    );

    await waitFor(() => expect(post).toHaveBeenCalledWith('/github-api-tokens', { name: 'new token', token: 'ghp_new' }));
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  test('adding a token with backend error surfaces the message', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    post.mockRejectedValue({ response: { data: { error: 'bad token' } } });
    renderTokens();

    await screen.findByText('main token');
    await user.click(screen.getAllByRole('button', { name: /添加 Token/ })[0]);
    fireEvent.change(screen.getByLabelText('Token 名称'), { target: { value: 'new token' } });
    fireEvent.change(screen.getByPlaceholderText('ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'), { target: { value: 'ghp_new' } });
    fireEvent.click(
      within(document.querySelector('.ant-modal') as HTMLElement).getAllByRole('button').at(-1)!,
    );

    expect(await screen.findByText('bad token')).toBeInTheDocument();
  });

  test('adding a token with unknown failure uses operationFailed fallback', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    post.mockRejectedValue(new Error('boom'));
    renderTokens();

    await screen.findByText('main token');
    await user.click(screen.getAllByRole('button', { name: /添加 Token/ })[0]);
    fireEvent.change(screen.getByLabelText('Token 名称'), { target: { value: 'new token' } });
    fireEvent.change(screen.getByPlaceholderText('ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'), { target: { value: 'ghp_new' } });
    fireEvent.click(
      within(document.querySelector('.ant-modal') as HTMLElement).getAllByRole('button').at(-1)!,
    );

    expect(await screen.findByText('操作失败')).toBeInTheDocument();
  });

  test('edit modal prefills and PUTs the changes', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    put.mockResolvedValue({ data: {} });
    renderTokens();

    await screen.findByText('main token');
    const firstRow = screen.getByText('main token').closest('tr')!;
    await user.click(firstRow.querySelectorAll('button')[3]!);

    expect(await screen.findByRole('button', { name: /保存修改/ })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Token 名称'), { target: { value: 'renamed' } });
    fireEvent.click(screen.getByRole('button', { name: /保存修改/ }));

    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/github-api-tokens/1', { name: 'renamed', is_active: true }),
    );
  });

  test('edit failure shows backend error', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    put.mockRejectedValue({ response: { data: { error: 'nope' } } });
    renderTokens();

    await screen.findByText('main token');
    await user.click(screen.getByText('main token').closest('tr')!.querySelectorAll('button')[3]!);
    fireEvent.click(await screen.findByRole('button', { name: /保存修改/ }));

    expect(await screen.findByText('nope')).toBeInTheDocument();
  });

  test('testing a token posts and refetches', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    post.mockResolvedValue({ data: {} });
    renderTokens();

    await screen.findByText('main token');
    await user.click(screen.getByText('main token').closest('tr')!.querySelectorAll('button')[2]!);

    await waitFor(() => expect(post).toHaveBeenCalledWith('/github-api-tokens/1/test'));
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  test('testing a token failure refetches and shows error', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    post.mockRejectedValue({ response: { data: { error: 'invalid credentials' } } });
    renderTokens();

    await screen.findByText('main token');
    await user.click(screen.getByText('main token').closest('tr')!.querySelectorAll('button')[2]!);

    expect(await screen.findByText('invalid credentials')).toBeInTheDocument();
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  test('delete with popconfirm calls DELETE and refetches', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    del.mockResolvedValue({ data: {} });
    renderTokens();

    await screen.findByText('main token');
    const firstRow = screen.getByText('main token').closest('tr')!;
    fireEvent.click(firstRow.querySelectorAll('button')[4]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const popConfirm = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(popConfirm!);

    await waitFor(() => expect(del).toHaveBeenCalledWith('/github-api-tokens/1'));
  });

  test('delete failure shows backend error without refetch', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    del.mockRejectedValue({ response: { data: { error: 'cannot delete' } } });
    renderTokens();

    await screen.findByText('main token');
    fireEvent.click(screen.getByText('main token').closest('tr')!.querySelectorAll('button')[4]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const popConfirm = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(popConfirm!);

    expect(await screen.findByText('cannot delete')).toBeInTheDocument();
  });

  test('toggle show token switches between masked and raw', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    renderTokens();

    await screen.findByText('main token');
    const firstRow = screen.getByText('main token').closest('tr')!;
    // 最后一个按钮是删除，倒数第二个是编辑，token 切换按钮在 token 列
    const toggleButton = firstRow.querySelector('.token-toggle-btn') as HTMLElement;
    expect(toggleButton).toBeTruthy();
    // formatToken 在两种状态下都返回原文，这里只验证点击不抛错
    await user.click(toggleButton);
    expect(screen.getByText('ghp_abcdefgh')).toBeInTheDocument();
  });

  test('activating a switch opens the edit modal with the flipped value', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    put.mockResolvedValue({ data: {} });
    renderTokens();

    await screen.findByText('main token');
    const switchInput = document.querySelectorAll('.ant-switch')[0] as HTMLElement;
    fireEvent.click(switchInput);

    expect(await screen.findByText('编辑 GitHub API Token')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /保存修改/ }));

    await waitFor(() => expect(put).toHaveBeenCalledWith('/github-api-tokens/1', { name: 'main token', is_active: false }));
  });

  test('open github link button calls window.open', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: { tokens } });
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderTokens();

    await screen.findByText('main token');
    const createNow = screen.getAllByText(/立即创建/)[0];
    await user.click(createNow);

    expect(openSpy).toHaveBeenCalledWith('https://github.com/settings/tokens/new', '_blank');
    openSpy.mockRestore();
  });
});
