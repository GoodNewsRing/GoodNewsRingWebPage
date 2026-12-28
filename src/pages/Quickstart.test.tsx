import React from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import Quickstart from './Quickstart';
import { changeLanguage, mockClipboard, renderPage } from '../test/pageTestUtils';
import * as sound from '../utils/soundSynth';

const apiMock = vi.hoisted(() => ({
  post: vi.fn(),
}));
vi.mock('../services/api', () => ({ default: apiMock }));

const setFieldValue = (label: RegExp | string, value: string) => {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
};

describe('Quickstart 90 秒上手', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    changeLanguage();
    mockClipboard();
  });

  test('submits only name and value, rings with the real first event', async () => {
    const play = vi.spyOn(sound, 'playBuiltinSound').mockReturnValue(1.6);
    apiMock.post.mockResolvedValue({
      data: {
        quickstart: {
          product_id: 11,
          metric_id: 22,
          alert_id: 33,
          notification_id: 44,
          dashboard_url: 'https://gnr.example.com/products/11/dashboard',
          share_url: 'https://gnr.example.com/share/11',
          badge_url: 'http://api.example.com/api/products/11/share/badge.svg',
          badge_markdown: '![访问量](http://api.example.com/api/products/11/share/badge.svg)',
          metric_name: '访问量',
          current_value: 128,
          ring: {
            already_sounded: true,
            alert_name: '数值上涨就响',
            event_id: 7,
            sound: 'builtin:gong',
            old_value: 0,
            new_value: 128,
          },
        },
      },
    });

    renderPage(<Quickstart />, { entry: '/quickstart', path: '/quickstart' });

    setFieldValue('这个数字叫什么？', '访问量');
    setFieldValue('现在的值', '128');
    fireEvent.click(screen.getByRole('button', { name: /接进来/ }));

    // 只提交两样东西：名字与数字。
    await waitFor(() => expect(apiMock.post).toHaveBeenCalledTimes(1));
    expect(apiMock.post).toHaveBeenCalledWith('/quickstart', { name: '访问量', value: 128 });

    // 结果页：响过的那一下被点名，分享链接与 badge 都在。
    expect(await screen.findByText('响了')).toBeInTheDocument();
    expect(screen.getByText('已响一次')).toBeInTheDocument();
    const shareInput = screen.getByLabelText('分享链接') as HTMLInputElement;
    expect(shareInput.value).toBe('https://gnr.example.com/share/11');
    const badgeInput = screen.getByLabelText('Badge Markdown') as HTMLInputElement;
    expect(badgeInput.value).toContain('/api/products/11/share/badge.svg');

    // 锣声真的被请求播放（不是只弹一个「创建成功」）。
    expect(play).toHaveBeenCalledWith('gong');
  });

  test('rejects an empty name before calling the API', async () => {
    renderPage(<Quickstart />, { entry: '/quickstart', path: '/quickstart' });
    setFieldValue('现在的值', '5');
    fireEvent.click(screen.getByRole('button', { name: /接进来/ }));

    expect(await screen.findByText('给这个数字起个名字')).toBeInTheDocument();
    expect(apiMock.post).not.toHaveBeenCalled();
  });

  test('copies the share link and the badge markdown', async () => {
    apiMock.post.mockResolvedValue({
      data: {
        quickstart: {
          product_id: 11, metric_id: 22, alert_id: 33,
          share_url: 'https://gnr.example.com/share/11',
          badge_url: 'http://api.example.com/api/products/11/share/badge.svg',
          badge_markdown: '![访问量](http://api.example.com/api/products/11/share/badge.svg)',
          metric_name: '访问量', current_value: 128,
          ring: { already_sounded: true, alert_name: '数值上涨就响' },
        },
      },
    });
    renderPage(<Quickstart />, { entry: '/quickstart', path: '/quickstart' });
    setFieldValue('这个数字叫什么？', '访问量');
    setFieldValue('现在的值', '128');
    fireEvent.click(screen.getByRole('button', { name: /接进来/ }));

    await screen.findByText('响了');
    const copyButtons = screen.getAllByRole('button', { name: /复制/ });
    fireEvent.click(copyButtons[0]);
    await waitFor(() =>
      expect((navigator.clipboard.writeText as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe(
        'https://gnr.example.com/share/11',
      ),
    );

    fireEvent.click(copyButtons[1]);
    await waitFor(() =>
      expect((navigator.clipboard.writeText as unknown as ReturnType<typeof vi.fn>).mock.calls[1][0]).toContain(
        '![访问量](http://api.example.com/api/products/11/share/badge.svg)',
      ),
    );
  });

  test('keeps the zero-value case honest: created but not rung', async () => {
    apiMock.post.mockResolvedValue({
      data: {
        quickstart: {
          product_id: 12, metric_id: 23, alert_id: 34,
          share_url: 'https://gnr.example.com/share/12',
          badge_url: 'http://api.example.com/api/products/12/share/badge.svg',
          metric_name: '零起步', current_value: 0,
          ring: { already_sounded: false, old_value: 0, new_value: 0 },
        },
      },
    });
    renderPage(<Quickstart />, { entry: '/quickstart', path: '/quickstart' });
    setFieldValue('这个数字叫什么？', '零起步');
    setFieldValue('现在的值', '0');
    fireEvent.click(screen.getByRole('button', { name: /接进来/ }));

    expect(await screen.findByText('已经接好了')).toBeInTheDocument();
    expect(screen.queryByText('已响一次')).not.toBeInTheDocument();
  });

  test('shows the server error instead of pretending it worked', async () => {
    apiMock.post.mockRejectedValue({ response: { data: { error: '请给这个数字起个名字' } } });
    renderPage(<Quickstart />, { entry: '/quickstart', path: '/quickstart' });
    setFieldValue('这个数字叫什么？', 'x');
    setFieldValue('现在的值', '1');
    fireEvent.click(screen.getByRole('button', { name: /接进来/ }));

    expect(await screen.findByText('请给这个数字起个名字')).toBeInTheDocument();
    expect(screen.queryByText('响了')).not.toBeInTheDocument();
  });
});
