import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductMetrics from './ProductMetrics';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

/**
 * 行上绑定了 onRow onClick 跳详情，行内按钮没有 stopPropagation（真实缺陷）。
 * 要让删除/切换状态等按钮的 handler 真正跑完，这里把 useNavigate 换成 spy，
 * 避免点击后组件被路由卸载。
 */
const navigateSpy = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateSpy };
});

const product = { id: 7, name: 'Demo', description: 'demo' };
const metrics = [
  {
    id: 1,
    name: 'Stars',
    description: 'star count',
    type: 'github_star',
    unit: '⭐',
    enabled: true,
    config: '{}',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '',
  },
];

type Handler = (url: string, init?: RequestInit) => unknown;
const stubFetch = (handler: Handler) => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => Promise.resolve(handler(url, init)) as Promise<Response>);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const defaultHandler: Handler = (url, init) => {
  if (init?.method === 'PATCH' || init?.method === 'DELETE') return jsonResponse({});
  if (url.endsWith('/metrics')) return jsonResponse({ metrics });
  return jsonResponse({ product });
};

const renderMetrics = () =>
  renderPage(<ProductMetrics />, { entry: '/products/7/metrics', path: '/products/:id/metrics' });

describe('ProductMetrics handlers with navigation stubbed', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
    navigateSpy.mockReset();
  });

  test('row icon buttons call navigate with their targets', async () => {
    const user = userEvent.setup();
    stubFetch(defaultHandler);
    renderMetrics();
    await screen.findByText('Stars');

    const row = screen.getByText('Stars').closest('tr')!;
    // [name, view, edit, configure, delete]
    await user.click(row.querySelectorAll('button')[1]!);
    expect(navigateSpy).toHaveBeenCalledWith('/products/7/metrics/1');

    await user.click(row.querySelectorAll('button')[2]!);
    expect(navigateSpy).toHaveBeenCalledWith('/products/7/metrics/1/edit');

    await user.click(row.querySelectorAll('button')[3]!);
    expect(navigateSpy).toHaveBeenCalledWith('/products/7/metrics/1/alerts');
  });

  test('delete confirms, deletes and refetches', async () => {
    const fetchMock = stubFetch(defaultHandler);
    renderMetrics();
    await screen.findByText('Stars');

    fireEvent.click(screen.getByText('Stars').closest('tr')!.querySelectorAll('button')[4]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(4));
  });

  test('delete failure shows error toast', async () => {
    stubFetch((url, init) => {
      if (init?.method === 'DELETE') return jsonResponse({}, false, 500);
      return defaultHandler(url, init);
    });
    renderMetrics();
    await screen.findByText('Stars');

    fireEvent.click(screen.getByText('Stars').closest('tr')!.querySelectorAll('button')[4]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('删除指标失败')).toBeInTheDocument();
  });

  test('delete without token shows login-required toast', async () => {
    stubFetch(defaultHandler);
    renderMetrics();
    await screen.findByText('Stars');

    setLocalStorage({});
    fireEvent.click(screen.getByText('Stars').closest('tr')!.querySelectorAll('button')[4]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok = [...document.querySelectorAll('.ant-popover button')]
      .find((button) => button.textContent?.includes('确') && !button.textContent?.includes('取消'));
    fireEvent.click(ok!);

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('toggle switch patches and refetches', async () => {
    const fetchMock = stubFetch(defaultHandler);
    renderMetrics();
    await screen.findByText('Stars');

    fireEvent.click(document.querySelectorAll('.ant-switch')[0]);
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true));
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(3));
    expect(await screen.findByText('指标已禁用')).toBeInTheDocument();
  });
});
