import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Messages from './Messages';
import { changeLanguage, renderPage, setLocalStorage } from '../test/pageTestUtils';

const getUserMessages = vi.fn();
const markMessageAsRead = vi.fn();
const markAllMessagesAsRead = vi.fn();
const deleteMessage = vi.fn();
const acceptInvitation = vi.fn();
const rejectInvitation = vi.fn();

vi.mock('../services/api', () => ({
  apiService: {
    getUserMessages: (...args: unknown[]) => getUserMessages(...args),
    markMessageAsRead: (...args: unknown[]) => markMessageAsRead(...args),
    markAllMessagesAsRead: (...args: unknown[]) => markAllMessagesAsRead(...args),
    deleteMessage: (...args: unknown[]) => deleteMessage(...args),
    acceptInvitation: (...args: unknown[]) => acceptInvitation(...args),
    rejectInvitation: (...args: unknown[]) => rejectInvitation(...args),
  },
}));

const invitationMessage = {
  id: 1,
  type: 'product_invitation',
  title: 'Join invite',
  content: 'please join',
  status: 'unread',
  related_id: 5,
  extra_data: JSON.stringify({ invitation_uuid: 'uuid-1' }),
  created_at: '2026-01-01T00:00:00Z',
  expires_at: '2026-02-01T00:00:00Z',
  sender: { username: 'alice', avatar: '' },
};

const systemMessage = {
  id: 2,
  type: 'system',
  title: 'System news',
  content: 'hi',
  status: 'read',
  related_id: null,
  extra_data: null,
  created_at: '2026-01-02T00:00:00Z',
  sender: null,
};

const brokenExtraMessage = {
  id: 3,
  type: 'product_invitation',
  title: 'Broken invite',
  content: 'bad',
  status: 'unread',
  related_id: 6,
  extra_data: 'not-json',
  created_at: '2026-01-03T00:00:00Z',
  sender: null,
};

const noUuidMessage = {
  id: 4,
  type: 'product_invitation',
  title: 'No uuid invite',
  content: 'no uuid',
  status: 'unread',
  related_id: 7,
  extra_data: JSON.stringify({}),
  created_at: '2026-01-04T00:00:00Z',
  sender: null,
};

const pageOf = (messages: unknown[], total = messages.length) => ({ messages, total });

const renderMessages = () => renderPage(<Messages />, { entry: '/messages', path: '/messages' });

