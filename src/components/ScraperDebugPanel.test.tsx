import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import ScraperDebugPanel from './ScraperDebugPanel';

const post = vi.fn();
vi.mock('../services/api', () => ({
  default: { post: (...args: unknown[]) => post(...args) },
}));

const config = (overrides: Partial<Parameters<typeof getConfigBase>[0]> = {}) => ({
  ...getConfigBase,
  ...overrides,
});
const getConfigBase = {
  url: 'https://example.com',
  selectorType: 'css' as const,
  selector: '.count',
  textProcessing: 'number',
};

describe('ScraperDebugPanel', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
    post.mockReset();
  });

  test('renders the placeholder before any test run', () => {
    renderWithI18n(<ScraperDebugPanel getConfig={() => config()} />);
    expect(screen.getByText('在线调试')).toBeInTheDocument();
    expect(screen.getByText(/点击"测试采集"按钮验证配置是否正确/)).toBeInTheDocument();
  });

  test('blocks when the config has no URL', () => {
    renderWithI18n(<ScraperDebugPanel getConfig={() => config({ url: '' })} />);
    fireEvent.click(screen.getByRole('button', { name: /测试采集/ }));
    expect(screen.getByText('请先输入目标网页 URL')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  test('blocks when the config has no selector', () => {
    renderWithI18n(<ScraperDebugPanel getConfig={() => config({ selector: '' })} />);
    fireEvent.click(screen.getByRole('button', { name: /测试采集/ }));
    expect(screen.getByText('请先输入选择器表达式')).toBeInTheDocument();
  });

  test('posts the config and renders a successful result', async () => {
    post.mockResolvedValue({
      data: {
        success: true,
        extracted_value: '42',
        status_code: 200,
        response_time_ms: 120,
        matched_html: '<div class="count">42</div>',
      },
    });
    renderWithI18n(<ScraperDebugPanel getConfig={() => config()} />);
    fireEvent.click(screen.getByRole('button', { name: /测试采集/ }));
    await waitFor(() => expect(screen.getByText('采集成功')).toBeInTheDocument());
    expect(post).toHaveBeenCalledWith('/scraper/debug', {
      url: 'https://example.com',
      selector_type: 'css',
      selector: '.count',
      text_processing: 'number',
      regex_pattern: undefined,
    });
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('200')).toBeInTheDocument();
    expect(screen.getByText('120 ms')).toBeInTheDocument();
    expect(screen.getByText('匹配的 HTML 元素')).toBeInTheDocument();
  });

  test('successful result without a value shows the empty placeholder', async () => {
    post.mockResolvedValue({ data: { success: true, status_code: 200 } });
    renderWithI18n(<ScraperDebugPanel getConfig={() => config()} />);
    fireEvent.click(screen.getByRole('button', { name: /测试采集/ }));
    await waitFor(() => expect(screen.getByText('采集成功')).toBeInTheDocument());
    expect(screen.getByText('(空值)')).toBeInTheDocument();
  });

  test('renders a failed result with error and security warning', async () => {
    post.mockResolvedValue({
      data: {
        success: false,
        error: 'selector not found',
        security_warning: 'blocked intranet',
        status_code: 403,
      },
    });
    renderWithI18n(<ScraperDebugPanel getConfig={() => config()} />);
    fireEvent.click(screen.getByRole('button', { name: /测试采集/ }));
    await waitFor(() => expect(screen.getByText('采集失败')).toBeInTheDocument());
    expect(screen.getByText('未能提取')).toBeInTheDocument();
    expect(screen.getByText('selector not found')).toBeInTheDocument();
    expect(screen.getByText('blocked intranet')).toBeInTheDocument();
    expect(screen.getByText('403')).toBeInTheDocument();
  });

  test('shows a N/A status when the response has no status code', async () => {
    post.mockResolvedValue({ data: { success: true, extracted_value: 'x' } });
    renderWithI18n(<ScraperDebugPanel getConfig={() => config()} />);
    fireEvent.click(screen.getByRole('button', { name: /测试采集/ }));
    await waitFor(() => expect(screen.getByText('采集成功')).toBeInTheDocument());
    expect(screen.getAllByText('N/A').length).toBeGreaterThanOrEqual(1);
  });

  test('shows the API error message from the response', async () => {
    post.mockRejectedValue({ response: { data: { error: 'bad request' } } });
    renderWithI18n(<ScraperDebugPanel getConfig={() => config()} />);
    fireEvent.click(screen.getByRole('button', { name: /测试采集/ }));
    await waitFor(() => expect(screen.getByText('bad request')).toBeInTheDocument());
  });

  test('falls back to the thrown error message', async () => {
    post.mockRejectedValue(new Error('boom'));
    renderWithI18n(<ScraperDebugPanel getConfig={() => config()} />);
    fireEvent.click(screen.getByRole('button', { name: /测试采集/ }));
    await waitFor(() => expect(screen.getByText('boom')).toBeInTheDocument());
  });

  test('falls back to the generic network message', async () => {
    post.mockRejectedValue({});
    renderWithI18n(<ScraperDebugPanel getConfig={() => config()} />);
    fireEvent.click(screen.getByRole('button', { name: /测试采集/ }));
    await waitFor(() =>
      expect(screen.getByText(/调试请求失败，请检查网络连接/)).toBeInTheDocument(),
    );
  });

  test('renders English copy', async () => {
    await setLanguage('en-US');
    renderWithI18n(<ScraperDebugPanel getConfig={() => config()} />);
    expect(screen.getByText('Online Debug')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Test Scrape/ })).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
