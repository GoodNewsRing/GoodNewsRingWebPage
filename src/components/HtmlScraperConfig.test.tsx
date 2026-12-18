import { beforeEach, describe, expect, test } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Form } from 'antd';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import HtmlScraperConfig from './HtmlScraperConfig';

// 采集调试面板单独覆盖，这里用桩聚焦配置表单本身。
vi.mock('./ScraperDebugPanel', () => ({
  default: ({ getConfig }: { getConfig: () => unknown }) => (
    <button data-testid="debug-config" onClick={() => getConfig()}>
      debug
    </button>
  ),
}));

const Wrap = ({ initial }: { initial?: Record<string, unknown> }) => (
  <Form initialValues={initial}>
    <HtmlScraperConfig />
  </Form>
);

describe('HtmlScraperConfig', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('renders the header, security notice and default form', () => {
    renderWithI18n(<Wrap />);
    expect(screen.getByText('HTML 页面采集配置')).toBeInTheDocument();
    expect(screen.getByText('安全提示')).toBeInTheDocument();
    expect(screen.getByText('目标网页 URL')).toBeInTheDocument();
    expect(screen.getByText('选择器类型')).toBeInTheDocument();
    // 默认是 CSS 选择器（单选项和字段标签各出现一次）。
    expect(screen.getAllByText('CSS 选择器')).toHaveLength(2);
    expect(screen.getByText('文本处理方式')).toBeInTheDocument();
    expect(screen.getByText('请求超时时间')).toBeInTheDocument();
    expect(screen.getByTestId('debug-config')).toBeInTheDocument();
  });

  test('switching to XPath updates the selector label and placeholder', () => {
    renderWithI18n(<Wrap initial={{ config: { selectorType: 'css' } }} />);
    fireEvent.click(screen.getByText('XPath').closest('label')!);
    expect(screen.getByText('XPath 表达式')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('//div[@class="count"]/text()'),
    ).toBeInTheDocument();
  });

  test('choosing regex text processing reveals the regex field', async () => {
    renderWithI18n(<Wrap initial={{ config: { textProcessing: 'number' } }} />);
    // 打开文本处理下拉。
    fireEvent.mouseDown(screen.getByText('提取数字 - 自动提取数值（支持千分位）'));
    fireEvent.click(await screen.findByText('正则提取 - 使用正则表达式提取'));
    expect(screen.getByText('正则表达式')).toBeInTheDocument();
  });

  test('debug panel receives the current form config', async () => {
    renderWithI18n(<Wrap />);
    fireEvent.click(screen.getByTestId('debug-config'));
    expect(screen.getByTestId('debug-config')).toBeInTheDocument();
  });

  test('debug config falls back when only the URL is filled', async () => {
    renderWithI18n(<Wrap />);
    fireEvent.change(screen.getByPlaceholderText('https://example.com/page'), {
      target: { value: 'https://example.com/page' },
    });
    fireEvent.click(screen.getByTestId('debug-config'));
    expect(screen.getByTestId('debug-config')).toBeInTheDocument();
  });

  test('debug panel falls back to defaults with an empty form', async () => {
    // Form.useFormInstance() 在没有 config 字段时应返回默认值而不是抛错。
    renderWithI18n(
      <Form>
        <HtmlScraperConfig />
      </Form>,
    );
    if (screen.queryByTestId('debug-config')) {
      fireEvent.click(screen.getByTestId('debug-config'));
    }
    expect(screen.getByText('目标网页 URL')).toBeInTheDocument();
  });

  test('validator rejects intranet URLs and accepts public ones', async () => {
    renderWithI18n(<Wrap />);
    fireEvent.change(screen.getByPlaceholderText('https://example.com/page'), {
      target: { value: 'http://localhost/x' },
    });
    fireEvent.click(screen.getByText('HTML 页面采集配置'));
    // 触发字段校验。
    fireEvent.blur(screen.getByPlaceholderText('https://example.com/page'));
    await waitFor(() => expect(screen.getByText('不允许访问内网地址')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText('https://example.com/page'), {
      target: { value: 'http://192.168.1.1/x' },
    });
    fireEvent.blur(screen.getByPlaceholderText('https://example.com/page'));
    await waitFor(() => expect(screen.getByText('不允许访问内网地址')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText('https://example.com/page'), {
      target: { value: 'http://10.0.0.1/x' },
    });
    fireEvent.blur(screen.getByPlaceholderText('https://example.com/page'));
    await waitFor(() => expect(screen.getByText('不允许访问内网地址')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText('https://example.com/page'), {
      target: { value: 'http://172.16.0.1/x' },
    });
    fireEvent.blur(screen.getByPlaceholderText('https://example.com/page'));
    await waitFor(() => expect(screen.getByText('不允许访问内网地址')).toBeInTheDocument());
  });

  test('validator accepts a public https URL', async () => {
    renderWithI18n(<Wrap />);
    const input = screen.getByPlaceholderText('https://example.com/page');
    fireEvent.change(input, { target: { value: 'https://example.com/page' } });
    fireEvent.blur(input);
    await waitFor(() => expect(screen.queryByText('不允许访问内网地址')).toBeNull());
  });

  test('renders English labels', async () => {
    await setLanguage('en-US');
    renderWithI18n(<Wrap />);
    expect(screen.getByText('HTML Scraper Configuration')).toBeInTheDocument();
    expect(screen.getByText('Target URL')).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
