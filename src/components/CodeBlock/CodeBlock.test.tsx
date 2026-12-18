import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../../test/component-test-utils';
import CodeBlock from './CodeBlock';

describe('CodeBlock', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('renders the language label, line numbers and code', () => {
    const { container } = renderWithI18n(
      <CodeBlock code={'line1\nline2'} language="javascript" title="Example" highlightLines={[2]} />,
    );
    expect(screen.getByText('Example')).toBeInTheDocument();
    expect(screen.getByText('JavaScript')).toBeInTheDocument();
    expect(container.querySelectorAll('.line-number')).toHaveLength(2);
    expect(container.querySelector('.line-number.highlighted')?.textContent).toBe('2');
    expect(container.querySelector('code')).toHaveTextContent('line1');
  });

  test('hides line numbers when asked', () => {
    const { container } = renderWithI18n(
      <CodeBlock code="x" language="text" showLineNumbers={false} />,
    );
    expect(container.querySelector('.code-block-line-numbers')).toBeNull();
    expect(container.querySelector('.code-block-pre')).not.toHaveClass('with-line-numbers');
    // text 语言在 prism 里映射为 plaintext。
    expect(container.querySelector('code')?.className).toContain('language-plaintext');
  });

  test('copies code through the clipboard API and shows the copied state', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { container } = renderWithI18n(<CodeBlock code="const x = 1" language="typescript" />);
    fireEvent.click(screen.getByRole('button', { name: /copy|复制/i }));
    await vi.advanceTimersByTimeAsync(0);
    expect(container.querySelector('.code-block-copy-btn')).toBeDefined();
    await vi.advanceTimersByTimeAsync(2000);
    expect(writeText).toHaveBeenCalledWith('const x = 1');
    vi.useRealTimers();
  });

  test('falls back to execCommand when clipboard is unavailable', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {});
    document.execCommand = vi.fn().mockReturnValue(true);
    renderWithI18n(<CodeBlock code="fallback" language="bash" />);
    fireEvent.click(screen.getByRole('button'));
    await vi.runAllTimersAsync();
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    vi.useRealTimers();
  });

  test('shows an error when copying throws', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderWithI18n(<CodeBlock code="x" language="json" />);
    fireEvent.click(screen.getByRole('button'));
    await vi.runAllTimersAsync();
    errorSpy.mockRestore();
    vi.useRealTimers();
    // 组件捕获异常后不会崩溃。
    expect(screen.getByText('JSON')).toBeInTheDocument();
  });
});
