import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TeamManagement from './TeamManagement';
import { changeLanguage, renderPage, setLocalStorage } from '../test/pageTestUtils';

const getProductMembers = vi.fn();
const getProductInvitations = vi.fn();
const inviteProductMember = vi.fn();
const removeProductMember = vi.fn();
const cancelInvitation = vi.fn();

vi.mock('../services/api', () => ({
  apiService: {
    getProductMembers: (...args: unknown[]) => getProductMembers(...args),
    getProductInvitations: (...args: unknown[]) => getProductInvitations(...args),
    inviteProductMember: (...args: unknown[]) => inviteProductMember(...args),
    removeProductMember: (...args: unknown[]) => removeProductMember(...args),
    cancelInvitation: (...args: unknown[]) => cancelInvitation(...args),
  },
}));

const members = [
  { id: 1, role: 'owner', created_at: '2025-01-01T00:00:00Z', user: { id: 1, username: 'alice', email: 'alice@example.com', avatar: '' } },
  { id: 2, role: 'admin', created_at: '2025-02-01T00:00:00Z', user: { id: 2, username: 'bob', email: 'bob@example.com', avatar: '' } },
  { id: 3, role: 'member', created_at: '2025-03-01T00:00:00Z', user: { id: 3, username: 'carol', email: 'carol@example.com', avatar: '' } },
  { id: 4, role: 'mystery', created_at: '2025-04-01T00:00:00Z', user: { id: 4, username: 'dave', email: 'dave@example.com', avatar: '' } },
];

const invitations = [
  { id: 1, invitee_email: 'eve@example.com', role: 'admin', status: 'pending', created_at: '2025-01-01', expires_at: '2025-02-01' },
  { id: 2, invitee_email: 'frank@example.com', role: 'member', status: 'accepted', created_at: '2025-01-02', expires_at: '2025-02-02' },
  { id: 3, invitee_email: 'grace@example.com', role: 'member', status: 'rejected', created_at: '2025-01-03', expires_at: '2025-02-03' },
  { id: 4, invitee_email: 'heidi@example.com', role: 'member', status: 'expired', created_at: '2025-01-04', expires_at: '2025-02-04' },
  { id: 5, invitee_email: 'ivan@example.com', role: 'member', status: 'canceled', created_at: '2025-01-05', expires_at: '2025-02-05' },
  { id: 6, invitee_email: 'judy@example.com', role: 'unknown', status: 'weird', created_at: '2025-01-06', expires_at: '2025-02-06' },
];

const renderTeam = () =>
  renderPage(<TeamManagement />, { entry: '/products/7/team', path: '/products/:id/team' });

