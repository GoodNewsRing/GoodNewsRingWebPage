import { beforeEach, describe, expect, test } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithI18n, setLanguage } from '../test/component-test-utils';
import CustomMetricConfig from './CustomMetricConfig';

describe('CustomMetricConfig', () => {
  beforeEach(async () => {
    await setLanguage('zh-CN');
  });

  test('renders the header, alert and every form row', () => {
    const { container } = renderWithI18n(<CustomMetricConfig />);
    expect(screen.getByText('自定义指标配置')).toBeInTheDocument();
    expect(screen.getByText('自定义指标说明')).toBeInTheDocument();
    for (const label of [
      '数据来源',
      '更新频率',
      '数据类型',
      '最小值 (可选)',
      '最大值 (可选)',
      '默认值 (可选)',
      '聚合方式',
      '计算公式 (可选)',
      '标签 (可选)',
      '备注说明 (可选)',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(container.querySelector('.config-alert')).toBeInTheDocument();
  });

  test('renders in English', async () => {
    await setLanguage('en-US');
    renderWithI18n(<CustomMetricConfig />);
    expect(screen.getByText('Custom Metric Configuration')).toBeInTheDocument();
    expect(screen.getByText('Custom Metric Notes')).toBeInTheDocument();
    expect(screen.getByText('Data Source')).toBeInTheDocument();
    await setLanguage('zh-CN');
  });
});
