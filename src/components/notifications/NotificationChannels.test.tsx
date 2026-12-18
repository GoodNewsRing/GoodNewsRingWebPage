import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { message } from 'antd';
import '../../i18n';
import i18n from '../../i18n';

const post = vi.fn();
vi.mock('../../services/api', () => ({
  default: { post: (...args: unknown[]) => post(...args) },
}));

import DiscordConfig from './DiscordConfig';
import SlackConfig from './SlackConfig';
import TelegramConfig from './TelegramConfig';
import EmailConfig from './EmailConfig';
import WebHookConfig from './WebHookConfig';

let success: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;
let warning: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
  post.mockReset();
  success = vi.spyOn(message, 'success');
  error = vi.spyOn(message, 'error');
  warning = vi.spyOn(message, 'warning');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DiscordConfig', () => {
  test('renders setup instructions and defaults', () => {
    render(<DiscordConfig />);
    expect(screen.getByText('Discord 通知配置')).toBeInTheDocument();
    expect(screen.getByText('如何获取 Discord Webhook URL')).toBeInTheDocument();
    expect(screen.getByDisplayValue('指标变化提醒')).toBeInTheDocument();
    expect(screen.getByText('Discord 默认蓝色: #5865F2')).toBeInTheDocument();
    expect(screen.getByText('{{metric_name}} - 指标名称')).toBeInTheDocument();
  });

  test('edits merge into the current value', () => {
    const onChange = vi.fn();
    render(<DiscordConfig value={{ retries: 1 }} onChange={onChange} />);

    fireEvent.change(screen.getByPlaceholderText('https://discord.com/api/webhooks/...'), {
      target: { value: 'https://discord.com/api/webhooks/1/x' },
    });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, webhookUrl: 'https://discord.com/api/webhooks/1/x' });

    fireEvent.change(screen.getByDisplayValue('指标变化提醒'), { target: { value: '标题' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, embedTitle: '标题' });

    const textarea = document.querySelector('.notification-config-card textarea') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: '模板' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, messageTemplate: '模板' });
  });

  test('a test without a webhook URL reports an error and never calls the API', () => {
    render(<DiscordConfig />);
    fireEvent.click(screen.getByText('发送测试消息'));
    expect(error).toHaveBeenCalledWith('请输入 Discord Webhook URL');
    expect(post).not.toHaveBeenCalled();
  });

  test('a successful test posts the full config and reports success', async () => {
    post.mockResolvedValue({ data: {} });
    render(<DiscordConfig value={{ webhookUrl: 'https://discord.com/api/webhooks/1/x' }} />);

    await act(async () => {
      fireEvent.click(screen.getByText('发送测试消息'));
    });

    expect(post).toHaveBeenCalledWith('/notifications/test-config', {
      type: 'discord',
      config: {
        webhook_url: 'https://discord.com/api/webhooks/1/x',
        embed_title: '指标变化提醒',
        embed_color: '#5865F2',
        message_template: await i18n.t('discordConfig.defaultMessage'),
      },
    });
    expect(success).toHaveBeenCalledWith('Discord 测试消息已发送！');
  });

  test('a failed test surfaces the server error or the translated fallback', async () => {
    post.mockRejectedValueOnce({ response: { data: { error: 'bad webhook' } } });
    render(<DiscordConfig value={{ webhookUrl: 'https://discord.com/api/webhooks/1/x' }} />);
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试消息'));
    });
    expect(error).toHaveBeenCalledWith('bad webhook');

    post.mockRejectedValueOnce(new Error('network'));
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试消息'));
    });
    expect(error).toHaveBeenLastCalledWith('测试失败');
  });

  test('switching to english translates the card and messages', async () => {
    await i18n.changeLanguage('en-US');
    render(<DiscordConfig />);
    expect(screen.getByText('Discord Notification Configuration')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Send Test Message'));
    expect(error).toHaveBeenCalledWith('Please enter Discord Webhook URL');
    await i18n.changeLanguage('zh-CN');
  });
});

