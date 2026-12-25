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

  // 事件解释不再是「点了问 AI 才知道」：默认就显示一句人话结论。
  test('renders a human explanation instead of only the raw status code', async () => {
    (fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        events: [
          {
            id: 20, product_id: 6, product_name: '演示产品', metric_id: 9,
            event_type: 'metric_increase', title: 'Stars 增长了 5',
            old_value: 995, new_value: 1000, change: 5,
            trigger_name: '破千',
            trigger_detail: '{"status":"fired","fired":["破千"],"action_count":1,"milestone":1000}',
            explanation: {
              code: 'milestone',
              status: 'fired',
              params: { milestone: '1,000', alert_name: '破千', action_count: 1 },
            },
            explanation_items: [],
            created_at: '2026-12-18T10:00:00Z',
          },
        ],
        count: 1,
      }),
    });

    renderPage(<Inbox />, { entry: '/inbox', path: '/inbox' });

    await waitFor(() => expect(screen.getByText('Stars 增长了 5')).toBeTruthy());
    // 一句可读结论，含里程碑数值与命中的提醒名。
    expect(screen.getByText(/突破 1,000！命中提醒「破千」/)).toBeTruthy();
  });

  // 「为什么没响」是可展开的依据，而不是只有 not_matched 三个字。
  test('shows why an event did not fire', async () => {
    (fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        events: [
          {
            id: 21, product_id: 6, product_name: '演示产品', metric_id: 9,
            event_type: 'metric_increase', title: 'Stars 增长了 5',
            old_value: 10, new_value: 15, change: 5,
            trigger_detail: '{"status":"not_matched","evaluated":1,"not_matched":["涨100才报"]}',
            explanation: {
              code: 'not_matched',
              status: 'not_matched',
              params: { evaluated: 1, not_matched: ['涨100才报'] },
            },
            explanation_items: [
              { alert_name: '涨100才报', kind: 'not_matched', reason_code: 'threshold_not_reached', reason: '变化量未达阈值' },
            ],
            created_at: '2026-12-18T10:00:00Z',
          },
        ],
        count: 1,
      }),
    });

    renderPage(<Inbox />, { entry: '/inbox', path: '/inbox' });

    await waitFor(() => expect(
      screen.getByText('1 条提醒本次都没命中，保持安静'),
    ).toBeTruthy());
  });
});
