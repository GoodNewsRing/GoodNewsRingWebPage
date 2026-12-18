import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import CustomBreadcrumb from './Breadcrumb';

vi.mock('../config/api', () => ({
  API_BASE_URL: 'http://api.test',
  API_URL: 'http://api.test/api',
}));

const locations: string[] = [];
const LocationProbe = () => {
  locations.push(useLocation().pathname);
  return null;
};

const renderAt = async (path: string, route: string) => {
  return renderWithI18n(
    <MemoryRouter initialEntries={[path]}>
      <LocationProbe />
      <Routes>
        <Route path={route} element={<CustomBreadcrumb />} />
      </Routes>
    </MemoryRouter>,
  );
};

const respondWith = (data: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: async () => data }),
  );

describe('CustomBreadcrumb', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
    locations.length = 0;
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.spyOn(window.localStorage, 'getItem').mockReturnValue('tok');
  });

  test('renders nothing on the dashboard', async () => {
    const { container } = await renderAt('/dashboard', '/dashboard');
    expect(container.querySelector('.custom-breadcrumb')).toBeNull();
  });

  test('renders home + products on the product list', async () => {
    const { container } = await renderAt('/products', '/products');
    expect(screen.getByText('首页')).toBeInTheDocument();
    expect(screen.getByText('产品')).toBeInTheDocument();
    // antd Breadcrumb 的分隔符也会渲染成 li，这里只断言内容。
    expect(container.querySelectorAll('.breadcrumb-current')).toHaveLength(1);
    expect(screen.getByText('首页')).toBeInTheDocument();
    expect(screen.queryByText('创建产品')).toBeNull();
    // 最后一项是当前页，带 breadcrumb-current。
    expect(container.querySelector('.breadcrumb-current')).toBeInTheDocument();
  });

  test('home click navigates to the dashboard', async () => {
    await renderAt('/products', '/products');
    fireEvent.click(screen.getByText('首页'));
    await waitFor(() => expect(locations.at(-1)).toBe('/dashboard'));
  });

  test('create product adds the create crumb', async () => {
    await renderAt('/products/create', '/products/create');
    expect(screen.getByText('创建产品')).toBeInTheDocument();
  });

  test('product detail falls back to a generic name when the fetch fails', async () => {
    await renderAt('/products/5', '/products/:id');
    expect(screen.getByText('产品 5')).toBeInTheDocument();
  });

  test('product detail shows the fetched name and navigates from the parent crumb', async () => {
    respondWith({ product: { id: 5, name: 'Real Name' } });
    await renderAt('/products/5', '/products/:id');
    await waitFor(() => expect(screen.getByText('Real Name')).toBeInTheDocument());
    fireEvent.click(screen.getByText('产品'));
    await waitFor(() => expect(locations.at(-1)).toBe('/products'));
  });

  test('edit product page has an edit crumb and parent click', async () => {
    respondWith({ product: { id: 5, name: 'Real Name' } });
    await renderAt('/products/5/edit', '/products/:id/edit');
    await waitFor(() => expect(screen.getByText('Real Name')).toBeInTheDocument());
    expect(screen.getByText('编辑')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Real Name'));
    await waitFor(() => expect(locations.at(-1)).toBe('/products/5'));
  });

  test('dashboard page adds a dashboard crumb', async () => {
    respondWith({ product: { id: 5, name: 'Real Name' } });
    await renderAt('/products/5/dashboard', '/products/:id/dashboard');
    await waitFor(() => expect(screen.getByText('Real Name')).toBeInTheDocument());
    expect(screen.getByText('大屏监控')).toBeInTheDocument();
  });

  test('metrics page adds a metrics crumb', async () => {
    respondWith({ product: { id: 5, name: 'Real Name' } });
    await renderAt('/products/5/metrics', '/products/:id/metrics');
    await waitFor(() => expect(screen.getByText('Real Name')).toBeInTheDocument());
    expect(screen.getByText('指标管理')).toBeInTheDocument();
  });

  test('team page adds a team crumb', async () => {
    respondWith({ product: { id: 5, name: 'Real Name' } });
    await renderAt('/products/5/team', '/products/:id/team');
    await waitFor(() => expect(screen.getByText('Real Name')).toBeInTheDocument());
    expect(screen.getByText('团队管理')).toBeInTheDocument();
  });

  test('create metric page adds product, metrics and create metric crumbs', async () => {
    respondWith({ product: { id: 5, name: 'Real Name' } });
    await renderAt('/products/5/metrics/create', '/products/:id/metrics/create');
    await waitFor(() => expect(screen.getByText('Real Name')).toBeInTheDocument());
    expect(screen.getByText('指标管理')).toBeInTheDocument();
    expect(screen.getByText('创建指标')).toBeInTheDocument();
  });

  test('metric name click navigates to the metric detail', async () => {
    respondWith({ metric: { id: 7, name: 'Stars', product: { id: 5, name: 'Real Name' } } });
    await renderAt('/products/5/metrics/7/edit', '/products/:id/metrics/:metricId/edit');
    await waitFor(() => expect(screen.getByText('Stars')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Stars'));
    await waitFor(() => expect(locations.at(-1)).toBe('/products/5/metrics/7'));
  });

  test('create metric crumb clicks navigate to product and metrics list', async () => {
    respondWith({ product: { id: 5, name: 'Real Name' } });
    await renderAt('/products/5/metrics/create', '/products/:id/metrics/create');
    await waitFor(() => expect(screen.getByText('Real Name')).toBeInTheDocument());
    fireEvent.click(screen.getByText('指标管理'));
    await waitFor(() => expect(locations.at(-1)).toBe('/products/5/metrics'));
  });

  test('dashboard, metrics, team crumbs navigate back to the product', async () => {
    respondWith({ product: { id: 5, name: 'Real Name' } });
    for (const route of ['dashboard', 'metrics', 'team'] as const) {
      await renderAt(`/products/5/${route}`, `/products/:id/${route}`);
      await waitFor(() => expect(screen.getByText('Real Name')).toBeInTheDocument());
      fireEvent.click(screen.getByText('Real Name'));
      await waitFor(() => expect(locations.at(-1)).toBe('/products/5'));
      document.body.innerHTML = '';
    }
  });

  test('metric crumb click navigates to the metrics list', async () => {
    respondWith({ metric: { id: 7, name: 'Stars', product: { id: 5, name: 'Real Name' } } });
    await renderAt('/products/5/metrics/7/edit', '/products/:id/metrics/:metricId/edit');
    await waitFor(() => expect(screen.getByText('Stars')).toBeInTheDocument());
    fireEvent.click(screen.getByText('指标管理'));
    await waitFor(() => expect(locations.at(-1)).toBe('/products/5/metrics'));
  });

  test('product name click navigates to the product detail', async () => {
    respondWith({ metric: { id: 7, name: 'Stars', product: { id: 5, name: 'Real Name' } } });
    await renderAt('/products/5/metrics/7/edit', '/products/:id/metrics/:metricId/edit');
    await waitFor(() => expect(screen.getByText('Stars')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Real Name'));
    await waitFor(() => expect(locations.at(-1)).toBe('/products/5'));
  });

  test('metric detail fetches the metric and its product', async () => {
    respondWith({ metric: { id: 7, name: 'Stars', product: { id: 5, name: 'Real Name' } } });
    await renderAt('/products/5/metrics/7', '/products/:id/metrics/:metricId');
    await waitFor(() => expect(screen.getByText('Stars')).toBeInTheDocument());
    expect(screen.getByText('Real Name')).toBeInTheDocument();
  });

  test('metric detail falls back to generic names', async () => {
    await renderAt('/products/5/metrics/7', '/products/:id/metrics/:metricId');
    expect(screen.getByText('产品 5')).toBeInTheDocument();
    expect(screen.getByText('指标 7')).toBeInTheDocument();
  });

  test('metric edit page adds the edit metric crumb', async () => {
    respondWith({ metric: { id: 7, name: 'Stars', product: { id: 5, name: 'Real Name' } } });
    await renderAt('/products/5/metrics/7/edit', '/products/:id/metrics/:metricId/edit');
    await waitFor(() => expect(screen.getByText('Stars')).toBeInTheDocument());
    expect(screen.getByText('编辑指标')).toBeInTheDocument();
  });

  test('alerts crumb click navigates to the metric detail', async () => {
    respondWith({ metric: { id: 7, name: 'Stars', product: { id: 5, name: 'Real Name' } } });
    await renderAt('/products/5/metrics/7/alerts/create', '/products/:id/metrics/:metricId/alerts/create');
    await waitFor(() => expect(screen.getByText('Stars')).toBeInTheDocument());
    fireEvent.click(screen.getByText('提醒配置'));
    await waitFor(() => expect(locations.at(-1)).toBe('/products/5/metrics/7/alerts'));
  });

  test('metric alerts page adds the alerts crumb', async () => {
    respondWith({ metric: { id: 7, name: 'Stars', product: { id: 5, name: 'Real Name' } } });
    await renderAt('/products/5/metrics/7/alerts', '/products/:id/metrics/:metricId/alerts');
    await waitFor(() => expect(screen.getByText('Stars')).toBeInTheDocument());
    expect(screen.getByText('提醒配置')).toBeInTheDocument();
  });

  test('create alert page adds alerts and create alert crumbs', async () => {
    respondWith({ metric: { id: 7, name: 'Stars', product: { id: 5, name: 'Real Name' } } });
    await renderAt(
      '/products/5/metrics/7/alerts/create',
      '/products/:id/metrics/:metricId/alerts/create',
    );
    await waitFor(() => expect(screen.getByText('Stars')).toBeInTheDocument());
    expect(screen.getByText('提醒配置')).toBeInTheDocument();
    expect(screen.getByText('创建提醒')).toBeInTheDocument();
  });

  test('admin root shows home + admin', async () => {
    await renderAt('/admin', '/admin');
    expect(screen.getByText('管理员')).toBeInTheDocument();
  });

  test('admin users page adds the users crumb', async () => {
    await renderAt('/admin/users', '/admin/users');
    expect(screen.getByText('用户管理')).toBeInTheDocument();
  });

  test('admin scheduled tasks page adds the tasks crumb', async () => {
    await renderAt('/admin/scheduled-tasks', '/admin/scheduled-tasks');
    expect(screen.getByText('定时任务')).toBeInTheDocument();
  });

  test('admin task detail keeps the scheduled crumb clickable', async () => {
    await renderAt('/admin/scheduled-tasks/42', '/admin/scheduled-tasks/:taskId');
    expect(screen.getByText('定时任务')).toBeInTheDocument();
    fireEvent.click(screen.getByText('定时任务'));
    await waitFor(() => expect(locations.at(-1)).toBe('/admin/scheduled-tasks'));
  });

  test('admin crumb click navigates to /admin', async () => {
    await renderAt('/admin/users', '/admin/users');
    fireEvent.click(screen.getByText('管理员'));
    await waitFor(() => expect(locations.at(-1)).toBe('/admin'));
  });

  test('manual items override the generated ones and path clicks navigate', async () => {
    // 手动 items 两条，防止因为只有一条而被隐藏。
    renderWithI18n(
      <MemoryRouter initialEntries={['/whatever']}>
        <LocationProbe />
        <Routes>
          <Route
            path="/whatever"
            element={
              <CustomBreadcrumb
                items={[{ title: 'A', path: '/products' }, { title: 'B' }]}
              />
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('B')).toBeInTheDocument();
    fireEvent.click(screen.getByText('A'));
    await waitFor(() => expect(locations.at(-1)).toBe('/products'));
  });

  test('a single manual item hides the breadcrumb', () => {
    const { container } = renderWithI18n(
      <MemoryRouter>
        <CustomBreadcrumb items={[{ title: 'only' }]} />
      </MemoryRouter>,
    );
    expect(container.querySelector('.custom-breadcrumb')).toBeNull();
  });

  test('metric without product info leaves the product name generic', async () => {
    respondWith({ metric: { id: 7, name: 'Stars' } });
    await renderAt('/products/5/metrics/7', '/products/:id/metrics/:metricId');
    await waitFor(() => expect(screen.getByText('Stars')).toBeInTheDocument());
    expect(screen.getByText('产品 5')).toBeInTheDocument();
  });

  test('metric detail pages outside the known suffixes fall back to parent crumbs only', async () => {
    respondWith({ metric: { id: 7, name: 'Stars', product: { id: 5, name: 'Real Name' } } });
    // 未知的指标子路径：只生成首页/产品/指标管理。
    await renderAt('/products/5/metrics/7/unknown', '/products/:id/metrics/:metricId/unknown');
    await waitFor(() => expect(screen.getByText('Real Name')).toBeInTheDocument());
    expect(screen.getByText('指标管理')).toBeInTheDocument();
    expect(screen.queryByText('Stars')).toBeNull();
  });

  test('ignores non-ok responses without crashing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
    await renderAt('/products/5', '/products/:id');
    expect(screen.getByText('产品 5')).toBeInTheDocument();
  });

  test('locale switch uses English crumbs', async () => {
    await setLanguage('en-US');
    await renderAt('/products', '/products');
    expect(screen.getByText('Home')).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
