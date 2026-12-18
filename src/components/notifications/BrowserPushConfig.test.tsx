import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { message } from 'antd';
import '../../i18n';
import i18n from '../../i18n';
import BrowserPushConfig from './BrowserPushConfig';

type Permission = 'default' | 'granted' | 'denied';

class FakeNotification {
  static permission: Permission = 'default';
  static requestPermission = vi.fn<() => Promise<Permission>>();

  constructor(public title: string, public options?: NotificationOptions) {}
}

const installNotification = (permission: Permission, request?: () => Promise<Permission>) => {
  FakeNotification.permission = permission;
  FakeNotification.requestPermission = vi.fn(request ?? (async () => 'granted'));
  Object.defineProperty(window, 'Notification', {
    configurable: true,
    writable: true,
    value: FakeNotification,
  });
};

const removeNotification = () => {
  delete (window as { Notification?: unknown }).Notification;
};

let success: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;
let warning: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  success = vi.spyOn(message, 'success');
  error = vi.spyOn(message, 'error');
  warning = vi.spyOn(message, 'warning');
});

afterEach(() => {
  vi.restoreAllMocks();
  removeNotification();
});

describe('BrowserPushConfig without Notification support', () => {
  test('shows the unsupported status and hides the form', () => {
    removeNotification();
    render(<BrowserPushConfig />);

    expect(screen.getByText('浏览器不支持')).toBeInTheDocument();
    expect(screen.queryByText('授予权限')).not.toBeInTheDocument();
    expect(screen.queryByText('发送测试通知')).not.toBeInTheDocument();
  });

  test('edits are unavailable so an unsupported browser cannot send notifications', () => {
    removeNotification();
    render(<BrowserPushConfig />);
    expect(screen.queryByDisplayValue('{{metric_name}} 发生变化')).not.toBeInTheDocument();
  });
});

describe('BrowserPushConfig permission states', () => {
  test('default permission offers a grant button and grants on click', async () => {
    installNotification('default', async () => 'granted');
    const onChange = vi.fn();
    render(<BrowserPushConfig value={{}} onChange={onChange} />);

    expect(screen.getByText('需要授权')).toBeInTheDocument();
    fireEvent.click(screen.getByText('授予权限'));

    await waitFor(() => expect(success).toHaveBeenCalledWith('通知权限已授予'));
    expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ enabled: true });
    await waitFor(() => expect(screen.getByText('您可以接收浏览器推送通知')).toBeInTheDocument());
  });

  test('a denied request warns and does not enable the channel', async () => {
    installNotification('default', async () => 'denied');
    const onChange = vi.fn();
    render(<BrowserPushConfig value={{}} onChange={onChange} />);

    fireEvent.click(screen.getByText('授予权限'));

    await waitFor(() => expect(warning).toHaveBeenCalledWith('通知权限被拒绝，请在浏览器设置中手动开启'));
    expect(onChange).not.toHaveBeenCalled();
  });

  test('a rejected request reports the failure and leaves the state untouched', async () => {
    installNotification('default', async () => {
      throw new Error('nope');
    });
    render(<BrowserPushConfig />);

    fireEvent.click(screen.getByText('授予权限'));

    await waitFor(() => expect(error).toHaveBeenCalledWith('请求权限失败'));
    expect(screen.getByText('需要授权')).toBeInTheDocument();
  });

  test('an initially granted permission shows the success status and enables inputs', () => {
    installNotification('granted');
    render(<BrowserPushConfig value={{}} />);

    expect(screen.getByText('您可以接收浏览器推送通知')).toBeInTheDocument();
    expect((screen.getByDisplayValue('{{metric_name}} 发生变化') as HTMLInputElement).disabled).toBe(false);
  });

  test('an initially denied permission shows the error status and disables inputs', () => {
    installNotification('denied');
    render(<BrowserPushConfig value={{}} />);

    expect(screen.getByText('通知权限被拒绝')).toBeInTheDocument();
    expect((screen.getByDisplayValue('{{metric_name}} 发生变化') as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText('发送测试通知').closest('button')).toBeDisabled();
  });
});

