import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import AISettingPage from './AISetting';
import api from '../../services/api';
import { changeLanguage, renderPage } from '../../test/pageTestUtils';

const get = vi.fn();
const put = vi.fn();
const post = vi.fn();

const baseSetting = {
  enabled: false,
  base_url: '',
  model: '',
  temperature: 0.3,
  max_tokens: 800,
  system_extra_prompt: '',
  api_key_configured: false,
};

describe('AISetting', () => {
  beforeEach(async () => {
    await changeLanguage('zh-CN');
    vi.restoreAllMocks();
    get.mockReset();
    post.mockReset();
    put.mockReset();
    vi.spyOn(api, 'get').mockImplementation(get);
    vi.spyOn(api, 'post').mockImplementation(post);
    vi.spyOn(api, 'put').mockImplementation(put);
    get.mockResolvedValue({ data: { setting: baseSetting } });
  });

  test('loads current setting and never displays the raw key', async () => {
    get.mockResolvedValue({
      data: {
        setting: { ...baseSetting, enabled: true, base_url: 'https://api.example.com/v1', model: 'm', api_key_configured: true },
      },
    });
    renderPage(<AISettingPage />, { entry: '/admin/ai', path: '/admin/ai' });

    await waitFor(() => expect(screen.getByDisplayValue('https://api.example.com/v1')).toBeTruthy());
    expect(screen.getByDisplayValue('m')).toBeTruthy();
    expect(screen.getByText('已配置')).toBeTruthy();
    expect(get).toHaveBeenCalledWith('/admin/ai/setting');
    // 页面上不应出现密钥输入框里已有的密钥内容（只有占位/空值）
    expect(screen.queryByDisplayValue(/sk-/)).toBeNull();
  });

  test('saves configuration and interacts with the API', async () => {
    put.mockResolvedValue({ data: { success: true } });
    get.mockResolvedValue({ data: { setting: { ...baseSetting } } });

    renderPage(<AISettingPage />, { entry: '/admin/ai', path: '/admin/ai' });
    await waitFor(() => expect(screen.getByDisplayValue('0.3')).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText('https://api.openai.com/v1'), {
      target: { value: 'https://api.deepseek.com/v1' },
    });
    fireEvent.change(screen.getByPlaceholderText('gpt-4o-mini'), { target: { value: 'deepseek-chat' } });
    fireEvent.change(screen.getByPlaceholderText('sk-...'), { target: { value: 'sk-test' } });

    fireEvent.click(screen.getByRole('button', { name: /保存/ }));

    await waitFor(() => {
      expect(put).toHaveBeenCalledWith('/admin/ai/setting', expect.objectContaining({
        base_url: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        api_key: 'sk-test',
      }));
    });
  });

  test('test connection surfaces success and failure', async () => {
    post.mockResolvedValueOnce({ data: { ok: true, message: '连接成功', model_reply: 'ok' } });
    renderPage(<AISettingPage />, { entry: '/admin/ai', path: '/admin/ai' });
    await waitFor(() => expect(screen.getByRole('button', { name: /测试连接/ })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /测试连接/ }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/admin/ai/setting/test'));
    await waitFor(() => expect(screen.getByText('连接成功')).toBeTruthy());

    post.mockResolvedValueOnce({ data: { ok: false, message: '401 unauthorized' } });
    fireEvent.click(screen.getByRole('button', { name: /测试连接/ }));
    await waitFor(() => expect(screen.getByText('401 unauthorized')).toBeTruthy());
  });
});