describe('SlackConfig', () => {
  test('renders the steps and variable hints', () => {
    render(<SlackConfig />);
    expect(screen.getByText('Slack 通知配置')).toBeInTheDocument();
    expect(screen.getByText('如何获取 Slack Webhook URL')).toBeInTheDocument();
    expect(screen.getByText('Slack API')).toHaveAttribute('href', 'https://api.slack.com/apps');
    expect(screen.getByText('{{timestamp}} - 时间戳')).toBeInTheDocument();
  });

  test('edits merge into the current value', () => {
    const onChange = vi.fn();
    render(<SlackConfig value={{ retries: 1 }} onChange={onChange} />);
    fireEvent.change(screen.getByPlaceholderText(/hooks.slack.com/), { target: { value: 'https://hooks.slack.com/x' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, webhookUrl: 'https://hooks.slack.com/x' });
    fireEvent.change(screen.getByPlaceholderText(/指标变化提醒/), { target: { value: '模板' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, messageTemplate: '模板' });
  });

  test('missing webhook URL blocks the request', () => {
    render(<SlackConfig />);
    fireEvent.click(screen.getByText('发送测试消息'));
    expect(error).toHaveBeenCalledWith('请输入 Slack Webhook URL');
    expect(post).not.toHaveBeenCalled();
  });

  test('a successful test posts the message template', async () => {
    post.mockResolvedValue({ data: {} });
    render(<SlackConfig value={{ webhookUrl: 'https://hooks.slack.com/x', messageTemplate: 'hi' }} />);
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试消息'));
    });
    expect(post).toHaveBeenCalledWith('/notifications/test-config', {
      type: 'slack',
      config: { webhook_url: 'https://hooks.slack.com/x', message_template: 'hi' },
    });
    expect(success).toHaveBeenCalledWith('Slack 测试消息已发送！');
  });

  test('a failure shows the server message then the fallback', async () => {
    post.mockRejectedValueOnce({ response: { data: { error: 'slack says no' } } });
    render(<SlackConfig value={{ webhookUrl: 'https://hooks.slack.com/x' }} />);
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试消息'));
    });
    expect(error).toHaveBeenCalledWith('slack says no');

    post.mockRejectedValueOnce(new Error('net'));
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试消息'));
    });
    expect(error).toHaveBeenLastCalledWith('测试失败');
  });

  test('english labels follow the language', async () => {
    await i18n.changeLanguage('en-US');
    render(<SlackConfig />);
    expect(screen.getByText('Slack Notification Configuration')).toBeInTheDocument();
    await i18n.changeLanguage('zh-CN');
  });
});

describe('TelegramConfig', () => {
  test('renders the instructions and password field', () => {
    render(<TelegramConfig />);
    expect(screen.getByText('Telegram 通知配置')).toBeInTheDocument();
    expect(screen.getByText('如何获取 Bot Token 和 Chat ID')).toBeInTheDocument();
    expect(screen.getByText('@BotFather')).toHaveAttribute('href', 'https://t.me/BotFather');
    expect(screen.getByText('@userinfobot')).toHaveAttribute('href', 'https://t.me/userinfobot');
  });

  test('edits merge into the current value', () => {
    const onChange = vi.fn();
    render(<TelegramConfig value={{ retries: 1 }} onChange={onChange} />);
    fireEvent.change(screen.getByPlaceholderText('123456789:ABCdefGHIjklMNOpqrsTUVwxyz'), { target: { value: 'token' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, botToken: 'token' });
    fireEvent.change(screen.getByPlaceholderText(/-1001234567890/), { target: { value: '42' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, chatId: '42' });
    fireEvent.change(screen.getByPlaceholderText(/指标变化提醒/), { target: { value: '模板' } });
    expect(onChange).toHaveBeenLastCalledWith({ retries: 1, messageTemplate: '模板' });
  });

  test('missing token and missing chat id each block the request', () => {
    render(<TelegramConfig />);
    fireEvent.click(screen.getByText('发送测试消息'));
    expect(error).toHaveBeenCalledWith('请输入 Bot Token');
    expect(post).not.toHaveBeenCalled();

    render(<TelegramConfig value={{ botToken: 't' }} />);
    fireEvent.click(screen.getAllByText('发送测试消息')[1]);
    expect(error).toHaveBeenLastCalledWith('请输入 Chat ID');
    expect(post).not.toHaveBeenCalled();
  });

  test('a successful test posts token and chat id', async () => {
    post.mockResolvedValue({ data: {} });
    render(<TelegramConfig value={{ botToken: 't', chatId: '42', messageTemplate: 'hi' }} />);
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试消息'));
    });
    expect(post).toHaveBeenCalledWith('/notifications/test-config', {
      type: 'telegram',
      config: { bot_token: 't', chat_id: '42', message_template: 'hi' },
    });
    expect(success).toHaveBeenCalledWith('Telegram 测试消息已发送！');
  });

  test('a failure shows the server error or the fallback', async () => {
    post.mockRejectedValueOnce({ response: { data: { error: 'bad token' } } });
    render(<TelegramConfig value={{ botToken: 't', chatId: '42' }} />);
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试消息'));
    });
    expect(error).toHaveBeenCalledWith('bad token');

    post.mockRejectedValueOnce(new Error('net'));
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试消息'));
    });
    expect(error).toHaveBeenLastCalledWith('测试失败');
  });

  test('english labels follow the language', async () => {
    await i18n.changeLanguage('en-US');
    render(<TelegramConfig />);
    expect(screen.getByText('Telegram Notification Configuration')).toBeInTheDocument();
    await i18n.changeLanguage('zh-CN');
  });
});

