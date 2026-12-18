import { describe, expect, test } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import GitHubMetricConfig from './GitHubMetricConfig';

describe('GitHubMetricConfig', () => {
  test('renders the common fields', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(<GitHubMetricConfig metricType="github_star" />);
    expect(screen.getByText('GitHub 配置')).toBeInTheDocument();
    expect(screen.getByText('仓库地址')).toBeInTheDocument();
    expect(screen.getByText('访问令牌 (可选)')).toBeInTheDocument();
    expect(screen.getByText('分支 (可选)')).toBeInTheDocument();
    expect(screen.getByText('标签筛选 (可选)')).toBeInTheDocument();
    expect(screen.getByText('同步频率')).toBeInTheDocument();
    expect(screen.getByText('配置说明 (可选)')).toBeInTheDocument();
    // star 类型不显示状态筛选
    expect(screen.queryByText('状态筛选')).toBeNull();
  });

  test('shows state filter for issues', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(<GitHubMetricConfig metricType="github_issue" />);
    expect(screen.getByText('状态筛选')).toBeInTheDocument();
    expect(screen.getByText('选择状态')).toBeInTheDocument();
  });

  test('adds the merged option for pull requests', async () => {
    await setLanguage('zh-CN');
    renderWithI18n(<GitHubMetricConfig metricType="github_pr" />);
    expect(screen.getByText('状态筛选')).toBeInTheDocument();
    // 打开状态下拉，确认 PR 才有的「已合并」选项。
    fireEvent.mouseDown(screen.getByText('选择状态'));
    expect(await screen.findByText('已合并')).toBeInTheDocument();
  });

  test('renders English labels', async () => {
    await setLanguage('en-US');
    renderWithI18n(<GitHubMetricConfig metricType="github_star" />);
    expect(screen.getByText('GitHub Configuration')).toBeInTheDocument();
    expect(screen.getByText('Repository URL')).toBeInTheDocument();
    expect(screen.getByText('Sync Interval')).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
