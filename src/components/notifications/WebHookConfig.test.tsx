import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { message } from 'antd';
import '../../i18n';
import i18n from '../../i18n';

const post = vi.fn();
vi.mock('../../services/api', () => ({
  default: { post: (...args: unknown[]) => post(...args) },
}));

import WebHookConfig from './WebHookConfig';

let success: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  post.mockReset();
  success = vi.spyOn(message, 'success');
  error = vi.spyOn(message, 'error');
});

afterEach(() => {
  vi.restoreAllMocks();
});

const urlField = () => screen.getByPlaceholderText('https://your-server.com/webhook');

describe('WebHookConfig', () => {
  test('renders the security tip, method select and variable tags', () => {
    render(<WebHookConfig />);
    expect(screen.getByText('WebHook 配置')).toBeInTheDocument();
    expect(screen.getByText('安全提示')).toBeInTheDocument();
    expect(screen.getByText(/必须使用 HTTPS/)).toBeInTheDocument();
    expect(screen.getByText('自定义请求头 (可选)')).toBeInTheDocument();
    expect(screen.getByText('{{metric_name}} - 指标名称')).toBeInTheDocument();
  });

  test('url, method and body edits merge into the current value', () => {
    const onChange = vi.fn();
    render(<WebHookConfig value={{ retries: 1 }} onChange={onChange} />);

    fireEvent.change(urlField(), { target: { value: 'https://example.com/hook' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, url: 'https://example.com/hook' });

    fireEvent.change(document.querySelector('.webhook-body-template')!, { target: { value: '{"x":1}' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, bodyTemplate: '{"x":1}' });
  });

  test('selecting a different HTTP method stores it', async () => {
    const onChange = vi.fn();
    render(<WebHookConfig value={{}} onChange={onChange} />);
    // antd Select 以隐藏的 role=combobox 承载交互。
    const combobox = document.querySelector('.ant-select-selector')!;
    fireEvent.mouseDown(combobox);
    // rc-select 在虚拟列表模式下额外生成一份 a11y 影子节点，真正可点击的是 .ant-select-item-option。
    await waitFor(() => {
      const option = Array.from(document.querySelectorAll('.ant-select-item-option'))
        .find((item) => item.textContent === 'GET');
      expect(option).toBeDefined();
      fireEvent.click(option!);
    });
    expect(onChange).toHaveBeenLastCalledWith({ method: 'GET' });
  });

  test('headers start from the stored object and edits republish them', () => {
    const onChange = vi.fn();
    render(<WebHookConfig value={{ headers: { 'X-Token': 'abc' } }} onChange={onChange} />);

    // 展开折叠面板。
    fireEvent.click(screen.getByText('自定义请求头 (可选)'));
    expect(screen.getByDisplayValue('X-Token')).toBeInTheDocument();
    expect(screen.getByDisplayValue('abc')).toBeInTheDocument();

    const inputs = document.querySelectorAll('.ant-collapse-content input');
    fireEvent.change(inputs[1], { target: { value: 'xyz' } });
    expect(onChange).toHaveBeenLastCalledWith({ headers: { 'X-Token': 'xyz' } });
  });

  test('add and remove header rows update the published headers', () => {
    const onChange = vi.fn();
    render(<WebHookConfig value={{}} onChange={onChange} />);
    fireEvent.click(screen.getByText('自定义请求头 (可选)'));

    fireEvent.click(screen.getByText('添加请求头'));
    expect(document.querySelectorAll('.ant-collapse-content input')).toHaveLength(2);
    // 空 key 不会写入 headers 对象。
    expect(onChange).toHaveBeenLastCalledWith({ headers: {} });

    const nameInput = document.querySelectorAll('.ant-collapse-content input')[0] as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'X-A' } });
    expect(onChange).toHaveBeenLastCalledWith({ headers: { 'X-A': '' } });

    fireEvent.click(document.querySelector('.ant-collapse-content .ant-btn-dangerous')!);
    expect(document.querySelectorAll('.ant-collapse-content input')).toHaveLength(0);
    expect(onChange).toHaveBeenLastCalledWith({ headers: {} });
  });

  test('clicking a variable tag inserts it at the textarea cursor', () => {
    const onChange = vi.fn();
    const { rerender } = render(<WebHookConfig value={{ bodyTemplate: 'ab' }} onChange={onChange} />);

    const textarea = document.querySelector('.webhook-body-template') as HTMLTextAreaElement;
    textarea.setSelectionRange(1, 1);

    fireEvent.click(screen.getByText('{{metric_name}} - 指标名称'));
    expect(onChange).toHaveBeenLastCalledWith({ bodyTemplate: 'a{{metric_name}}b' });

    rerender(<WebHookConfig value={{ bodyTemplate: 'ab' }} onChange={onChange} />);
    const textarea2 = document.querySelector('.webhook-body-template') as HTMLTextAreaElement;
    textarea2.setSelectionRange(2, 2);
    fireEvent.click(screen.getByText('{{timestamp}} - 时间戳'));
    expect(onChange).toHaveBeenLastCalledWith({ bodyTemplate: 'ab{{timestamp}}' });
  });

  test('a test without a URL errors and never posts', () => {
    render(<WebHookConfig />);
    fireEvent.click(screen.getByText('测试 WebHook'));
    expect(error).toHaveBeenCalledWith('请先输入 WebHook URL');
    expect(post).not.toHaveBeenCalled();
  });

  test('a successful test posts url, method, headers and body', async () => {
    post.mockResolvedValue({ data: {} });
    render(
      <WebHookConfig
        value={{
          url: 'https://example.com/hook',
          method: 'GET',
          headers: { 'X-A': '1' },
          bodyTemplate: '{"a":1}',
        }}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByText('测试 WebHook'));
    });
    expect(post).toHaveBeenCalledWith('/notifications/test-config', {
      type: 'webhook',
      config: {
        url: 'https://example.com/hook',
        method: 'GET',
        headers: { 'X-A': '1' },
        body_template: '{"a":1}',
      },
    });
    expect(success).toHaveBeenCalledWith('WebHook 测试成功！');
  });

  test('a test defaults the method to POST and the body to the template', async () => {
    post.mockResolvedValue({ data: {} });
    render(<WebHookConfig value={{ url: 'https://example.com/hook' }} />);
    await act(async () => {
      fireEvent.click(screen.getByText('测试 WebHook'));
    });
    expect(post).toHaveBeenCalledWith('/notifications/test-config', {
      type: 'webhook',
      config: {
        url: 'https://example.com/hook',
        method: 'POST',
        headers: {},
        body_template: await i18n.t('webhookConfig.defaultBody'),
      },
    });
  });

  test('a failure shows the server error or the fallback', async () => {
    post.mockRejectedValueOnce({ response: { data: { error: 'rejected' } } });
    render(<WebHookConfig value={{ url: 'https://example.com/hook' }} />);
    await act(async () => {
      fireEvent.click(screen.getByText('测试 WebHook'));
    });
    expect(error).toHaveBeenCalledWith('rejected');

    post.mockRejectedValueOnce(new Error('net'));
    await act(async () => {
      fireEvent.click(screen.getByText('测试 WebHook'));
    });
    expect(error).toHaveBeenLastCalledWith('测试失败');
  });

  test('english labels follow the language', async () => {
    await i18n.changeLanguage('en-US');
    render(<WebHookConfig />);
    expect(screen.getByText('WebHook Configuration')).toBeInTheDocument();
    expect(screen.getByText('Security Tip')).toBeInTheDocument();
    await i18n.changeLanguage('zh-CN');
  });
});