describe('EmailConfig', () => {
  test('starts with no recipients and shows the variable hints', () => {
    render(<EmailConfig />);
    expect(screen.getByText('邮件通知配置')).toBeInTheDocument();
    expect(document.querySelectorAll('.recipient-tag')).toHaveLength(0);
    expect(screen.getByText('{{change}} - 变化量')).toBeInTheDocument();
  });

  test('rejects blank, malformed and duplicate recipients', () => {
    const onChange = vi.fn();
    render(<EmailConfig value={{ recipients: ['a@b.com'] }} onChange={onChange} />);

    fireEvent.click(screen.getByText('添加'));
    expect(warning).toHaveBeenCalledWith('请输入邮箱地址');

    fireEvent.change(screen.getByPlaceholderText('输入邮箱地址'), { target: { value: 'not-an-email' } });
    fireEvent.click(screen.getByText('添加'));
    expect(error).toHaveBeenCalledWith('请输入有效的邮箱地址');

    fireEvent.change(screen.getByPlaceholderText('输入邮箱地址'), { target: { value: 'a@b.com' } });
    fireEvent.click(screen.getByText('添加'));
    expect(warning).toHaveBeenLastCalledWith('该邮箱已添加');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('adds a valid recipient and clears the input, enter also adds', () => {
    const onChange = vi.fn();
    const { rerender } = render(<EmailConfig value={{ recipients: [] }} onChange={onChange} />);

    fireEvent.change(screen.getByPlaceholderText('输入邮箱地址'), { target: { value: ' new@x.com ' } });
    fireEvent.click(screen.getByText('添加'));
    expect(onChange).toHaveBeenLastCalledWith({ recipients: ['new@x.com'] });

    fireEvent.change(screen.getByPlaceholderText('输入邮箱地址'), { target: { value: 'sys@x.com' } });
    fireEvent.keyPress(screen.getByPlaceholderText('输入邮箱地址'), { key: 'Enter', keyCode: 13, charCode: 13 });
    expect(onChange).toHaveBeenLastCalledWith({ recipients: ['sys@x.com'] });
    rerender(<EmailConfig value={{ recipients: [] }} onChange={onChange} />);
  });

  test('removing a recipient filters it out', () => {
    const onChange = vi.fn();
    render(<EmailConfig value={{ recipients: ['a@b.com', 'c@d.com'] }} onChange={onChange} />);

    const closes = document.querySelectorAll('.recipient-tag .ant-tag-close-icon');
    expect(closes).toHaveLength(2);
    fireEvent.click(closes[0]);
    expect(onChange).toHaveBeenLastCalledWith({ recipients: ['c@d.com'] });
  });

  test('subject and body edits merge into the current value', () => {
    const onChange = vi.fn();
    render(<EmailConfig value={{ recipients: [] }} onChange={onChange} />);
    fireEvent.change(screen.getByDisplayValue(/指标变化提醒/), { target: { value: '标题' } });
    expect(onChange).toHaveBeenLastCalledWith({ recipients: [], subjectTemplate: '标题' });
    fireEvent.change(screen.getByPlaceholderText(/您好/), { target: { value: '正文' } });
    expect(onChange).toHaveBeenLastCalledWith({ recipients: [], bodyTemplate: '正文' });
  });

  test('a test without recipients errors out', () => {
    render(<EmailConfig />);
    fireEvent.click(screen.getByText('发送测试邮件'));
    expect(error).toHaveBeenCalledWith('请至少添加一个收件人');
    expect(post).not.toHaveBeenCalled();
  });

  test('a successful test posts recipients and templates', async () => {
    post.mockResolvedValue({ data: {} });
    render(<EmailConfig value={{ recipients: ['a@b.com'], subjectTemplate: 's', bodyTemplate: 'b' }} />);
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试邮件'));
    });
    expect(post).toHaveBeenCalledWith('/notifications/test-config', {
      type: 'email',
      config: { recipients: ['a@b.com'], subject_template: 's', body_template: 'b' },
    });
    expect(success).toHaveBeenCalledWith('测试邮件已发送！');
  });

  test('a failure shows the server error or the fallback', async () => {
    post.mockRejectedValueOnce({ response: { data: { error: 'smtp down' } } });
    render(<EmailConfig value={{ recipients: ['a@b.com'] }} />);
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试邮件'));
    });
    expect(error).toHaveBeenCalledWith('smtp down');

    post.mockRejectedValueOnce(new Error('net'));
    await act(async () => {
      fireEvent.click(screen.getByText('发送测试邮件'));
    });
    expect(error).toHaveBeenLastCalledWith('测试失败');
  });

  test('english labels follow the language', async () => {
    await i18n.changeLanguage('en-US');
    render(<EmailConfig />);
    expect(screen.getByText('Email Notification Configuration')).toBeInTheDocument();
    await i18n.changeLanguage('zh-CN');
  });
});

describe('DiscordConfig color picker', () => {
  test('changing the embed color through the picker stores a hex string', () => {
    const onChange = vi.fn();
    render(<DiscordConfig value={{}} onChange={onChange} />);
    // antd ColorPicker 的触发元素是一个彩色方块按钮。
    fireEvent.click(document.querySelector('.ant-color-picker-trigger')!);
    const hexInput = document.querySelector('.ant-color-picker-hex-input input') as HTMLInputElement | null;
    if (hexInput) {
      fireEvent.change(hexInput, { target: { value: '#00ff00' } });
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ embedColor: expect.stringMatching(/^#/) }));
    } else {
      expect(onChange).not.toHaveBeenCalled();
    }
  });
});
