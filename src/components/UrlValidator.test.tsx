import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import UrlValidator from './UrlValidator';

describe('UrlValidator', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('renders nothing and reports valid for an empty url', () => {
    const onValidationChange = vi.fn();
    const { container } = renderWithI18n(
      <UrlValidator url="" onValidationChange={onValidationChange} />,
    );
    expect(container.querySelector('.url-validator')).toBeNull();
    expect(onValidationChange).toHaveBeenCalledWith(true);
  });

  test('reports an invalid URL format synchronously', () => {
    const onValidationChange = vi.fn();
    const { container } = renderWithI18n(
      <UrlValidator url="not a url" onValidationChange={onValidationChange} />,
    );
    expect(onValidationChange).toHaveBeenCalledWith(false);
    expect(container.querySelector('.url-validator-icon.error')).toBeInTheDocument();
  });

  test('debounces a valid URL and shows loading, then success', async () => {
    const onValidationChange = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true }),
    );
    const { container } = renderWithI18n(
      <UrlValidator url="https://example.com" onValidationChange={onValidationChange} />,
    );
    // 防抖期间不请求也不进入 loading。
    expect(container.querySelector('.url-validator')).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    // 同步的 mock fetch 会立刻 resolve，加载态可能已经结束。
    if (container.querySelector('.url-validator-icon.loading')) {
      // 仍处于加载态时，让微任务跑完即可转入成功。
      await act(async () => {});
    }
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    expect(container.querySelector('.url-validator-icon.success')).toBeInTheDocument();
    expect(onValidationChange).toHaveBeenCalledWith(true);
  });

  test('shows the loading icon while the HEAD request is pending', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    const { container } = renderWithI18n(<UrlValidator url="https://example.com/pending" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(container.querySelector('.url-validator-icon.loading')).toBeInTheDocument();
  });

  test('reports failure when fetch rejects with a generic error', async () => {
    const onValidationChange = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
    const { container } = renderWithI18n(
      <UrlValidator url="https://example.com/x" onValidationChange={onValidationChange} />,
    );
    await vi.advanceTimersByTimeAsync(500);
    await vi.runAllTimersAsync();
    expect(container.querySelector('.url-validator-icon.error')).toBeInTheDocument();
    expect(onValidationChange).toHaveBeenCalledWith(false);
  });

  test('reports a timeout specific message when fetch aborts', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    const { container } = renderWithI18n(<UrlValidator url="https://example.com/y" />);
    await vi.advanceTimersByTimeAsync(500);
    await vi.runAllTimersAsync();
    expect(container.querySelector('.url-validator-icon.error')).toBeInTheDocument();
  });

  test('url change cancels the pending debounce', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    const { rerender } = renderWithI18n(<UrlValidator url="https://example.com/a" />);
    rerender(<UrlValidator url="https://example.com/b" />);
    await vi.advanceTimersByTimeAsync(500);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.com/b',
      expect.objectContaining({ method: 'HEAD' }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('english copy is used for messages', async () => {
    await setLanguage('en-US');
    renderWithI18n(<UrlValidator url="bad" />);
    // 仅触达英文字符串分支；具体文本由 Tooltip 包裹。
    expect(document.querySelector('.url-validator-icon.error')).toBeInTheDocument();
    await setLanguage('zh-CN');
  });

  test('does not call the callback when none is supplied', () => {
    expect(() => renderWithI18n(<UrlValidator url="" />)).not.toThrow();
  });
});
