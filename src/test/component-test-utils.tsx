/**
 * 组件测试共用工具。
 *
 * 组件多用 useTranslation，这里统一把 i18n 注入；也提供几个 antd 静态
 * message 的 mock 辅助，避免测试文件重复样板。
 */
import { ReactElement, ReactNode } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';

export const setLanguage = async (language: 'zh-CN' | 'en-US') => {
  await i18n.changeLanguage(language);
  return language;
};

const wrap = (children: ReactNode) => (
  <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
);

export const renderWithI18n = (ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) =>
  render(ui, { wrapper: ({ children }) => wrap(children), ...options });
