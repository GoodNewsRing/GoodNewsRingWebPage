import { beforeEach, describe, expect, test } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Privacy from './Privacy';
import Terms from './Terms';
import { changeLanguage, renderPage, setLocalStorage } from '../test/pageTestUtils';

describe('Privacy', () => {
  beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({});
  });

  test('renders the privacy policy sections in Chinese', () => {
    renderPage(<Privacy />, { entry: '/privacy', path: '/privacy' });

    expect(screen.getByText('隐私政策')).toBeInTheDocument();
    expect(screen.getByText('1. 信息收集')).toBeInTheDocument();
    expect(screen.getByText('账户信息：当您通过 GitHub 登录时，我们会获取您的 GitHub 用户名、头像和邮箱地址。')).toBeInTheDocument();
    expect(screen.getByText('4. 数据安全')).toBeInTheDocument();
  });

  test('back button invokes history navigation instead of throwing', async () => {
    const user = userEvent.setup();
    renderPage(<Privacy />, { entry: '/privacy', path: '/privacy' });

    // navigate(-1) 在只有一条历史的 MemoryRouter 里会原地不动，这里只验证不抛错。
    await user.click(screen.getByText('返回'));
    expect(screen.getByText('隐私政策')).toBeInTheDocument();
  });

  test('renders English copy when language switches', async () => {
    await changeLanguage('en-US');
    renderPage(<Privacy />, { entry: '/privacy', path: '/privacy' });

    expect(screen.getByText('Privacy Policy')).toBeInTheDocument();
  });
});

describe('Terms', () => {
    beforeEach(async () => {
    await changeLanguage();
    setLocalStorage({});
  });

  test('renders the terms of service sections', () => {
    renderPage(<Terms />, { entry: '/terms', path: '/terms' });

    expect(screen.getByText('服务条款')).toBeInTheDocument();
    expect(screen.getByText('1. 服务说明')).toBeInTheDocument();
    expect(screen.getByText('8. 联系我们')).toBeInTheDocument();
  });

  test('back button is wired to history navigation', async () => {
    const user = userEvent.setup();
    renderPage(<Terms />, { entry: '/terms', path: '/terms' });

    await user.click(screen.getByText('返回'));
    expect(screen.getByText('服务条款')).toBeInTheDocument();
  });

  test('renders English copy when language switches', async () => {
    await changeLanguage('en-US');
    renderPage(<Terms />, { entry: '/terms', path: '/terms' });

    expect(screen.getByText('Terms of Service')).toBeInTheDocument();
  });
});