describe('BrowserPushConfig editing and test notification', () => {
  test('title and body edits merge into the current value', () => {
    installNotification('default');
    const onChange = vi.fn();
    render(<BrowserPushConfig value={{ retries: 2 }} onChange={onChange} />);

    fireEvent.change(screen.getByDisplayValue('{{metric_name}} 发生变化'), { target: { value: '新标题' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 2, titleTemplate: '新标题' });

    const body = screen.getByDisplayValue('{{product_name}}: {{old_value}} → {{new_value}} ({{change}})');
    fireEvent.change(body, { target: { value: '新内容' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 2, bodyTemplate: '新内容' });
  });

  test('the default variables omit the percent and timestamp tokens', () => {
    installNotification('default');
    render(<BrowserPushConfig />);
    expect(screen.getByText('{{metric_name}} - 指标名称')).toBeInTheDocument();
    expect(screen.getByText('{{product_name}} - 产品名称')).toBeInTheDocument();
    expect(screen.queryByText('{{change_percent}} - 变化百分比')).not.toBeInTheDocument();
    expect(screen.queryByText('{{timestamp}} - 时间戳')).not.toBeInTheDocument();
  });

  test('send test stays disabled until permission is granted', () => {
    installNotification('default');
    render(<BrowserPushConfig />);
    expect(screen.getByText('发送测试通知').closest('button')).toBeDisabled();
  });

});

describe('BrowserPushConfig notification payload', () => {
  test('uses the substituted template as the notification title and body', async () => {
    const constructed: Array<{ title: string; options?: NotificationOptions }> = [];
    class RecordingNotification {
      static permission: Permission = 'granted';
      static requestPermission = vi.fn(async () => 'granted' as Permission);
      constructor(title: string, options?: NotificationOptions) {
        constructed.push({ title, options });
      }
    }
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      writable: true,
      value: RecordingNotification,
    });

    render(
      <BrowserPushConfig
        value={{
          titleTemplate: '{{metric_name}} / {{product_name}}',
          bodyTemplate: '{{metric_name}} {{product_name}} {{old_value}}->{{new_value}} {{change}}',
        }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByText('发送测试通知'));
    });

    expect(constructed).toHaveLength(1);
    expect(constructed[0].title).toBe('测试指标 / 测试产品');
    expect(constructed[0].options).toMatchObject({
      body: '测试指标 测试产品 100->150 +50',
      icon: '/favicon.ico',
      tag: 'test-notification',
    });
  });

  test('falls back to the default templates when none are stored', async () => {
    const constructed: Array<{ title: string; options?: NotificationOptions }> = [];
    class RecordingNotification {
      static permission: Permission = 'granted';
      static requestPermission = vi.fn(async () => 'granted' as Permission);
      constructor(title: string, options?: NotificationOptions) {
        constructed.push({ title, options });
      }
    }
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      writable: true,
      value: RecordingNotification,
    });

    render(<BrowserPushConfig value={{}} />);
    fireEvent.click(screen.getByText('发送测试通知'));

    expect(constructed[0].title).toBe('测试指标 发生变化');
    expect(constructed[0].options?.body).toBe('测试产品: 100 → 150 (+50)');
  });
});

describe('BrowserPushConfig permission request edge cases', () => {
  test('an unsupported browser reports the error when a permission request is attempted', async () => {
    // 先在有 Notification 时挂载并拿到授权按钮，再移除全局对象后点击。
    installNotification('default');
    render(<BrowserPushConfig />);
    removeNotification();

    fireEvent.click(screen.getByText('授予权限'));
    await waitFor(() => expect(error).toHaveBeenCalledWith('您的浏览器不支持通知功能'));
  });

  test('a request that resolves without granted or denied leaves the inputs disabled', async () => {
    installNotification('default', async () => 'default' as Permission);
    render(<BrowserPushConfig />);

    fireEvent.click(screen.getByText('授予权限'));
    await waitFor(() => expect(FakeNotification.requestPermission).toHaveBeenCalled());
    expect(screen.getByText('发送测试通知').closest('button')).toBeDisabled();
    expect(success).not.toHaveBeenCalled();
  });

  test('the denied state after a request disables the inputs', async () => {
    installNotification('default', async () => 'denied');
    render(<BrowserPushConfig />);

    fireEvent.click(screen.getByText('授予权限'));
    await waitFor(() => expect(warning).toHaveBeenCalledWith('通知权限被拒绝，请在浏览器设置中手动开启'));
    expect((screen.getByDisplayValue('{{metric_name}} 发生变化') as HTMLInputElement).disabled).toBe(true);
  });
});
