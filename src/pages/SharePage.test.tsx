import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import SharePage from './SharePage';
import { changeLanguage, renderPage } from '../test/pageTestUtils';

const snapshot = {
  product: { id: 7, name: '电商活动页', description: '双十一活动落地页', github_repo: 'github.com/x/y' },
  metrics: [
    {
      name: '成单量', unit: '单', value: 1200, change: 200,
      change_percent_7d: 25, target_value: 2000, progress_percent: 60, remaining: 800,
    },
  ],
  today_milestones: [{ metric_name: '成单量', value: 1000, at: '2026-12-25T10:00:00+08:00' }],
  generated_at: '2026-12-25T11:00:00+08:00',
};

const stubFetch = (impl: (url: string) => Promise<any>) => {
  vi.stubGlobal('fetch', vi.fn(impl));
};

describe('SharePage', () => {
  beforeEach(() => {
    changeLanguage();
    vi.unstubAllGlobals();
  });

  test('renders a read-only snapshot without any auth header', async () => {
    stubFetch(async () => ({ ok: true, status: 200, json: async () => ({ snapshot }) }));
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });

    expect(await screen.findByText('电商活动页')).toBeInTheDocument();
    expect(screen.getByText('成单量')).toBeInTheDocument();
    expect(screen.getByText('近 7 天 +25.0%')).toBeInTheDocument();
    expect(screen.getByText('目标 2,000，还差 800')).toBeInTheDocument();
    expect(screen.getByText('今日高光：成单量 达到 1,000')).toBeInTheDocument();

    // 免登录：请求里不能出现 Authorization。
    const calls = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls.length).toBe(1);
    const init = calls[0][1] || {};
    expect(String((init.headers || {})['Authorization'] || '')).toBe('');
  });

  test('shows an empty state when the product has no metrics', async () => {
    stubFetch(async () => ({
      ok: true, status: 200,
      json: async () => ({ snapshot: { ...snapshot, metrics: [], today_milestones: [] } }),
    }));
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });
    expect(await screen.findByText('这个产品还没有公开指标')).toBeInTheDocument();
  });

  test('renders a not-found state for a deleted product', async () => {
    stubFetch(async () => ({ ok: false, status: 404, json: async () => ({ error: 'product not found' }) }));
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });
    expect(await screen.findByText('这个分享页不存在')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('电商活动页')).not.toBeInTheDocument());
  });
});
