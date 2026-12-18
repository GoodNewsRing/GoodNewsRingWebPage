import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const getUserMessages = vi.fn();

vi.mock('../services/api', () => ({
  apiService: {
    getUserMessages: (...args: unknown[]) => getUserMessages(...args),
    markMessageAsRead: vi.fn(),
    markAllMessagesAsRead: vi.fn(),
    deleteMessage: vi.fn(),
  },
}));

import Messages from './Messages';

const message = (id: number) => ({
  id,
  type: 'system',
  title: `message ${id}`,
  content: 'body',
  status: 'unread',
  created_at: '2026-10-01T00:00:00Z',
});

// 第 2 页有数据，这样分页控件才会出现，才能把页码拨到第 2 页。
const pageOf = (page: number) => ({
  messages: [message(page)],
  total: 40,
});

describe('Messages filter paging', () => {
  beforeEach(() => {
    getUserMessages.mockReset();
    getUserMessages.mockImplementation((page: number) => Promise.resolve(pageOf(page)));
  });

  test('resets to page 1 when the unread filter is toggled from a later page', async () => {
    const user = userEvent.setup();
    render(<Messages />);

    // 初始加载是第 1 页、不过滤。
    expect(await screen.findByText('message 1')).toBeInTheDocument();

    // antd Pagination 的页码是按钮，点「2」把页码拨走。
    await user.click(screen.getByRole('listitem', { name: '2' }));
    expect(await screen.findByText('message 2')).toBeInTheDocument();

    const callsBefore = getUserMessages.mock.calls.length;

    // 切到「只看未读」。如果页码不回到 1，这里会带着 page=2 去请求，
    // 未读不足两页时服务端返回空列表，页面就显示「没有消息」。
    await user.click(screen.getByRole('button', { name: /unread/i }));

    const callsAfter = getUserMessages.mock.calls.slice(callsBefore);
    expect(callsAfter).toContainEqual([1, 20, 'unread']);
    expect(callsAfter.some((call) => call[0] !== 1 && call[2] === 'unread')).toBe(false);
  });
});
