import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import Inbox from './Inbox';
import { changeLanguage, renderPage } from '../test/pageTestUtils';

describe('Inbox', () => {
  beforeEach(async () => {
    await changeLanguage('zh-CN');
    vi.restoreAllMocks();
    vi.stubGlobal('fetch', vi.fn());
  });

  test('lists unread events across products with trigger status', async () => {
    (fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        events: [
          {
            id: 12, product_id: 5, product_name: '演示产品', metric_id: 7,
            event_type: 'metric_increase', title: 'Stars 增长了 13',
            old_value: 160, new_value: 173, change: 13,
            trigger_name: '增长敲锣',
            trigger_detail: '{"status":"cooldown","action_count":0}',
            created_at: '2026-12-18T10:00:00Z',
          },
        ],
        count: 1,
      }),
    });

    renderPage(<Inbox />, { entry: '/inbox', path: '/inbox' });

    await waitFor(() => expect(screen.getByText('Stars 增长了 13')).toBeTruthy());
    expect(screen.getByText('演示产品')).toBeTruthy();
    // 被静默期挡下的那次必须显式标出来，否则用户以为「涨了却没反应」是 bug。
    expect(screen.getByText('cooldown')).toBeTruthy();
    expect(screen.getByText(/增长敲锣/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /全部已读/ }));
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/inbox/read-all'),
      expect.objectContaining({ method: 'PUT' }),
    ));
  });

  test('shows empty state when nothing is unread', async () => {
    (fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ events: [], count: 0 }),
    });
    renderPage(<Inbox />, { entry: '/inbox', path: '/inbox' });
    await waitFor(() => expect(screen.getByText('没有未读事件')).toBeTruthy());
  });
});
