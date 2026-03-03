import React from 'react';
import GaugeChart from '../../GaugeChart';
import './MetricGauge.css';

interface MetricGaugeProps {
  id: number;
  name: string;
  value: number;
  unit: string;
  height?: number;
  className?: string;
}

const MetricGauge: React.FC<MetricGaugeProps> = ({
  id,
  name,
  value,
  unit,
  height = 280,
  className = ''
}) => {
  // 根据指标类型设置最大值和颜色
  const getMaxAndColor = (metricName: string, metricValue: number) => {
    if (metricName.includes('Stars') || metricName.includes('star')) {
      return { max: Math.max(200, metricValue * 1.5), color: '#f39c12' };
    } else if (metricName.includes('Forks') || metricName.includes('fork')) {
      return { max: Math.max(100, metricValue * 1.5), color: '#3498db' };
    } else if (metricName.includes('Issues') || metricName.includes('issue')) {
      return { max: Math.max(50, metricValue * 1.5), color: '#e74c3c' };
    } else if (metricName.includes('Pull') || metricName.includes('PR')) {
      return { max: Math.max(50, metricValue * 1.5), color: '#2ecc71' };
    } else {
      // 默认颜色循环
      const colors = ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96'];
      const colorIndex = id % colors.length;
      return { max: Math.max(100, metricValue * 1.5), color: colors[colorIndex] };
    }
  };

  const { max, color } = getMaxAndColor(name, value);

  return (
    <div className={`metric-gauge ${className}`}>
      <GaugeChart
        title={`${name} Monitor`}
        value={value}
        max={max}
        unit={unit}
        color={color}
        height={height}
      />
    </div>
  );
};

export default MetricGauge;
