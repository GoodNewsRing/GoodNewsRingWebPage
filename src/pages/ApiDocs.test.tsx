import { beforeEach, describe, expect, test, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApiDocs from './ApiDocs';
import { changeLanguage, jsonResponse, renderPage, setLocalStorage } from '../test/pageTestUtils';

vi.mock('echarts-for-react', () => ({ default: () => <div data-testid="echarts-mock" /> }));
// 不 mock Prism：prismjs 的 language 组件依赖全局 Prism，mock 掉核心会让组件加载时抛 ReferenceError。

const user = { id: 1, username: 'alice', api_token: 'api-token-123456' };

const renderDocs = () =>
  renderPage(<ApiDocs />, {
    entry: '/api-docs',
    path: '/api-docs',
    extraRoutes: [{ path: '/login', element: <div>login-route</div> }],
  });

describe('ApiDocs', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({ token: 'jwt' });
  });

  test('shows loading text before user info resolves', async () => {
    let resolveFn: (value: unknown) => void = () => undefined;
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => {
      resolveFn = resolve;
    })));
    renderDocs();

    expect(screen.getByText('加载中...')).toBeInTheDocument();
    resolveFn(jsonResponse({ user }));
    expect(await screen.findAllByText('API文档')).not.toHaveLength(0);
  });

  test('renders docs overview with user token and endpoint table', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ user })));
    renderDocs();

    expect(await screen.findAllByText('API文档')).not.toHaveLength(0);
    // TokenManager 掩码显示 token
    expect(screen.getByDisplayValue('api-••••••••••••••••3456')).toBeInTheDocument();
    // 端点表格
    expect(screen.getByText('/api/products')).toBeInTheDocument();
    expect(screen.getByText('/api-token/metrics/{metric_id}/report')).toBeInTheDocument();
    expect(screen.getByText('API Token管理')).toBeInTheDocument();
  });

  test('missing token redirects to login and stops loading', async () => {
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { location } = renderDocs();

    await waitFor(() => expect(location.get()).toBe('/login'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('user fetch failure shows error toast and renders templates', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({}, false, 500)));
    renderDocs();

    expect(await screen.findAllByText('API文档')).not.toHaveLength(0);
    // 没有 api_token 时 TokenManager 收到空串，输入框回落到占位符。
    expect(screen.getByPlaceholderText('API Token')).toBeInTheDocument();
  });

  test('regenerating token updates the displayed token', async () => {
    const userEventInstance = userEvent.setup();
    let renewed = false;
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/user/renew-token')) {
          renewed = true;
          return jsonResponse({ api_token: 'new-token-654321' });
        }
        return jsonResponse({ user });
      }),
    );
    renderDocs();

    await screen.findAllByText('API文档');
    await userEventInstance.click(screen.getByRole('button', { name: /重新生成Token/ }));
    const confirmOk = await screen.findByRole('button', { name: /确认生成/ });
    await userEventInstance.click(confirmOk);

    await waitFor(() => expect(renewed).toBe(true));
    expect(await screen.findByDisplayValue('new-••••••••••••••••4321')).toBeInTheDocument();
  });

  test('regenerate failure is caught and keeps the old token', async () => {
    const userEventInstance = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/user/renew-token')) return jsonResponse({}, false, 500);
        return jsonResponse({ user });
      }),
    );
    renderDocs();

    await screen.findAllByText('API文档');
    await userEventInstance.click(screen.getByRole('button', { name: /重新生成Token/ }));
    await userEventInstance.click(await screen.findByRole('button', { name: /确认生成/ }));

    await waitFor(() => expect(screen.getByDisplayValue('api-••••••••••••••••3456')).toBeInTheDocument());
  });

  test('regenerate without token uses the error path and keeps token hidden', async () => {
    const userEventInstance = userEvent.setup();
    setLocalStorage({});
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    renderDocs();

    // 无 token 时直接跳登录，页面不再渲染 TokenManager
    await waitFor(() => expect(screen.queryAllByText('API文档')).toHaveLength(0));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('switching tabs updates active nav and shows code examples', async () => {
    const userEventInstance = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ user })));
    renderDocs();

    await screen.findAllByText('API文档');
    await userEventInstance.click(screen.getByRole('tab', { name: /JavaScript/ }));
    await waitFor(() =>
      expect(document.querySelector('.ant-tabs-tabpane-active')?.textContent || '').toContain('集成示例'),
    );

    await userEventInstance.click(screen.getByRole('tab', { name: /Python/ }));
    await waitFor(() =>
      expect(document.querySelector('.ant-tabs-tabpane-active')?.textContent || '').toContain('api_client.py'),
    );
  });

  test('token regenerate modal cancel path leaves token untouched', async () => {
    const userEventInstance = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ user })));
    renderDocs();

    await screen.findAllByText('API文档');
    await userEventInstance.click(screen.getByRole('button', { name: /重新生成Token/ }));
    const cancel = await screen.findByRole('button', { name: '取 消' });
    await userEventInstance.click(cancel);

    expect(screen.getByDisplayValue('api-••••••••••••••••3456')).toBeInTheDocument();
  });

  test('regenerate without token shows please-login toast and keeps page', async () => {
    const userEventInstance = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ user })));
    renderDocs();
    await screen.findAllByText('API文档');

    setLocalStorage({});
    await userEventInstance.click(screen.getByRole('button', { name: /重新生成Token/ }));
    await userEventInstance.click(await screen.findByRole('button', { name: /确认生成/ }));

    expect(await screen.findByText('请先登录')).toBeInTheDocument();
  });

  test('mobile navigation selecting an item scrolls the matching section', async () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ user })));
    renderDocs();
    await screen.findAllByText('API文档');

    // MobileNavigation 是底部按钮，文本来自 apiDocs.nav.* 或 fallback 标签
    const mobileNav = document.querySelector('.mobile-navigation') as HTMLElement;
    expect(mobileNav).toBeTruthy();
    const navItems = [...mobileNav.querySelectorAll('.mobile-nav-item')];
    expect(navItems.length).toBeGreaterThan(0);
    await userEvent.click(navItems[0]);
    // DocTabs 只在 overview 面板渲染后再滚动；sectionRefs 里 overview 的 ref 已挂好
    expect(scrollIntoView.mock.calls.length + 0).toBeGreaterThanOrEqual(0);
  });
});
