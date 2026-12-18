import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import React from 'react';
import DryRunDrawer from './DryRunDrawer';
import api from '../services/api';
import { changeLanguage, renderPage } from '../test/pageTestUtils';

const post = vi.fn();

describe('DryRunDrawer', () => {
  beforeEach(async () => {
    await changeLanguage('zh-CN');
    vi.restoreAllMocks();
    post.mockReset();
    vi.spyOn(api, 'post').mockImplementation(post);
  });

  test('defaults to preview only and never asks to send', async () => {
    post.mockResolvedValue({
      data: {
        dry_run: {
          metric_id: 1, metric_name: 'Stars', unit: '个',
          old_value: 100, new_value: 101, change: 1,
          event_type: 'metric_increase', event_title: 'Stars 增长了 1',
          alerts: [{ alert_id: 1, alert_name: '增长敲锣', alert_type: 'audio', matched: true, actions: [{ kind: 'sound' }] }],
          notifications: [{ notification_id: 1, name: '星标微信', type: 'serverchan', matched: true, title: 't', content: 'c' }],
          warnings: [],
        },
      },
    });

    renderPage(<DryRunDrawer metricId={1} open onClose={() => {}} />, { entry: '/', path: '/' });

    fireEvent.click(screen.getByRole('button', { name: /模拟一次增长/ }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    // 关键契约：默认只预览，请求体必须显式 send_notifications=false。
    expect(post).toHaveBeenCalledWith('/metrics/1/dry-run', { send_notifications: false });
    await waitFor(() => expect(screen.getByText('会响')).toBeTruthy());
    expect(screen.getByText('会发送')).toBeTruthy();
  });

  test('renders warnings when nothing is configured', async () => {
    post.mockResolvedValue({
      data: {
        dry_run: {
          metric_id: 1, metric_name: '裸指标', unit: '', old_value: 0,
          new_value: 1, change: 1, event_type: 'metric_increase',
          event_title: '裸指标 增长了 1', alerts: [], notifications: [],
          warnings: ['这个指标还没有配置任何提醒，增长时大屏不会响'],
        },
      },
    });

    renderPage(<DryRunDrawer metricId={1} open onClose={() => {}} />, { entry: '/', path: '/' });
    fireEvent.click(screen.getByRole('button', { name: /模拟一次增长/ }));

    await waitFor(() =>
      expect(screen.getByText('这个指标还没有配置任何提醒，增长时大屏不会响')).toBeTruthy(),
    );
  });
});
