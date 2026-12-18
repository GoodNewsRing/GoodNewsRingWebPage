import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '../i18n';

/**
 * 页面测试共用的渲染工具。集中处理：
 * - MemoryRouter + 路由参数（useParams 需要真实路由上下文）
 * - localStorage mock（全局 setup 里 localStorage.getItem 是裸 vi.fn）
 * - i18n 固定到中文，避免 jsdom navigator.language 带来的不确定
 * - 记录当前路由，便于断言 navigate 的去向
 */

export const setLocalStorage = (values: Record<string, string | null | undefined>) => {
  const getItem = localStorage.getItem as unknown as ReturnType<typeof vi.fn>;
  getItem.mockImplementation((key: string) => {
    const value = values[key];
    return value === undefined ? null : value;
  });
  const setItem = localStorage.setItem as unknown as ReturnType<typeof vi.fn>;
  setItem.mockImplementation(() => undefined);
  const removeItem = localStorage.removeItem as unknown as ReturnType<typeof vi.fn>;
  removeItem.mockImplementation(() => undefined);
  const clear = localStorage.clear as unknown as ReturnType<typeof vi.fn>;
  clear.mockImplementation(() => undefined);
};

export const getStoredToken = () => localStorage.getItem as unknown as ReturnType<typeof vi.fn>;

export const latestLocation = () => {
  let current = '';
  const Probe: React.FC = () => {
    const location = useLocation();
    current = `${location.pathname}${location.search}`;
    return null;
  };
  return {
    Probe,
    get: () => current,
  };
};

export const changeLanguage = (language = 'zh-CN') => i18n.changeLanguage(language);

export interface RenderPageOptions {
  /** 初始 URL，默认 '/' */
  entry?: string;
  /** 页面自身匹配的路由，默认 '*' */
  path?: string;
  /** 额外注册的路由，用于断言跳转目标 */
  extraRoutes?: Array<{ path: string; element: React.ReactNode }>;
}

export const renderPage = (ui: React.ReactElement, options: RenderPageOptions = {}) => {
  const { entry = '/', path = '*', extraRoutes = [] } = options;
  const location = latestLocation();
  return {
    location,
    ...render(
      <MemoryRouter initialEntries={[entry]}>
        <location.Probe />
        <Routes>
          <Route path={path} element={ui} />
          {extraRoutes.map((route) => (
            <Route key={route.path} path={route.path} element={route.element} />
          ))}
        </Routes>
      </MemoryRouter>,
    ),
  };
};

export const mockClipboard = (impl?: () => Promise<void>) => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(impl || (() => Promise.resolve())) },
  });
};

export const jsonResponse = (body: unknown, ok = true, status = 200) =>
  Promise.resolve({
    ok,
    status,
    json: async () => body,
  } as Response);

/**
 * 中文 antd 的确认弹窗按钮。Modal.confirm 会异步挂载到一个 portal 里。
 */
export const confirmButtonText = '确 定';
