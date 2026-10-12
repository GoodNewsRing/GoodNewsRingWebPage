import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createApiService } from './apiService';

function client() {
  return {
    get: vi.fn().mockResolvedValue({ data: { from: 'get' } }),
    post: vi.fn().mockResolvedValue({ data: { from: 'post' } }),
    put: vi.fn().mockResolvedValue({ data: { from: 'put' } }),
    delete: vi.fn().mockResolvedValue({ data: { from: 'delete' } }),
  };
}

describe('createApiService', () => {
  let api: ReturnType<typeof client>;
  let service: ReturnType<typeof createApiService>;

  beforeEach(() => {
    api = client();
    service = createApiService(api);
  });

  test('returns the response body, not the whole response', async () => {
    await expect(service.getProductUnreadEvents(1)).resolves.toEqual({ from: 'get' });
    await expect(service.syncGitHubData(1)).resolves.toEqual({ from: 'post' });
    await expect(service.markEventAsRead(1)).resolves.toEqual({ from: 'put' });
    await expect(service.deleteMessage(1)).resolves.toEqual({ from: 'delete' });
  });

  test('metric and event reads use the documented paths and defaults', async () => {
    await service.getProductMetricsHistory(4);
    await service.getMetricHistory(9, 30);
    await service.syncGitHubData(9);
    await service.getProductRecentEvents(4);
    await service.getProductUnreadEvents(4);

    expect(api.get.mock.calls.map((call) => call[0])).toEqual([
      '/products/4/metrics/history?days=7',
      '/metrics/9/history?days=30',
      '/screen-events/products/4/recent?limit=20',
      '/screen-events/products/4/unread',
    ]);
    expect(api.post).toHaveBeenCalledWith('/metrics/9/sync-github');
  });

  test('marking events read uses PUT and removing a member uses DELETE', async () => {
    await service.markEventAsRead(12);
    await service.markAllEventsAsRead(4);
    await service.removeProductMember(4, 8);

    expect(api.put.mock.calls.map((call) => call[0])).toEqual([
      '/screen-events/12/read',
      '/screen-events/products/4/read-all',
    ]);
    expect(api.delete).toHaveBeenCalledWith('/products/4/members/8');
  });

  test('team routes list members and invitations', async () => {
    await service.getProductMembers(4);
    await service.getProductInvitations(4);

    expect(api.get.mock.calls.map((call) => call[0])).toEqual([
      '/products/4/members',
      '/products/4/invitations',
    ]);
  });

  test('an invitation carries the email, role and optional message', async () => {
    await service.inviteProductMember(4, 'a@b.c', 'editor', 'hi');
    await service.inviteProductMember(4, 'a@b.c', 'viewer');

    expect(api.post.mock.calls.map((call) => call[1])).toEqual([
      { invitee_email: 'a@b.c', role: 'editor', message: 'hi' },
      { invitee_email: 'a@b.c', role: 'viewer', message: undefined },
    ]);
    expect(api.post.mock.calls.map((call) => call[0])).toEqual([
      '/products/4/invitations',
      '/products/4/invitations',
    ]);
  });

  test('invitation decisions hit the uuid routes and cancellation hits the id route', async () => {
    await service.getInvitationByUUID('u-1');
    await service.acceptInvitation('u-1');
    await service.rejectInvitation('u-1');
    await service.cancelInvitation(5);

    expect(api.get).toHaveBeenCalledWith('/invitations/u-1');
    expect(api.post.mock.calls.map((call) => call[0])).toEqual([
      '/invitations/u-1/accept',
      '/invitations/u-1/reject',
    ]);
    expect(api.delete).toHaveBeenCalledWith('/invitations/5');
  });

  test('message queries add status only when one is given', async () => {
    await service.getUserMessages();
    await service.getUserMessages(2, 10, 'unread');
    await service.getUnreadMessageCount();
    await service.getMessageById(3);
    await service.markMessageAsRead(3);
    await service.markAllMessagesAsRead();
    await service.deleteMessage(3);

    expect(api.get.mock.calls.map((call) => call[0])).toEqual([
      '/messages?page=1&page_size=20',
      '/messages?page=2&page_size=10&status=unread',
      '/messages/unread-count',
      '/messages/3',
    ]);
    expect(api.put.mock.calls.map((call) => call[0])).toEqual([
      '/messages/3/read',
      '/messages/read-all',
    ]);
    expect(api.delete).toHaveBeenCalledWith('/messages/3');
  });
});
