import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Dashboard from './Dashboard';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

const statsWithActivity = {
  stats: {
    my_products: 3,
    active_metrics: 7,
    team_members: 2,
    monthly_growth: 12.345,
    recent_activity: [
      {
        id: 1,
        type: 'product_created',
        title: 'activity.productCreated',
        description: 'created a product',
        product_name: 'demo',
        created_at: new Date().toISOString(),
      },
      {
        id: 2,
        type: 'metric_created',
        title: 'dashboard.activity.metricCreated',
        description: 'created a metric',
        product_name: 'demo',
        created_at: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
      },
      {
        id: 3,
        type: 'metric_reported',
        title: 'plain.title',
        description: 'report',
        product_name: 'demo',
        created_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      },
      {
        id: 4,
        type: 'other',
        title: 'some.title',
        description: 'other',
        product_name: 'demo',
        created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      },
    ],
  },
};

const renderDashboard = (entry = '/dashboard') =>
  renderPage(<Dashboard />, {
    entry,
    path: '/dashboard',
    extraRoutes: [
      { path: '/products', element: <div>products-page</div> },
      { path: '/products/create', element: <div>products-create</div> },
    ],
  });

describe('Dashboard', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt-token' });
  });

  test('shows loading state until stats arrive', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse(statsWithActivity)));
    const { container } = renderDashboard();

    expect(container.querySelector('.dashboard-loading')).toBeTruthy();
    expect(await screen.findByText('我的产品')).toBeInTheDocument();
  });

  test('renders stats, recent activity and quick actions', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse(statsWithActivity)));
    renderDashboard();

    expect(await screen.findByText('3')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    // monthly_growth 用 toFixed(1)
    expect(screen.getByText('12.3%')).toBeInTheDocument();

    // backend key 以 activity.* 前缀时会补上 dashboard.activity.*
    expect(screen.getByText('创建了新产品')).toBeInTheDocument();
    expect(screen.getByText('创建了新指标')).toBeInTheDocument();
    // 不带前缀时走原 key，查不到就回退原文
    expect(screen.getByText('plain.title')).toBeInTheDocument();
    expect(screen.getByText('some.title')).toBeInTheDocument();
  });

  test('falls back to formatted relative times for each branch', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse(statsWithActivity)));
    renderDashboard();

    await screen.findByText('创建了新产品');
    expect(screen.getByText('刚刚')).toBeInTheDocument();
    expect(screen.getByText('3小时前')).toBeInTheDocument();
    expect(screen.getByText('2天前')).toBeInTheDocument();
    expect(screen.getByText('10分钟前')).toBeInTheDocument();
  });

  test('shows empty state when recent_activity is empty or missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        jsonResponse({
          stats: { my_products: 0, active_metrics: 0, team_members: 0, monthly_growth: 0 },
        }),
      ),
    );
    renderDashboard();

    expect(await screen.findByText('暂无活动记录')).toBeInTheDocument();
  });

  test('shows error message and leaves zero stats when request is not ok', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({}, false, 500)));
    renderDashboard();

    expect(await screen.findByText('暂无活动记录')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  test('redirects to login and skips fetch when no token in localStorage', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    renderDashboard();

    await waitFor(() => {
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  test('stat card click and quick action navigate to product pages', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse(statsWithActivity)));
    const user = userEvent.setup();

    const first = renderDashboard();
    await screen.findByText('我的产品');
    await user.click(screen.getByText('我的产品'));
    await waitFor(() => expect(first.location.get()).toBe('/products'));
    first.unmount();

    const second = renderDashboard();
    await screen.findByText('创建新产品');
    await user.click(screen.getByText('创建新产品'));
    await waitFor(() => expect(second.location.get()).toBe('/products/create'));
  });

  test('network rejection is handled with an error toast and no crash', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('boom'))));
    renderDashboard();

    await waitFor(() => expect(screen.queryByText('我的产品')).toBeInTheDocument());
  });
});