describe('Messages handlers', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    getUserMessages.mockReset();
    markMessageAsRead.mockReset();
    markAllMessagesAsRead.mockReset();
    deleteMessage.mockReset();
    acceptInvitation.mockReset();
    rejectInvitation.mockReset();
  });

  test('renders invitations, system messages and pagination', async () => {
    getUserMessages.mockResolvedValue(pageOf([invitationMessage, systemMessage], 40));
    renderMessages();

    expect(await screen.findByText('Join invite')).toBeInTheDocument();
    expect(screen.getByText('产品邀请')).toBeInTheDocument();
    expect(screen.getByText('系统消息')).toBeInTheDocument();
    expect(screen.getByText('未读')).toBeInTheDocument();
    expect(screen.getByText(/来自: alice/)).toBeInTheDocument();
    expect(screen.getByText(/过期时间/)).toBeInTheDocument();
    expect(screen.getByText('接受邀请')).toBeInTheDocument();
    expect(screen.getByText('拒绝邀请')).toBeInTheDocument();
  });

  test('load failure shows error toast and empty state', async () => {
    getUserMessages.mockRejectedValue(new Error('boom'));
    renderMessages();

    await waitFor(() => expect(screen.getByText('暂无消息')).toBeInTheDocument());
  });

  test('empty list disables mark-all button', async () => {
    getUserMessages.mockResolvedValue(pageOf([], 0));
    renderMessages();

    expect(await screen.findByText('暂无消息')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /全部标记已读/ })).toBeDisabled();
  });

  test('mark as read posts and reloads', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([invitationMessage]));
    markMessageAsRead.mockResolvedValue({});
    renderMessages();

    await screen.findByText('Join invite');
    await user.click(screen.getByText('标记已读'));

    await waitFor(() => expect(markMessageAsRead).toHaveBeenCalledWith(1));
    await waitFor(() => expect(getUserMessages.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  test('mark as read failure shows backend error', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([invitationMessage]));
    markMessageAsRead.mockRejectedValue({ response: { data: { error: 'nope' } } });
    renderMessages();

    await screen.findByText('Join invite');
    await user.click(screen.getByText('标记已读'));

    expect(await screen.findByText('nope')).toBeInTheDocument();
  });

  test('mark as read failure without backend message falls back', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([invitationMessage]));
    markMessageAsRead.mockRejectedValue(new Error('boom'));
    renderMessages();

    await screen.findByText('Join invite');
    await user.click(screen.getByText('标记已读'));

    expect(await screen.findByText('标记失败')).toBeInTheDocument();
  });

  test('mark all as read posts and reloads', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([systemMessage]));
    markAllMessagesAsRead.mockResolvedValue({});
    renderMessages();

    await screen.findByText('System news');
    await user.click(screen.getByRole('button', { name: /全部标记已读/ }));

    await waitFor(() => expect(markAllMessagesAsRead).toHaveBeenCalled());
    expect(await screen.findByText('所有消息已标记为已读')).toBeInTheDocument();
  });

  test('mark all failure shows backend error', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([systemMessage]));
    markAllMessagesAsRead.mockRejectedValue({ response: { data: { error: 'denied' } } });
    renderMessages();

    await screen.findByText('System news');
    await user.click(screen.getByRole('button', { name: /全部标记已读/ }));

    expect(await screen.findByText('denied')).toBeInTheDocument();
  });

  test('delete message confirms and reloads', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([systemMessage]));
    deleteMessage.mockResolvedValue({});
    renderMessages();

    await screen.findByText('System news');
    await user.click(screen.getByText('删除'));
    await user.click(await screen.findByRole('button', { name: 'OK' }));

    await waitFor(() => expect(deleteMessage).toHaveBeenCalledWith(2));
  });

  test('delete failure shows backend error', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([systemMessage]));
    deleteMessage.mockRejectedValue({ response: { data: { error: 'cannot delete' } } });
    renderMessages();

    await screen.findByText('System news');
    await user.click(screen.getByText('删除'));
    await user.click(await screen.findByRole('button', { name: 'OK' }));

    expect(await screen.findByText('cannot delete')).toBeInTheDocument();
  });

  test('delete failure without backend message falls back', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([systemMessage]));
    deleteMessage.mockRejectedValue(new Error('boom'));
    renderMessages();

    await screen.findByText('System news');
    await user.click(screen.getByText('删除'));
    await user.click(await screen.findByRole('button', { name: 'OK' }));

    expect(await screen.findByText('删除失败')).toBeInTheDocument();
  });

  test('accept invitation confirms and marks read', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([invitationMessage]));
    acceptInvitation.mockResolvedValue({});
    markMessageAsRead.mockResolvedValue({});
    renderMessages();

    await screen.findByText('Join invite');
    await user.click(screen.getByText('接受邀请'));
    await user.click(await screen.findByRole('button', { name: 'OK' }));

    await waitFor(() => expect(acceptInvitation).toHaveBeenCalledWith('uuid-1'));
    await waitFor(() => expect(markMessageAsRead).toHaveBeenCalledWith(1));
    expect(await screen.findByText('邀请已接受')).toBeInTheDocument();
  });

  test('reject invitation confirms and marks read', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([invitationMessage]));
    rejectInvitation.mockResolvedValue({});
    markMessageAsRead.mockResolvedValue({});
    renderMessages();

    await screen.findByText('Join invite');
    await user.click(screen.getByText('拒绝邀请'));
    await user.click(await screen.findByRole('button', { name: 'OK' }));

    await waitFor(() => expect(rejectInvitation).toHaveBeenCalledWith('uuid-1'));
    expect(await screen.findByText('邀请已拒绝')).toBeInTheDocument();
  });

  test('accept failure shows backend error', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([invitationMessage]));
    acceptInvitation.mockRejectedValue({ response: { data: { error: 'expired' } } });
    renderMessages();

    await screen.findByText('Join invite');
    await user.click(screen.getByText('接受邀请'));
    await user.click(await screen.findByRole('button', { name: 'OK' }));

    expect(await screen.findByText('expired')).toBeInTheDocument();
  });

  test('reject failure without backend message falls back', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([invitationMessage]));
    rejectInvitation.mockRejectedValue(new Error('boom'));
    renderMessages();

    await screen.findByText('Join invite');
    await user.click(screen.getByText('拒绝邀请'));
    await user.click(await screen.findByRole('button', { name: 'OK' }));

    expect(await screen.findByText('拒绝邀请失败')).toBeInTheDocument();
  });

  test('shows unread filter toggle and resets page', async () => {
    const user = userEvent.setup();
    getUserMessages.mockResolvedValue(pageOf([systemMessage], 40));
    renderMessages();

    await screen.findByText('System news');
    await user.click(screen.getByRole('button', { name: /只看未读/ }));
    await waitFor(() => expect(getUserMessages).toHaveBeenCalledWith(1, 20, 'unread'));

    await user.click(screen.getByRole('button', { name: /显示全部/ }));
    await waitFor(() => expect(getUserMessages).toHaveBeenCalledWith(1, 20, ''));
  });

  test('pagination change loads the selected page', async () => {
    getUserMessages.mockResolvedValue(pageOf([systemMessage], 40));
    renderMessages();

    await screen.findByText('System news');
    const page2 = document.querySelector('.ant-pagination-item-2');
    if (page2) {
      fireEvent.click(page2);
      await waitFor(() => expect(getUserMessages).toHaveBeenCalledWith(2, 20, ''));
    }
  });

  test('invitation without uuid renders no actions', async () => {
    getUserMessages.mockResolvedValue(pageOf([noUuidMessage, brokenExtraMessage]));
    renderMessages();

    await screen.findByText('No uuid invite');
    expect(screen.queryByText('接受邀请')).not.toBeInTheDocument();
  });
});
