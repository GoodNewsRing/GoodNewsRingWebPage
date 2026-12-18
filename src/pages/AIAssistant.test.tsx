import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import AIAssistant from './AIAssistant';
import api from '../services/api';
import { changeLanguage, renderPage } from '../test/pageTestUtils';

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();

describe('AIAssistant', () => {
  beforeEach(async () => {
    await changeLanguage('zh-CN');
    vi.restoreAllMocks();
    get.mockReset();
    post.mockReset();
    put.mockReset();
    vi.spyOn(api, 'get').mockImplementation(get);
    vi.spyOn(api, 'post').mockImplementation(post);
    vi.spyOn(api, 'put').mockImplementation(put);
  });

  test('shows disabled guidance when AI is off', async () => {
    get.mockResolvedValue({ data: { enabled: false } });
    renderPage(<AIAssistant />, { entry: '/ai', path: '/ai' });

    await waitFor(() => {
      expect(screen.getByText('AI 助手未启用')).toBeTruthy();
    });
    expect(screen.queryByPlaceholderText(/描述你想接入/)).toBeNull();
  });

  test('plan renders actions and does not execute until authorized', async () => {
    get.mockResolvedValue({ data: { enabled: true, model: 'test-model', tools: [] } });
    post.mockImplementation((url: string) => {
      if (url === '/ai/plan') {
        return Promise.resolve({
          data: {
            reply: '我建议创建星标提醒',
            actions: [{ tool: 'create_alert', args: { metric_id: 1 }, summary: '创建锣声提醒' }],
            warnings: [],
          },
        });
      }
      return Promise.resolve({ data: { applied: [{ tool: 'create_alert', summary: '创建锣声提醒', detail: '已创建提醒 1' }], failed: [] } });
    });

    renderPage(<AIAssistant />, { entry: '/ai', path: '/ai' });
    await waitFor(() => expect(screen.getByPlaceholderText(/描述你想接入/)).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText(/描述你想接入/), {
      target: { value: '帮我加一个星标提醒' },
    });
    fireEvent.click(screen.getByRole('button', { name: /发送|send/i }));

    await waitFor(() => {
      expect(screen.getByText('我建议创建星标提醒')).toBeTruthy();
    });
    expect(screen.getByText('待执行动作（授权后才会生效）')).toBeTruthy();
    expect(screen.getByText('创建锣声提醒')).toBeTruthy();

    // 尚未授权：执行接口不应被调用。
    expect(post.mock.calls.filter((c) => c[0] === '/ai/execute')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: /授权并执行/ }));

    await waitFor(() => {
      expect(post).toHaveBeenCalledWith('/ai/execute', {
        actions: [{ tool: 'create_alert', args: { metric_id: 1 }, summary: '创建锣声提醒' }],
      });
    });
    await waitFor(() => {
      expect(screen.getByText('执行结果')).toBeTruthy();
    });
  });

  test('dismiss removes the action card without executing', async () => {
    get.mockResolvedValue({ data: { enabled: true, model: 'm', tools: [] } });
    post.mockResolvedValue({
      data: {
        reply: '可以这样做',
        actions: [{ tool: 'update_product', args: { product_id: 1 }, summary: '改产品名' }],
        warnings: [],
      },
    });

    renderPage(<AIAssistant />, { entry: '/ai', path: '/ai' });
    await waitFor(() => expect(screen.getByPlaceholderText(/描述你想接入/)).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText(/描述你想接入/), { target: { value: '改名' } });
    fireEvent.click(screen.getByRole('button', { name: /发送|send/i }));

    await waitFor(() => expect(screen.getByText('可以这样做')).toBeTruthy());
    await waitFor(() => expect(screen.getByRole('button', { name: /忽略/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /忽略/ }));

    await waitFor(() => expect(screen.queryByText('改产品名')).toBeNull());
    expect(post).not.toHaveBeenCalledWith('/ai/execute', expect.anything());
  });
});
