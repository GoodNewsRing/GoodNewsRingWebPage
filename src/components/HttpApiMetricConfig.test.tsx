import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Form } from 'antd';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import HttpApiMetricConfig from './HttpApiMetricConfig';

const Wrap = ({ initial }: { initial?: Record<string, unknown> }) => (
  <Form initialValues={initial}>
    <HttpApiMetricConfig />
  </Form>
);

describe('HttpApiMetricConfig', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('renders the push mode by default', () => {
    renderWithI18n(<Wrap />);
    expect(screen.getByText('HTTP API 配置')).toBeInTheDocument();
    expect(screen.getByText('推送模式配置')).toBeInTheDocument();
    expect(screen.getByText('Webhook URL')).toBeInTheDocument();
    expect(screen.getByText('认证令牌')).toBeInTheDocument();
    expect(screen.getByText('HTTP方法')).toBeInTheDocument();
    expect(screen.getByText('数据格式')).toBeInTheDocument();
    expect(screen.getByText('字段JSON Path Selector')).toBeInTheDocument();
    expect(screen.queryByText('拉取模式配置')).toBeNull();
  });

  test('switching to pull reveals the pull fields and the curl importer', async () => {
    renderWithI18n(<Wrap />);
    fireEvent.click(screen.getByText('拉取模式'));
    await waitFor(() => expect(screen.getByText('拉取模式配置')).toBeInTheDocument());
    expect(screen.getByText('API 地址')).toBeInTheDocument();
    expect(screen.getByText('请求方法')).toBeInTheDocument();
    expect(screen.getByText('请求头 (可选)')).toBeInTheDocument();
    expect(screen.getByText('请求体 (可选)')).toBeInTheDocument();
    expect(screen.getByText('响应数值路径')).toBeInTheDocument();
    expect(screen.getByText('拉取频率')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /导入curl/ })).toBeInTheDocument();
  });

  test('switching the HTTP method to GET swaps the value field', async () => {
    renderWithI18n(<Wrap />);
    fireEvent.click(screen.getByText('GET'));
    await waitFor(() => expect(screen.getByText('数值参数名')).toBeInTheDocument());
    expect(screen.queryByText('字段JSON Path Selector')).toBeNull();
  });

  test('reads an existing form value for httpMethod', () => {
    renderWithI18n(<Wrap initial={{ config: { httpMethod: 'GET', mode: 'push' } }} />);
    expect(screen.getByText('数值参数名')).toBeInTheDocument();
  });

  test('importing a curl command fills the form', async () => {
    renderWithI18n(<Wrap />);
    fireEvent.click(screen.getByText('拉取模式'));
    await waitFor(() => expect(screen.getByRole('button', { name: /导入curl/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: {
        value:
          "curl -X POST 'https://api.example.com/data' -H 'Content-Type: application/json' -d '{\"k\":\"v\"}'",
      },
    });
    const importButton = Array.from(document.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').replace(/\s/g, '') === '导入',
    )!;
    fireEvent.click(importButton);
    await waitFor(() => {
      const apiUrl = screen.getByPlaceholderText('https://api.example.com/metrics') as HTMLInputElement;
      expect(apiUrl.value).toBe('https://api.example.com/data');
    });
    expect((screen.getByPlaceholderText('data.count') as HTMLInputElement).value).toBe('');
  });

  test('imports a curl command without an existing config object', async () => {
    renderWithI18n(<Wrap />);
    fireEvent.click(screen.getByText('拉取模式'));
    await waitFor(() => expect(screen.getByRole('button', { name: /导入curl/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /导入curl/ }));
    fireEvent.change(screen.getByPlaceholderText(/粘贴您的curl命令/), {
      target: { value: "curl 'https://api.example.com/x'" },
    });
    Array.from(document.querySelectorAll('button'))
      .find((b) => (b.textContent ?? '').replace(/\s/g, '') === '导入')!
      .click();
    await waitFor(() =>
      expect((screen.getByPlaceholderText('https://api.example.com/metrics') as HTMLInputElement).value).toBe(
        'https://api.example.com/x',
      ),
    );
  });

  test('renders English labels', async () => {
    await setLanguage('en-US');
    renderWithI18n(<Wrap />);
    expect(screen.getByText('HTTP API Configuration')).toBeInTheDocument();
    expect(screen.getByText('Push Mode Settings')).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
