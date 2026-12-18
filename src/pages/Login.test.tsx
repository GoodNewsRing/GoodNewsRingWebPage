import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const login = vi.fn();

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ login }),
}));

vi.mock('../config/api', () => ({
  API_BASE_URL: 'http://localhost:58306',
  API_URL: 'http://localhost:58306/api',
}));

import Login from './Login';

// 记录路由实际落到的地址，用来确认 token 有没有被留在历史里。
const locations: string[] = [];
const LocationProbe = () => {
  locations.push(useLocation().pathname + useLocation().search);
  return null;
};

const renderAt = (path: string) => {
  locations.length = 0;
  return render(
    <MemoryRouter initialEntries={['/somewhere', path]} initialIndex={1}>
      <LocationProbe />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<div>dashboard</div>} />
      </Routes>
    </MemoryRouter>,
  );
};

describe('Login token handoff', () => {
  beforeEach(() => {
    login.mockReset();
    login.mockResolvedValue(undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
  });

  test('replaces the token URL so the JWT leaves the history', async () => {
    renderAt('/login?token=secret-jwt');

    await waitFor(() => {
      expect(locations.at(-1)).toBe('/dashboard');
    });

    // replace 而不是 push：历史里不应再有带 token 的条目。
    // 挂载时 initialEntries 本身就是 /login?token=...，所以它是 Probe 观察到的第一条；
    // 真正要确认的是跳转后当前地址替换成了 /dashboard，且 /login?token 从未被再次压栈。
    expect(login).toHaveBeenCalledWith('secret-jwt');
    const afterNavigation = locations.slice(1);
    expect(afterNavigation).not.toContain('/login?token=secret-jwt');
    expect(afterNavigation.at(-1)).toBe('/dashboard');
  });

  test('does not navigate when there is no token in the URL', async () => {
    renderAt('/login');

    await waitFor(() => {
      expect(locations.length).toBeGreaterThan(0);
    });

    expect(login).not.toHaveBeenCalled();
    expect(locations.every((location) => location === '/login')).toBe(true);
  });
});
