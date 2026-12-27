import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import EventList from './EventList';

const getProductRecentEvents = vi.fn();
const markEventAsRead = vi.fn();
const markAllEventsAsRead = vi.fn();
const message = (await import('antd')).message;

vi.mock('../services/api', () => ({
  apiService: {
    getProductRecentEvents: (...args: unknown[]) => getProductRecentEvents(...args),
    markEventAsRead: (...args: unknown[]) => markEventAsRead(...args),
    markAllEventsAsRead: (...args: unknown[]) => markAllEventsAsRead(...args),
  },
}));

const event = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  product_id: 1,
  metric_id: 1,
  event_type: 'github_star',
  title: 'New star',
  message: 'You got a star',
  old_value: 1,
  new_value: 2,
  change: 1,
  is_read: false,
  audio_file: '',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

describe('EventList', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
    getProductRecentEvents.mockReset();
    markEventAsRead.mockReset();
    markAllEventsAsRead.mockReset();
    getProductRecentEvents.mockResolvedValue({ events: [] });
  });

  test('shows the loading state first', () => {
    getProductRecentEvents.mockReturnValue(new Promise(() => {}));
    const { container } = renderWithI18n(<EventList productId={1} />);
    expect(screen.getByText('最近事件')).toBeInTheDocument();
    expect(screen.getByText('加载事件中...')).toBeInTheDocument();
    expect(container.querySelector('.event-list-loading')).toBeInTheDocument();
  });

  test('shows trigger decision and suppression reason from trigger_detail', async () => {
    getProductRecentEvents.mockResolvedValue({
      events: [event({
        trigger_name: 'big growth',
        trigger_detail: JSON.stringify({
          status: 'cooldown',
          evaluated: 1,
          suppressed: ['big growth'],
          action_count: 0,
        }),
      })],
    });
    const { container } = renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(container.querySelectorAll('.event-item')).toHaveLength(1));
    expect(screen.getByText(/静默期抑制/)).toBeInTheDocument();
    expect(screen.getByText(/抑制: big growth/)).toBeInTheDocument();
  });

  test('hides the title when showTitle is false', () => {
    getProductRecentEvents.mockReturnValue(new Promise(() => {}));
    renderWithI18n(<EventList productId={1} showTitle={false} />);
    expect(screen.queryByText('最近事件')).toBeNull();
    expect(screen.getByText('加载事件中...')).toBeInTheDocument();
  });

  test('renders the empty state when no events', async () => {
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(getProductRecentEvents).toHaveBeenCalledWith(1, 20));
    expect(await screen.findByText('暂无事件')).toBeInTheDocument();
    expect(screen.getByText('刷新')).toBeInTheDocument();
  });

  test('renders events with type, unread badge and read / unread states', async () => {
    getProductRecentEvents.mockResolvedValue({
      events: [event(), event({ id: 2, is_read: true, change: 0, event_type: 'custom' })],
    });
    const { container } = renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(container.querySelectorAll('.event-item')).toHaveLength(2));
    expect(screen.getByText('1 条未读')).toBeInTheDocument();
    expect(screen.getAllByText('New star')).toHaveLength(2);
    expect(container.querySelector('.event-item.unread')).toBeInTheDocument();
    // 只有未读事件有标记已读按钮。
    expect(screen.getAllByText('标记已读')).toHaveLength(1);
  });

  test('maps every known event type and unknown types', async () => {
    getProductRecentEvents.mockResolvedValue({
      events: [
        event({ id: 1, event_type: 'github_fork' }),
        event({ id: 2, event_type: 'github_watch' }),
        event({ id: 3, event_type: 'github_issue' }),
        event({ id: 4, event_type: 'github_pr' }),
        event({ id: 5, event_type: 'custom' }),
        event({ id: 6, event_type: 'http_api' }),
        event({ id: 7, event_type: 'unknown_type' }),
      ],
    });
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getByText('Fork')).toBeInTheDocument());
    expect(screen.getByText('Watch')).toBeInTheDocument();
    expect(screen.getByText('Issue')).toBeInTheDocument();
    expect(screen.getByText('PR')).toBeInTheDocument();
    expect(screen.getByText('API')).toBeInTheDocument();
    expect(screen.getByText('unknown_type')).toBeInTheDocument();
  });

  test('formats relative times for minutes, hours and older events', async () => {
    const now = Date.now();
    getProductRecentEvents.mockResolvedValue({
      events: [
        event({ id: 1, created_at: new Date(now - 5 * 60 * 1000).toISOString() }),
        event({ id: 2, created_at: new Date(now - 3 * 3600 * 1000).toISOString() }),
        event({ id: 3, created_at: new Date(now - 20 * 24 * 3600 * 1000).toISOString() }),
      ],
    });
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getByText('5分钟前')).toBeInTheDocument());
    expect(screen.getByText('3小时前')).toBeInTheDocument();
    // 超过一天的显示完整日期时间。
    expect(screen.getAllByText(/\d{4}/).length).toBeGreaterThanOrEqual(1);
  });

  test('marks a single event as read', async () => {
    markEventAsRead.mockResolvedValue({});
    getProductRecentEvents.mockResolvedValue({ events: [event()] });
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getByText('标记已读')).toBeInTheDocument());
    fireEvent.click(screen.getByText('标记已读'));
    await waitFor(() => expect(markEventAsRead).toHaveBeenCalledWith(1));
    await waitFor(() => expect(screen.queryByText('标记已读')).toBeNull());
    expect(screen.queryByText('1 条未读')).toBeNull();
  });

  test('marks all events as read', async () => {
    markAllEventsAsRead.mockResolvedValue({});
    getProductRecentEvents.mockResolvedValue({ events: [event()] });
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getByText('全部已读')).toBeInTheDocument());
    fireEvent.click(screen.getByText('全部已读'));
    await waitFor(() => expect(markAllEventsAsRead).toHaveBeenCalledWith(1));
    await waitFor(() => expect(screen.queryByText('1 条未读')).toBeNull());
  });

  test('refreshes with the spinner instead of the full loading state', async () => {
    let resolveRefresh: (value: unknown) => void = () => {};
    getProductRecentEvents.mockResolvedValueOnce({ events: [event()] });
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getByText('刷新')).toBeInTheDocument());
    getProductRecentEvents.mockImplementationOnce(
      () => new Promise((resolve) => { resolveRefresh = resolve; }),
    );
    fireEvent.click(screen.getByText('刷新'));
    // 刷新期间不应切回全屏 loading。
    expect(screen.getByText('New star')).toBeInTheDocument();
    resolveRefresh({ events: [event({ id: 9, title: 'After refresh' })] });
    await waitFor(() => expect(screen.getByText('After refresh')).toBeInTheDocument());
  });

  test('shows an error message when fetching fails', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    getProductRecentEvents.mockRejectedValue(new Error('boom'));
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('shows an error when marking one fails', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    markEventAsRead.mockRejectedValue(new Error('boom'));
    getProductRecentEvents.mockResolvedValue({ events: [event()] });
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getByText('标记已读')).toBeInTheDocument());
    fireEvent.click(screen.getByText('标记已读'));
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('shows an error when marking all fails', async () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    markAllEventsAsRead.mockRejectedValue(new Error('boom'));
    getProductRecentEvents.mockResolvedValue({ events: [event()] });
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getByText('全部已读')).toBeInTheDocument());
    fireEvent.click(screen.getByText('全部已读'));
    await waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });

  test('prepends websocket events for the matching product and caps the list', async () => {
    getProductRecentEvents.mockResolvedValue({ events: [event({ id: 1 })] });
    const websocket = new EventTarget();
    renderWithI18n(<EventList productId={1} limit={2} websocket={websocket as never} />);
    await waitFor(() => expect(screen.getByText('New star')).toBeInTheDocument());
    websocket.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'screen_event',
          product_id: 1,
          event_id: 9,
          event_type: 'custom',
          title: 'WS event',
          message: 'over the wire',
          timestamp: new Date().toISOString(),
        }),
      }),
    );
    await waitFor(() => expect(screen.getByText('WS event')).toBeInTheDocument());
    // limit=2，列表最多两条，最旧的一条被挤出。
    const { container } = { container: document.body };
    expect(container.querySelectorAll('.event-item')).toHaveLength(2);
    expect(screen.getByText('2 条未读')).toBeInTheDocument();
  });

  test('keeps all websocket events when limit is zero or negative', async () => {
    getProductRecentEvents.mockResolvedValue({ events: [event({ id: 1 })] });
    const websocket = new EventTarget();
    renderWithI18n(<EventList productId={1} limit={0} websocket={websocket as never} />);
    await waitFor(() => expect(screen.getAllByText('New star')).toHaveLength(1));
    websocket.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'screen_event',
          product_id: 1,
          event_id: 9,
          event_type: 'custom',
          title: 'Extra',
          message: 'm',
          timestamp: new Date().toISOString(),
        }),
      }),
    );
    await waitFor(() => expect(screen.getByText('Extra')).toBeInTheDocument());
    expect(document.body.textContent).toContain('New star');
  });

  test('treats a missing events array as empty', async () => {
    getProductRecentEvents.mockResolvedValue({});
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getByText('暂无事件')).toBeInTheDocument());
  });

  test('marking one read keeps the other events untouched', async () => {
    markEventAsRead.mockResolvedValue({});
    getProductRecentEvents.mockResolvedValue({
      events: [event({ id: 1 }), event({ id: 2, title: 'Second' })],
    });
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getAllByText('标记已读')).toHaveLength(2));
    fireEvent.click(screen.getAllByText('标记已读')[0]);
    await waitFor(() => expect(markEventAsRead).toHaveBeenCalledWith(1));
    await waitFor(() => expect(screen.getAllByText('标记已读')).toHaveLength(1));
    expect(screen.getByText('Second')).toBeInTheDocument();
  });

  test('ignores websocket messages for other products and bad payloads', async () => {
    getProductRecentEvents.mockResolvedValue({ events: [] });
    const websocket = new EventTarget();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderWithI18n(<EventList productId={1} websocket={websocket as never} />);
    await waitFor(() => expect(screen.getByText('暂无事件')).toBeInTheDocument());
    websocket.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({ type: 'screen_event', product_id: 2, event_id: 9, title: 'Other' }),
      }),
    );
    websocket.dispatchEvent(new MessageEvent('message', { data: 'not json' }));
    expect(consoleError).toHaveBeenCalled();
    expect(screen.getByText('暂无事件')).toBeInTheDocument();
    consoleError.mockRestore();
  });

  test('removes the websocket listener on unmount', async () => {
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    const fakeWebsocket = {
      addEventListener,
      removeEventListener,
    };
    getProductRecentEvents.mockResolvedValue({ events: [] });
    const { unmount } = renderWithI18n(
      <EventList productId={1} websocket={fakeWebsocket as never} />,
    );
    await waitFor(() => expect(addEventListener).toHaveBeenCalledWith('message', expect.any(Function)));
    unmount();
    expect(removeEventListener).toHaveBeenCalledWith('message', addEventListener.mock.calls[0][1]);
  });

  test('renders negative and positive change values', async () => {
    getProductRecentEvents.mockResolvedValue({
      events: [
        event({ id: 1, change: 5 }),
        event({ id: 2, change: -3 }),
      ],
    });
    const { container } = renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(container.querySelectorAll('.event-item')).toHaveLength(2));
    expect(container.querySelector('.change-value.positive')?.textContent).toBe('+5');
    expect(container.querySelector('.change-value.negative')?.textContent).toBe('-3');
  });

  test('localizes the empty state in English', async () => {
    await setLanguage('en-US');
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(screen.getByText('No events')).toBeInTheDocument());
    await setLanguage('zh-CN');
  });
  test('shows how unusual the change is, in the product event list too', async () => {
    getProductRecentEvents.mockResolvedValue({
      events: [event({
        id: 9,
        title: '成单量增长了 50',
        change: 50,
        trigger_detail: '{"status":"fired","fired":["成单提醒"],"action_count":1}',
        explanation: { code: 'fired', status: 'fired', params: { alert_name: '成单提醒', action_count: 1 } },
        explanation_items: [],
        anomaly: { code: 'lower_than_expected', change: 50, baseline: 200, sample_size: 20, window_days: 30, direction: 'up' },
      })],
    });
    renderWithI18n(<EventList productId={1} />);
    await waitFor(() => expect(
      screen.getByText(/平时一次大约 \+200，这次只 \+50/),
    ).toBeInTheDocument());
  });

});
