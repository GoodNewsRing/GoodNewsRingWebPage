export interface MetricDataPoint {
  date: string;
  value: number;
}

export interface MetricHistoryData {
  metricId: number;
  metricName: string;
  data: MetricDataPoint[];
}

// 注意：已移除模拟数据生成函数，现在使用真实数据

// 注意：已移除模拟历史数据生成函数，现在使用真实数据

// 注意：已移除模拟历史数据获取函数，现在使用真实数据

// 注意：已移除模拟实时数据更新函数，现在使用真实数据

/**
 * 获取指标的颜色配置
 */
export const getMetricColor = (metricName: string): string => {
  const colorMap: { [key: string]: string } = {
    'GitHub Stars': '#f39c12',
    'GitHub Forks': '#3498db',
    'Issues': '#e74c3c',
    'Pull Requests': '#2ecc71'
  };
  
  return colorMap[metricName] || '#667eea';
};
