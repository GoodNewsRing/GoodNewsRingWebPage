export interface MetricDataPoint {
  date: string;
  value: number;
}

export interface MetricHistoryData {
  metricId: number;
  metricName: string;
  data: MetricDataPoint[];
}

/**
 * 生成指定天数的模拟历史数据
 * @param days 天数
 * @param baseValue 基础值
 * @param variance 变化幅度（0-1之间）
 * @param trend 趋势：'up' | 'down' | 'stable'
 */
export const generateMockData = (
  days: number = 30,
  baseValue: number = 100,
  variance: number = 0.2,
  trend: 'up' | 'down' | 'stable' = 'stable'
): MetricDataPoint[] => {
  const data: MetricDataPoint[] = [];
  const today = new Date();
  
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    
    // 计算趋势影响
    let trendFactor = 1;
    if (trend === 'up') {
      trendFactor = 1 + (days - i) * 0.01; // 每天增长1%
    } else if (trend === 'down') {
      trendFactor = 1 - (days - i) * 0.005; // 每天下降0.5%
    }
    
    // 添加随机波动
    const randomFactor = 1 + (Math.random() - 0.5) * variance * 2;
    
    // 计算最终值
    let value = Math.round(baseValue * trendFactor * randomFactor);
    
    // 确保值不为负数
    value = Math.max(0, value);
    
    data.push({
      date: date.toISOString().split('T')[0],
      value
    });
  }
  
  return data;
};

/**
 * 为所有指标生成模拟历史数据
 */
export const generateAllMetricsHistoryData = (): MetricHistoryData[] => {
  return [
    {
      metricId: 1,
      metricName: 'GitHub Stars',
      data: generateMockData(30, 128, 0.15, 'up')
    },
    {
      metricId: 2,
      metricName: 'GitHub Forks',
      data: generateMockData(30, 45, 0.2, 'up')
    },
    {
      metricId: 3,
      metricName: 'Issues',
      data: generateMockData(30, 12, 0.3, 'stable')
    },
    {
      metricId: 4,
      metricName: 'Pull Requests',
      data: generateMockData(30, 8, 0.25, 'up')
    }
  ];
};

/**
 * 根据指标名称获取历史数据
 */
export const getMetricHistoryData = (metricName: string): MetricDataPoint[] => {
  const allData = generateAllMetricsHistoryData();
  const metricData = allData.find(item => item.metricName === metricName);
  return metricData ? metricData.data : [];
};

/**
 * 生成最近7天的数据（用于小图表）
 */
export const generateRecentData = (metricName: string): MetricDataPoint[] => {
  const fullData = getMetricHistoryData(metricName);
  return fullData.slice(-7); // 取最后7天的数据
};

/**
 * 模拟实时数据更新
 */
export const generateRealtimeUpdate = (currentValue: number, metricName: string): number => {
  let changeRange = 0.05; // 默认5%的变化范围
  
  // 根据指标类型调整变化范围
  switch (metricName) {
    case 'GitHub Stars':
    case 'GitHub Forks':
      changeRange = 0.02; // 2%的变化范围，比较稳定
      break;
    case 'Issues':
      changeRange = 0.1; // 10%的变化范围，波动较大
      break;
    case 'Pull Requests':
      changeRange = 0.08; // 8%的变化范围
      break;
  }
  
  // 生成随机变化
  const change = (Math.random() - 0.5) * 2 * changeRange;
  const newValue = Math.round(currentValue * (1 + change));
  
  // 确保值不为负数
  return Math.max(0, newValue);
};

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
