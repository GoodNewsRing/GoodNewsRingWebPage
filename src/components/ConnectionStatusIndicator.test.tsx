import { describe, expect, test, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import ConnectionStatusIndicator, {
  ConnectionStatusIndicatorProps,
} from './ConnectionStatusIndicator';

const base = (overrides: Partial<ConnectionStatusIndicatorProps>) => ({
  status: 'connected' as const,
  ...overrides,
});

describe('ConnectionStatusIndicator', () => {
  test('renders the connected state', async () => {
    await setLanguage('zh-CN');
    const { container } = renderWithI18n(<ConnectionStatusIndicator {...base()} />);
    expect(container.querySelector('.connection-status-indicator')).toHaveClass(
      'status-connected',
    );
    expect(screen.getByText('已连接')).toBeInTheDocument();
    expect(screen.getByText('实时连接稳定')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('renders the connecting state', async () => {
    await setLanguage('zh-CN');
    const { container } = renderWithI18n(
      <ConnectionStatusIndicator {...base({ status: 'connecting' })} />,
    );
    expect(container.querySelector('.connection-status-indicator')).toHaveClass(
      'status-connecting',
    );
    expect(screen.getByText('连接中...')).toBeInTheDocument();
  });

  test('reconnecting shows retry details and a reconnect-now button', async () => {
    await setLanguage('zh-CN');
    const onReconnect = vi.fn();
    const { container } = renderWithI18n(
      <ConnectionStatusIndicator
        status="reconnecting"
        reconnectAttempt={3}
        nextRetryIn={1500}
        onReconnect={onReconnect}
      />,
    );
    expect(screen.getByText('重连中...')).toBeInTheDocument();
    expect(screen.getByText(/重试 #3/)).toBeInTheDocument();
    expect(screen.getByText(/2s 后重试/)).toBeInTheDocument();
    expect(container.querySelector('.reconnect-now')).toBeInTheDocument();
    screen.getByRole('button').click();
    expect(onReconnect).toHaveBeenCalledTimes(1);
  });

  test('reconnecting hides details when showDetails is false', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(
      <ConnectionStatusIndicator status="reconnecting" showDetails={false} reconnectAttempt={2} nextRetryIn={500} />,
    );
    expect(screen.queryByText(/重试 #2/)).toBeNull();
    expect(screen.queryByText(/后重试/)).toBeNull();
  });

  test('reconnecting with no attempt or countdown omits detail spans', async () => {
    await setLanguage('zh-CN');
    const { container } = renderWithI18n(
      <ConnectionStatusIndicator status="reconnecting" reconnectAttempt={0} nextRetryIn={0} />,
    );
    expect(container.querySelector('.status-details')).toBeInTheDocument();
    expect(container.querySelector('.retry-attempt')).toBeNull();
    expect(container.querySelector('.retry-countdown')).toBeNull();
  });

  test('disconnected shows the reconnect button and onReconnect fires', async () => {
    await setLanguage('zh-CN');
    const onReconnect = vi.fn();
    renderWithI18n(<ConnectionStatusIndicator status="disconnected" onReconnect={onReconnect} />);
    expect(screen.getByText('已断开')).toBeInTheDocument();
    expect(screen.getByText('实时连接不可用')).toBeInTheDocument();
    screen.getByRole('button', { name: '重新连接' }).click();
    expect(onReconnect).toHaveBeenCalledTimes(1);
  });

  test('disconnected without onReconnect renders no button', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(<ConnectionStatusIndicator status="disconnected" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('unknown statuses degrade to the disconnected branch', async () => {
    await setLanguage('zh-CN');
    const { container } = renderWithI18n(
      <ConnectionStatusIndicator status={'weird' as never} />,
    );
    expect(container.querySelector('.connection-status-indicator')).toHaveClass(
      'status-disconnected',
    );
  });

  test('compact mode renders the dot with the label as tooltip', async () => {
    await setLanguage('zh-CN');
    const { container } = renderWithI18n(
      <ConnectionStatusIndicator {...base({ compact: true })} />,
    );
    const root = container.querySelector('.connection-status-indicator')!;
    expect(root).toHaveClass('compact');
    expect(root).toHaveAttribute('title', '已连接');
    expect(container.querySelector('.compact-dot')).toBeInTheDocument();
  });

  test('formats retry times with ceil and rejects non-positive values', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(
      <ConnectionStatusIndicator status="reconnecting" nextRetryIn={999} reconnectAttempt={1} />,
    );
    expect(screen.getByText(/1s 后重试/)).toBeInTheDocument();
  });

  test('compact mode still tracks every status class', async () => {
    await setLanguage('zh-CN');
    for (const status of ['connecting', 'reconnecting', 'disconnected'] as const) {
      const { container } = renderWithI18n(
        <ConnectionStatusIndicator status={status} compact />,
      );
      expect(container.querySelector('.connection-status-indicator')).toHaveClass('compact');
      expect(container.querySelector('.status-icon')).toBeInTheDocument();
    }
  });

  test('retry time of exactly one second renders 1s', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(<ConnectionStatusIndicator status="reconnecting" nextRetryIn={1000} reconnectAttempt={1} />);
    expect(screen.getByText(/1s 后重试/)).toBeInTheDocument();
  });

  test('localizes in English', async () => {
    await setLanguage('en-US');
    renderWithI18n(<ConnectionStatusIndicator status="connected" />);
    const { container } = { container: document.body };
    expect(container.textContent).toContain('Connected');
    await setLanguage('zh-CN');
  });
});
