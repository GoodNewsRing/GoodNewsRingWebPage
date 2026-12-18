import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { message } from 'antd';
import '../../i18n';
import i18n from '../../i18n';

vi.mock('../../services/api', () => ({ default: { post: vi.fn() } }));
// 把 URL 校验替换成可控结果，直接覆盖提交前安全校验的两个分支。
const validate = vi.fn();
vi.mock('../../utils/securityValidation', () => ({
  validateWebhookUrl: (url: string) => validate(url),
}));

import WebHookConfig from './WebHookConfig';

const post = (await import('../../services/api')).default.post as ReturnType<typeof vi.fn>;

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  validate.mockReset();
  post.mockReset();
  vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const urlInput = () => screen.getByPlaceholderText('https://your-server.com/webhook');

describe('WebHookConfig SSRF guard', () => {
  test('an unsafe URL is rejected before the test request is sent', async () => {
    validate.mockReturnValue({ valid: false, error: '不允许访问内网地址或私有 IP', warnings: [] });
    render(<WebHookConfig value={{ url: 'https://192.168.1.1/hook' }} />);

    await act(async () => { fireEvent.click(screen.getByText('测试 WebHook')); });

    expect(validate).toHaveBeenCalledWith('https://192.168.1.1/hook');
    expect(message.error).toHaveBeenCalledWith('不允许访问内网地址或私有 IP');
    expect(post).not.toHaveBeenCalled();
  });

  test('an invalid URL without a specific error falls back to the translated message', async () => {
    validate.mockReturnValue({ valid: false, warnings: [] });
    render(<WebHookConfig value={{ url: 'http://example.com/hook' }} />);

    await act(async () => { fireEvent.click(screen.getByText('测试 WebHook')); });

    expect(message.error).toHaveBeenCalledWith('请输入有效的 URL');
    expect(post).not.toHaveBeenCalled();
  });

  test('a safe URL proceeds to the test request', async () => {
    validate.mockReturnValue({ valid: true, warnings: [] });
    post.mockResolvedValue({ data: {} });
    render(<WebHookConfig value={{ url: 'https://example.com/hook' }} />);

    await act(async () => { fireEvent.click(screen.getByText('测试 WebHook')); });

    expect(post).toHaveBeenCalledWith('/notifications/test-config', expect.objectContaining({ type: 'webhook' }));
  });

  test('editing the URL does not run the validator until a test is sent', () => {
    render(<WebHookConfig value={{}} />);
    fireEvent.change(urlInput(), { target: { value: 'https://example.com/hook' } });
    expect(validate).not.toHaveBeenCalled();
    waitFor(() => expect(urlInput()).toHaveValue('https://example.com/hook'));
  });
});
