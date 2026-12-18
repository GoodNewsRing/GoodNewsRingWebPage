import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import CurlImporter from './CurlImporter';

// antd 会在两个汉字的按钮文案间插入空格，这里按去空格后的文本找按钮。
const findButton = (label: string) =>
  screen
    .getAllByRole('button')
    .find((button) => (button.textContent ?? '').replace(/\s/g, '') === label)!;

// antd 的 message 是静态方法，直接 spy 实例上的静态方法。
const message = (await import('antd')).message;

describe('CurlImporter', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('opens the modal', () => {
    renderWithI18n(<CurlImporter onImport={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    expect(screen.getByText('导入curl命令')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/粘贴您的curl命令/)).toBeInTheDocument();
  });

  test('warns on empty input', async () => {
    const warn = vi.spyOn(message, 'warning').mockImplementation(() => undefined as never);
    renderWithI18n(<CurlImporter onImport={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.click(findButton('导入'));
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('parses a curl command and calls onImport', async () => {
    const onImport = vi.fn();
    const success = vi.spyOn(message, 'success').mockImplementation(() => undefined as never);
    renderWithI18n(<CurlImporter onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: {
        value:
          "curl -X POST 'https://api.example.com/data' -H 'Content-Type: application/json' -d '{\"k\":\"v\"}'",
      },
    });
    fireEvent.click(findButton('导入'));
    expect(onImport).toHaveBeenCalledWith({
      url: 'https://api.example.com/data',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"k":"v"}',
    });
    expect(success).toHaveBeenCalled();
    success.mockRestore();
  });

  test('defaults method to GET when -X is absent', async () => {
    const onImport = vi.fn();
    const warn = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    renderWithI18n(<CurlImporter onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: { value: "curl 'https://api.example.com/thing'" },
    });
    fireEvent.click(findButton('导入'));
    expect(onImport).toHaveBeenCalledWith({
      url: 'https://api.example.com/thing',
      method: 'GET',
      headers: {},
      body: undefined,
    });
    warn.mockRestore();
  });

  test('headers without a colon are ignored', () => {
    const onImport = vi.fn();
    renderWithI18n(<CurlImporter onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: { value: "curl 'https://api.example.com/x' -H 'NoColonHeader'" },
    });
    findButton('导入').click();
    expect(onImport).toHaveBeenCalledWith(
      expect.objectContaining({ headers: {} }),
    );
  });

  test('shows an error for unparseable input', async () => {
    const onImport = vi.fn();
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    renderWithI18n(<CurlImporter onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: { value: 'not a curl command' },
    });
    fireEvent.click(findButton('导入'));
    expect(error).toHaveBeenCalled();
    expect(onImport).not.toHaveBeenCalled();
    error.mockRestore();
  });

  test('reports an error when the import callback throws', () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    const onImport = vi.fn(() => {
      throw new Error('boom');
    });
    renderWithI18n(<CurlImporter onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: { value: "curl 'https://api.example.com/x'" },
    });
    findButton('导入').click();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  test('skips bare option tokens before the URL', () => {
    // -s（静默）没有独立取值，URL 是它后面的第一个位置参数。
    const onImport = vi.fn();
    renderWithI18n(<CurlImporter onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: { value: "curl -s 'https://api.example.com/x'" },
    });
    findButton('导入').click();
    expect(onImport).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'https://api.example.com/x' }),
    );
  });

  test('a curl command with only options and no URL fails to parse', () => {
    const error = vi.spyOn(message, 'error').mockImplementation(() => undefined as never);
    renderWithI18n(<CurlImporter onImport={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: { value: 'curl -X POST -H "X: 1"' },
    });
    findButton('导入').click();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  test('multiline commands with trailing backslashes are joined', () => {
    const onImport = vi.fn();
    const success = vi.spyOn(message, 'success').mockImplementation(() => undefined as never);
    renderWithI18n(<CurlImporter onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: {
        value:
          "curl -X PUT 'https://api.example.com/x' \\\n  -H 'X-Test: 1' \\\n  -d 'plain'",
      },
    });
    findButton('导入').click();
    expect(onImport).toHaveBeenCalledWith({
      url: 'https://api.example.com/x',
      method: 'PUT',
      headers: { 'X-Test': '1' },
      body: 'plain',
    });
    success.mockRestore();
  });
});
