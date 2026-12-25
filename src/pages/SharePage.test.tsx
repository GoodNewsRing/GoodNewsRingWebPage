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
      points: [
        { date: '2026-12-20', value: 900 },
        { date: '2026-12-22', value: 1000 },
        { date: '2026-12-25', value: 1200 },
      ],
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

  test('draws a trend line when the metric has history', async () => {
    stubFetch(async () => ({ ok: true, status: 200, json: async () => ({ snapshot }) }));
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });

    await screen.findByText('电商活动页');
    // 原生 SVG 折线：有 path、有端点、有首尾日期，不引图表库。
    const svg = document.querySelector('.share-trend-svg');
    expect(svg).not.toBeNull();
    expect(svg!.querySelector('.share-trend-line')).not.toBeNull();
    expect(svg!.querySelector('.share-trend-dot')).not.toBeNull();
    expect(screen.getByText('12-20')).toBeInTheDocument();
    expect(screen.getByText('12-25')).toBeInTheDocument();
  });

  test('shows a placeholder instead of a line when history is too short', async () => {
    const single = {
      ...snapshot,
      metrics: [{ ...snapshot.metrics[0], points: [{ date: '2026-12-25', value: 1200 }] }],
    };
    stubFetch(async () => ({ ok: true, status: 200, json: async () => ({ snapshot: single }) }));
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });

    await screen.findByText('电商活动页');
    // 一个点连不成趋势：不画线，只给一句说明。
    expect(document.querySelector('.share-trend-svg')).toBeNull();
    expect(screen.getByText('近 30 天还没有足够的数据画走势')).toBeInTheDocument();
    // 卡片主体仍照常。
    expect(screen.getByText('成单量')).toBeInTheDocument();
  });

  test('renders no trend block at all when the metric has no points', async () => {
    const none = {
      ...snapshot,
      metrics: [{ ...snapshot.metrics[0], points: [] }],
    };
    stubFetch(async () => ({ ok: true, status: 200, json: async () => ({ snapshot: none }) }));
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });

    await screen.findByText('电商活动页');
    expect(document.querySelector('.share-trend-svg')).toBeNull();
    expect(screen.queryByText('近 30 天还没有足够的数据画走势')).toBeNull();
    expect(screen.getByText('成单量')).toBeInTheDocument();
  });

  test('renders "about flat" instead of 0% when the 7-day change rounds to zero', async () => {
    const flat = {
      ...snapshot,
      metrics: [{ ...snapshot.metrics[0], change_percent_7d: 0.01 }],
    };
    stubFetch(async () => ({ ok: true, status: 200, json: async () => ({ snapshot: flat }) }));
    renderPage(<SharePage productId="7" />, { entry: '/share/7', path: '/share/:productId' });

    await screen.findByText('电商活动页');
    expect(screen.getByText('近 7 天基本持平')).toBeInTheDocument();
    expect(screen.queryByText('近 7 天 +0.0%')).toBeNull();
  });
});