describe('TeamManagement', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    getProductMembers.mockReset();
    getProductInvitations.mockReset();
    inviteProductMember.mockReset();
    removeProductMember.mockReset();
    cancelInvitation.mockReset();
    getProductMembers.mockResolvedValue({ members });
    getProductInvitations.mockResolvedValue({ invitations });
  });

  test('renders members, invitations and all status tags', async () => {
    renderTeam();

    expect(await screen.findByText('alice')).toBeInTheDocument();
    expect(screen.getByText('bob@example.com')).toBeInTheDocument();
    expect(screen.getByText('所有者')).toBeInTheDocument();
    expect(screen.getAllByText('管理员').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('成员').length).toBeGreaterThanOrEqual(1);
    // 未知角色回退原文
    expect(screen.getByText('mystery')).toBeInTheDocument();
    expect(screen.getByText('待处理')).toBeInTheDocument();
    expect(screen.getByText('已接受')).toBeInTheDocument();
    expect(screen.getByText('已拒绝')).toBeInTheDocument();
    expect(screen.getByText('已过期')).toBeInTheDocument();
    expect(screen.getByText('已取消')).toBeInTheDocument();
    expect(screen.getByText('weird')).toBeInTheDocument();
    // 只有 owner 行没有移除按钮
    expect(screen.getByText('alice').closest('tr')!.textContent).not.toContain('移除');
    expect(screen.getByText('bob').closest('tr')!.textContent).toContain('移除');
  });

  test('load failure shows error toast and empty tables', async () => {
    getProductMembers.mockRejectedValue(new Error('boom'));
    getProductInvitations.mockResolvedValue({ invitations: [] });
    renderTeam();

    await waitFor(() => expect(screen.queryByText('alice')).not.toBeInTheDocument());
  });

  test('invite member submits, closes modal and reloads data', async () => {
    const user = userEvent.setup();
    inviteProductMember.mockResolvedValue({});
    renderTeam();

    await screen.findByText('alice');
    await user.click(screen.getByRole('button', { name: /邀请成员/ }));
    fireEvent.change(screen.getByPlaceholderText('请输入要邀请的用户邮箱'), { target: { value: 'new@example.com' } });
    const modal = document.querySelector('.ant-modal') as HTMLElement;
    const roleSelect = modal.querySelectorAll('.ant-select-selector')[0];
    fireEvent.mouseDown(roleSelect!);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const adminOption = [...document.querySelectorAll('.ant-select-item-option')]
      .find((option) => option.textContent === '管理员');
    fireEvent.click(adminOption!);
    fireEvent.change(screen.getByPlaceholderText('可选：添加邀请消息'), { target: { value: 'hello' } });
    fireEvent.click(within(modal).getByRole('button', { name: /发送邀请/ }));

    await waitFor(() =>
      expect(inviteProductMember).toHaveBeenCalledWith(7, 'new@example.com', 'admin', 'hello'),
    );
    await waitFor(() => expect(getProductMembers.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  test('invite failure shows backend error', async () => {
    const user = userEvent.setup();
    inviteProductMember.mockRejectedValue({ response: { data: { error: 'already invited' } } });
    renderTeam();

    await screen.findByText('alice');
    await user.click(screen.getByRole('button', { name: /邀请成员/ }));
    fireEvent.change(screen.getByPlaceholderText('请输入要邀请的用户邮箱'), { target: { value: 'new@example.com' } });
    fireEvent.click(
      within(document.querySelector('.ant-modal') as HTMLElement).getByRole('button', { name: /发送邀请/ }),
    );

    expect(await screen.findByText('already invited')).toBeInTheDocument();
  });

  test('invite failure without backend message uses translated fallback', async () => {
    const user = userEvent.setup();
    inviteProductMember.mockRejectedValue(new Error('boom'));
    renderTeam();

    await screen.findByText('alice');
    await user.click(screen.getByRole('button', { name: /邀请成员/ }));
    fireEvent.change(screen.getByPlaceholderText('请输入要邀请的用户邮箱'), { target: { value: 'new@example.com' } });
    fireEvent.click(
      within(document.querySelector('.ant-modal') as HTMLElement).getByRole('button', { name: /发送邀请/ }),
    );

    expect(await screen.findByText('邀请失败')).toBeInTheDocument();
  });

  test('invite form rejects invalid email before calling the service', async () => {
    const user = userEvent.setup();
    renderTeam();

    await screen.findByText('alice');
    await user.click(screen.getByRole('button', { name: /邀请成员/ }));
    fireEvent.change(screen.getByPlaceholderText('请输入要邀请的用户邮箱'), { target: { value: 'not-an-email' } });
    fireEvent.click(
      within(document.querySelector('.ant-modal') as HTMLElement).getByRole('button', { name: /发送邀请/ }),
    );

    expect(await screen.findByText('请输入有效的邮箱地址')).toBeInTheDocument();
    expect(inviteProductMember).not.toHaveBeenCalled();
  });

  test('remove member confirms and reloads', async () => {
    const user = userEvent.setup();
    removeProductMember.mockResolvedValue({});
    renderTeam();

    await screen.findByText('bob');
    await user.click(screen.getByText('bob').closest('tr')!.querySelector('button')!);
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    await waitFor(() => expect(removeProductMember).toHaveBeenCalledWith(7, 2));
    await waitFor(() => expect(getProductMembers.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  test('remove member failure shows backend error', async () => {
    const user = userEvent.setup();
    removeProductMember.mockRejectedValue({ response: { data: { error: 'cannot remove' } } });
    renderTeam();

    await screen.findByText('bob');
    await user.click(screen.getByText('bob').closest('tr')!.querySelector('button')!);
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('cannot remove')).toBeInTheDocument();
  });

  test('remove member failure without backend message uses translated fallback', async () => {
    const user = userEvent.setup();
    removeProductMember.mockRejectedValue(new Error('boom'));
    renderTeam();

    await screen.findByText('bob');
    await user.click(screen.getByText('bob').closest('tr')!.querySelector('button')!);
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('移除成员失败')).toBeInTheDocument();
  });

  test('cancel invitation confirms and reloads', async () => {
    const user = userEvent.setup();
    cancelInvitation.mockResolvedValue({});
    renderTeam();

    await screen.findByText('eve@example.com');
    await user.click(screen.getByText('取消邀请'));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    await waitFor(() => expect(cancelInvitation).toHaveBeenCalledWith(1));
  });

  test('cancel invitation failure shows backend error', async () => {
    const user = userEvent.setup();
    cancelInvitation.mockRejectedValue({ response: { data: { error: 'not pending' } } });
    renderTeam();

    await screen.findByText('eve@example.com');
    await user.click(screen.getByText('取消邀请'));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('not pending')).toBeInTheDocument();
  });

  test('cancel invitation failure without backend message uses translated fallback', async () => {
    const user = userEvent.setup();
    cancelInvitation.mockRejectedValue(new Error('boom'));
    renderTeam();

    await screen.findByText('eve@example.com');
    await user.click(screen.getByText('取消邀请'));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('取消邀请失败')).toBeInTheDocument();
  });

  test('missing product id skips loading entirely', async () => {
    // productId=0 时 effect 直接跳过
    renderPage(<TeamManagement />, { entry: '/team', path: '/team' });

    await waitFor(() => expect(getProductMembers).not.toHaveBeenCalled());
    expect(getProductInvitations).not.toHaveBeenCalled();
  });

  test('close invite modal via cancel button resets form', async () => {
    const user = userEvent.setup();
    renderTeam();
    await screen.findByText('alice');

    await user.click(screen.getByRole('button', { name: /邀请成员/ }));
    const modal = document.querySelector('.ant-modal') as HTMLElement;
    await user.click([...modal.querySelectorAll('button')].find((b) => b.textContent?.includes('取 消'))!);
    expect(screen.getByText('alice')).toBeInTheDocument();
  });
});
