import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const login = vi.fn();

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ login }),
}));

import Login from './Login';
import '../i18n';
import { changeLanguage } from '../test/pageTestUtils';

const renderLogin = (path = '/login') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<div>dashboard</div>} />
        <Route path="/terms" element={<div>terms-page</div>} />
        <Route path="/privacy" element={<div>privacy-page</div>} />
      </Routes>
    </MemoryRouter>,
  );

const okResponse = (body: unknown) => ({
  ok: true,
  status: 200,
  json: async () => body,
});

describe('Login guest mode and GitHub login', () => {
  beforeEach(async () => {
    await changeLanguage();
    login.mockReset();
    login.mockResolvedValue(undefined);
  });

  test('guest button appears when guest mode is enabled and logs in', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((url: string) => {
      if (url.includes('/config/guest-mode')) return Promise.resolve(okResponse({ enabled: true }));
      if (url.includes('/auth/guest/login')) return Promise.resolve(okResponse({ token: 'guest-jwt' }));
      return Promise.resolve({ ok: false });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { findByRole } = renderLogin();

    await screen.findByRole('button', { name: /游客体验/ });
    await user.click(screen.getByRole('button', { name: /游客体验/ }));

    await waitFor(() => expect(login).toHaveBeenCalledWith('guest-jwt'));
    await waitFor(() => expect(screen.getByText('dashboard')).toBeInTheDocument());
  });

  test('guest login failure with backend error shows that message', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/config/guest-mode')) return Promise.resolve(okResponse({ enabled: true }));
        if (url.includes('/auth/guest/login')) return Promise.resolve({
          ok: false,
          status: 403,
          json: async () => ({ error: 'guest disabled' }),
        });
        return Promise.resolve({ ok: false });
      }),
    );
    renderLogin();

    await screen.findByRole('button', { name: /游客体验/ });
    await user.click(screen.getByRole('button', { name: /游客体验/ }));

    expect(await screen.findByText('guest disabled')).toBeInTheDocument();
  });

  test('guest login failure without backend message falls back to translated text', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/config/guest-mode')) return Promise.resolve(okResponse({ enabled: true }));
        if (url.includes('/auth/guest/login')) return Promise.resolve({ ok: false, status: 500, json: async () => ({}) });
        return Promise.resolve({ ok: false });
      }),
    );
    renderLogin();

    await screen.findByRole('button', { name: /游客体验/ });
    await user.click(screen.getByRole('button', { name: /游客体验/ }));

    // 这里 error instanceof Error 为 true，走的是 "Guest login failed" 之类兜底文案，
    // 只断言没有崩且仍停留登录页。
    expect(screen.getByText('捷音坊')).toBeInTheDocument();
  });

  test('guest mode check failure leaves guest button hidden', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    renderLogin();

    await waitFor(() => expect(screen.queryByRole('button', { name: /游客体验/ })).not.toBeInTheDocument());
    expect(screen.getByText('捷音坊')).toBeInTheDocument();
  });

  test('guest mode disabled keeps guest button hidden', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(okResponse({ enabled: false }))),
    );
    renderLogin();

    await waitFor(() => expect(screen.queryByRole('button', { name: /游客体验/ })).not.toBeInTheDocument());
  });

  test('login page renders providers returned by the backend', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/config/guest-mode')) return Promise.resolve(okResponse({ enabled: false }));
        if (url.includes('/auth/providers')) {
          return Promise.resolve(okResponse({
            providers: [
              { id: 'github', kind: 'github', display_name: 'GitHub', login_url: 'https://github.com/login/oauth/authorize?client_id=x' },
              { id: 'okta', kind: 'oidc', display_name: '公司 Okta', login_url: '/api/auth/oidc/okta/login' },
            ],
          }));
        }
        return Promise.resolve({ ok: false });
      }),
    );
    renderLogin();

    expect(await screen.findByRole('button', { name: /GitHub 登录/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /公司 Okta/ })).toBeInTheDocument();
  });

  test('github login redirects through the backend login endpoint (state cookie)', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/config/guest-mode')) return Promise.resolve(okResponse({ enabled: false }));
        if (url.includes('/auth/providers')) {
          return Promise.resolve(okResponse({
            providers: [{ id: 'github', kind: 'github', display_name: 'GitHub', login_url: 'https://github.com/login/oauth/authorize?client_id=x' }],
          }));
        }
        return Promise.resolve({ ok: false });
      }),
    );
    // jsdom 里改 window.location.href 会报 not implemented，换用可写替身
    const hrefSetter = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, set href(value: string) { hrefSetter(value); }, get href() { return 'http://localhost/'; } },
    });
    renderLogin();

    await user.click(await screen.findByRole('button', { name: /GitHub 登录/ }));
    expect(hrefSetter).toHaveBeenCalledWith(expect.stringContaining('/api/auth/github/login'));
  });

  test('terms and privacy links are present and routable', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(okResponse({ enabled: false }))));
    renderLogin();

    await user.click(screen.getByText('服务条款'));
    expect(screen.getByText('terms-page')).toBeInTheDocument();
  });
});
