import { screen } from '@testing-library/react';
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
import { changeLanguage, renderPage } from '../test/pageTestUtils';

// 渠道告警与恢复的系统消息：产品 ID 存在 related_id / extra_data 里，
// 消息中心必须给一条「去修复 / 去查看」的直达入口，而不是让用户自己去翻产品列表。
const channelFailure = {
  id: 1,
  type: 'system',
  title: '通知渠道「运营群 WebHook」发送失败',
  content: '渠道连续失败，增长发生时不会再真实送达。',
  status: 'unread',
  related_id: 7,
  related_type: 'channel_failure',
  extra_data: JSON.stringify({ code: 'channel_failure', notification_id: 3, product_id: 7, record_id: 11 }),
  created_at: '2026-10-01T00:00:00Z',
};

const channelRecovered = {
  id: 2,
  type: 'system',
  title: '通知渠道「运营群 WebHook」已恢复',
  content: '最近一次发送已成功。',
  status: 'unread',
  related_id: 7,
  related_type: 'channel_recovered',
  extra_data: JSON.stringify({ code: 'channel_recovered', notification_id: 3, product_id: 7, record_id: 12 }),
  created_at: '2026-10-02T00:00:00Z',
};

// 已经闭环的旧告警：已读 + resolved 标记，应显示「已处理」语义但不再提醒去修。
const resolvedFailure = {
  ...channelFailure,
  id: 3,
  status: 'read',
  extra_data: JSON.stringify({ code: 'channel_failure', notification_id: 3, product_id: 7, record_id: 11, resolved: true }),
};

const renderWithMessages = async (messages: unknown[]) => {
  getUserMessages.mockResolvedValue({ messages, total: messages.length });
  const utils = renderPage(<Messages />, { entry: '/messages', path: '/messages' });
  await screen.findByText(messages[0] ? (messages[0] as any).title : 'no messages');
  return utils;
};

describe('Messages channel alerts', () => {
  beforeEach(() => {
    getUserMessages.mockReset();
    changeLanguage();
  });

  test('renders a direct link to the channel settings for a failure alert', async () => {
    await renderWithMessages([channelFailure]);

    expect(screen.getByText('渠道告警')).toBeInTheDocument();
    expect(screen.getByText('去修复渠道')).toBeInTheDocument();

    const link = screen.getByText('去修复渠道').closest('a');
    expect(link).not.toBeNull();
    expect(link?.getAttribute('href')).toBe('/products/7/notifications');
  });

  test('renders a recovered alert with a check link and the resolved hint', async () => {
    await renderWithMessages([channelRecovered]);

    expect(screen.getByText('已恢复')).toBeInTheDocument();
    expect(screen.getByText('查看渠道配置')).toBeInTheDocument();
    expect(screen.getByText('之前的失败告警已自动标记为已处理')).toBeInTheDocument();

    const link = screen.getByText('查看渠道配置').closest('a');
    expect(link?.getAttribute('href')).toBe('/products/7/notifications');
  });

  test('a resolved failure keeps the link but is rendered as read', async () => {
    await renderWithMessages([resolvedFailure]);

    // resolved 可由 extra_data 里 resolved:true 推断：即便 related_type 仍是
    // channel_failure，也要显示「已恢复」而不是继续红着警告用户。
    expect(screen.getByText('已恢复')).toBeInTheDocument();
    expect(screen.queryByText('渠道告警')).not.toBeInTheDocument();
    expect(screen.getByText('查看渠道配置')).toBeInTheDocument();
  });

  test('ordinary system messages get no channel action block', async () => {
    await renderWithMessages([
      {
        id: 9,
        type: 'system',
        title: '普通系统通知',
        content: 'body',
        status: 'unread',
        created_at: '2026-10-03T00:00:00Z',
      },
    ]);

    expect(screen.queryByText('去修复渠道')).not.toBeInTheDocument();
    expect(screen.queryByText('查看渠道配置')).not.toBeInTheDocument();
  });
});
