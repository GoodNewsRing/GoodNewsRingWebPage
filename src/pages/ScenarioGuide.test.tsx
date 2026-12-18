import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import ScenarioGuide from './ScenarioGuide';
import api from '../services/api';
import { changeLanguage, renderPage } from '../test/pageTestUtils';

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();

const scenarios = [
  {
    key: 'github_star_celebrate',
    title: 'GitHub 星标庆祝',
    description: '接入仓库，Star 变化时敲锣。',
    icon: 'star',
    fields: [
      { key: 'product_name', label: '产品名称', placeholder: '例如：捷音坊', required: true, type: 'text', default: '' },
      { key: 'github_repo', label: 'GitHub 仓库', placeholder: 'https://github.com/owner/repo', required: true, type: 'text', default: '' },
    ],
    steps: ['创建产品', '创建指标'],
    highlights: ['零配置'],
  },
  {
    key: 'custom_push_celebrate',
    title: '通用 Push 上报庆祝',
    description: '任何系统都能上报。',
    icon: 'api',
    fields: [{ key: 'product_name', label: '产品名称', placeholder: '', required: true, type: 'text', default: '' }],
    steps: ['创建产品'],
    highlights: [],
  },
];

describe('ScenarioGuide', () => {
  // 从产品详情页进入（/products/:id/scenarios）时复用已有产品。
  test('reuses the current product instead of asking for a name', async () => {
    post.mockResolvedValue({
      data: {
        result: {
          product_id: 7, product_name: 'Demo', metric_names: ['Stars'], alert_names: ['锣声'],
          webhook_url: '/api/webhooks/github/x', dashboard_url: '/products/7/dashboard', warnings: [],
        },
      },
    });

    renderPage(<ScenarioGuide />, { entry: '/products/7/scenarios', path: '/products/:id/scenarios' });
    await waitFor(() => expect(screen.getByText('GitHub 星标庆祝')).toBeTruthy());

    fireEvent.click(screen.getByText('GitHub 星标庆祝'));
    await waitFor(() => expect(screen.getByText('一键应用')).toBeTruthy());

    // 产品名不在表单里，只需要仓库地址。
    expect(screen.queryByPlaceholderText('例如：捷音坊')).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('https://github.com/owner/repo'), {
      target: { value: 'https://github.com/o/r' },
    });
    fireEvent.click(screen.getByText('一键应用'));

    await waitFor(() => {
      expect(post).toHaveBeenCalledWith('/scenarios/github_star_celebrate/apply', {
        github_repo: 'https://github.com/o/r',
        product_id: 7,
      });
    });
  });

  beforeEach(async () => {
    await changeLanguage('zh-CN');
    vi.restoreAllMocks();
    get.mockReset();
    post.mockReset();
    put.mockReset();
    vi.spyOn(api, 'get').mockImplementation(get);
    vi.spyOn(api, 'post').mockImplementation(post);
    vi.spyOn(api, 'put').mockImplementation(put);
    get.mockResolvedValue({ data: { scenarios } });
  });

  test('renders scenario cards with steps', async () => {
    renderPage(<ScenarioGuide />, { entry: '/scenarios', path: '/scenarios' });

    await waitFor(() => {
      expect(screen.getByText('GitHub 星标庆祝')).toBeTruthy();
    });
    expect(get).toHaveBeenCalledWith('/scenarios');
  });

  test('validates required fields before calling the API', async () => {
    renderPage(<ScenarioGuide />, { entry: '/scenarios', path: '/scenarios' });
    await waitFor(() => expect(screen.getByText('GitHub 星标庆祝')).toBeTruthy());

    // 点击卡片展开表单。
    fireEvent.click(screen.getByText('GitHub 星标庆祝'));
    await waitFor(() => expect(screen.getByText('一键应用')).toBeTruthy());

    fireEvent.click(screen.getByText('一键应用'));
    await waitFor(() => expect(post).not.toHaveBeenCalled());
    // antd 的校验提示可能被拆成多段文本，这里只断言没有发起请求。
    expect(screen.getByText('一键应用')).toBeTruthy();
  });

  test('applies scenario and shows result with webhook', async () => {
    post.mockResolvedValue({
      data: {
        result: {
          product_id: 42,
          product_name: '订单',
          metric_names: ['今日订单'],
          alert_names: ['增长庆祝'],
          webhook_url: '/api/webhooks/metrics/abc',
          auth_token: 'secret-token',
          dashboard_url: '/products/42/dashboard',
          warnings: [],
        },
      },
    });

    renderPage(<ScenarioGuide />, { entry: '/scenarios', path: '/scenarios' });
    await waitFor(() => expect(screen.getByText('GitHub 星标庆祝')).toBeTruthy());

    fireEvent.click(screen.getByText('GitHub 星标庆祝'));
    await waitFor(() => expect(screen.getByText('一键应用')).toBeTruthy());

    fireEvent.change(screen.getByPlaceholderText('例如：捷音坊'), { target: { value: '订单' } });
    fireEvent.change(screen.getByPlaceholderText('https://github.com/owner/repo'), {
      target: { value: 'https://github.com/o/r' },
    });
    fireEvent.click(screen.getByText('一键应用'));

    await waitFor(() => {
      expect(post).toHaveBeenCalledWith('/scenarios/github_star_celebrate/apply', {
        product_name: '订单',
        github_repo: 'https://github.com/o/r',
      });
    });
    await waitFor(() => {
      expect(screen.getByText(/已接入/)).toBeTruthy();
    });
    expect(screen.getByText('/api/webhooks/metrics/abc')).toBeTruthy();
  });
});
