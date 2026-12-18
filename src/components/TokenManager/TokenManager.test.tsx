import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../../test/component-test-utils';
import TokenManager from './TokenManager';

const message = (await import('antd')).message;
const Modal = (await import('antd')).Modal;

describe('TokenManager', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('masks a long token and reveals it on toggle', async () => {
    renderWithI18n(<TokenManager token="abcdefghijklmnop" onRegenerate={vi.fn()} />);
    const input = screen.getByPlaceholderText('API Token') as HTMLInputElement;
    expect(input.value).toBe('abcd••••••••••••••••mnop');
    // 切换显示按钮。
    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[0]);
    expect((screen.getByPlaceholderText('API Token') as HTMLInputElement).value).toBe('abcdefghijklmnop');
    fireEvent.click(screen.getAllByRole('button')[0]);
    expect((screen.getByPlaceholderText('API Token') as HTMLInputElement).value).toContain('••');
  });

  test('masks a short token entirely and handles an empty token', () => {
    const { unmount } = renderWithI18n(<TokenManager token="short" onRegenerate={vi.fn()} />);
    expect((screen.getByPlaceholderText('API Token') as HTMLInputElement).value).toBe('••••••••');
    unmount();
    renderWithI18n(<TokenManager token="" onRegenerate={vi.fn()} />);
    expect((screen.getByPlaceholderText('API Token') as HTMLInputElement).value).toBe('');
  });

  test('copies via the clipboard API', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const success = vi.spyOn(message, 'success').mockImplementation(() => undefined as never);
    renderWithI18n(<TokenManager token="t1" onRegenerate={vi.fn()} />);
    fireEvent.click(screen.getAllByRole('button')[1]);
    await vi.runAllTimersAsync();
    expect(writeText).toHaveBeenCalledWith('t1');
    expect(success).toHaveBeenCalled();
    success.mockRestore();
    vi.useRealTimers();
  });

  test('falls back to execCommand when clipboard is missing', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {});
    document.execCommand = vi.fn().mockReturnValue(true);
    renderWithI18n(<TokenManager token="t2" onRegenerate={vi.fn()} />);
    fireEvent.click(screen.getAllByRole('button')[1]);
    await vi.runAllTimersAsync();
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    vi.useRealTimers();
  });

  test('shows an error when copying fails', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    renderWithI18n(<TokenManager token="t3" onRegenerate={vi.fn()} />);
    fireEvent.click(screen.getAllByRole('button')[1]);
    await vi.runAllTimersAsync();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
    vi.useRealTimers();
  });

  test('regenerate opens a confirm modal that calls onRegenerate', async () => {
    const onRegenerate = vi.fn().mockResolvedValue(undefined);
    const success = vi.spyOn(message, 'success').mockImplementation(() => undefined as never);
    const confirm = vi.spyOn(Modal, 'confirm').mockImplementation(() => ({ destroy: vi.fn(), update: vi.fn() }));
    renderWithI18n(<TokenManager token="tok" onRegenerate={onRegenerate} />);
    // 重新生成按钮是最后一个。
    const regenerateButton = screen.getByRole('button', { name: /重新生成Token/ });
    fireEvent.click(regenerateButton);
    expect(confirm).toHaveBeenCalled();
    // 手动触发 onOk 回调并等待完成。
    const cfg = confirm.mock.calls.at(-1)?.[0] as unknown as {
      onOk: () => Promise<void>;
    };
    await cfg.onOk();
    expect(onRegenerate).toHaveBeenCalled();
    expect(success).toHaveBeenCalled();
    success.mockRestore();
    confirm.mockRestore();
  });

  test('shows an error when regeneration fails', async () => {
    const onRegenerate = vi.fn().mockRejectedValue(new Error('boom'));
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    const confirm = vi.spyOn(Modal, 'confirm').mockImplementation(() => ({ destroy: vi.fn(), update: vi.fn() }));
    renderWithI18n(<TokenManager token="tok" onRegenerate={onRegenerate} />);
    fireEvent.click(screen.getByRole('button', { name: /重新生成Token/ }));
    const cfg = confirm.mock.calls.at(-1)?.[0] as unknown as {
      onOk: () => Promise<void>;
    };
    await cfg.onOk();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
    confirm.mockRestore();
  });

  test('respects the loading prop on the regenerate button', () => {
    renderWithI18n(<TokenManager token="tok" onRegenerate={vi.fn()} loading />);
    const btn = screen.getByRole('button', { name: /重新生成Token/ });
    expect(btn.className).toContain('ant-btn-loading');
  });

  test('renders English copy', async () => {
    await setLanguage('en-US');
    renderWithI18n(<TokenManager token="tok" onRegenerate={vi.fn()} />);
    expect(screen.getAllByText(/Your API Token/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Regenerate Token/i)).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
