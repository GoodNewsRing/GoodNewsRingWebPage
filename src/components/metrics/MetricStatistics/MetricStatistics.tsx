import React from 'react';
import StatisticsPanel from '../../StatisticsPanel';
import { TrophyOutlined, FireOutlined, StarOutlined, BugOutlined } from '@ant-design/icons';
import './MetricStatistics.css';

interface Metric {
  id: number;
  name: string;
  value: number;
  unit: string;
  change: number;
  changeType: 'increase' | 'decrease';
}

interface MetricStatisticsProps {
  metrics: Metric[];
  title?: string;
  className?: string;
}

const MetricStatistics: React.FC<MetricStatisticsProps> = ({
  metrics,
  title = 'Project Overview Statistics',
  className = ''
}) => {
  // 根据指标类型选择合适的图标和颜色
  const getIconAndColor = (metricName: string, index: number) => {
    if (metricName.includes('Stars') || metricName.includes('star')) {
      return { icon: <StarOutlined />, color: '#f39c12' };
    } else if (metricName.includes('Forks') || metricName.includes('fork')) {
      return { icon: <TrophyOutlined />, color: '#3498db' };
    } else if (metricName.includes('Issues') || metricName.includes('issue')) {
      return { icon: <BugOutlined />, color: '#e74c3c' };
    } else if (metricName.includes('Pull') || metricName.includes('PR')) {
      return { icon: <FireOutlined />, color: '#2ecc71' };
    } else {
      // 默认图标和颜色
      const colors = ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96'];
      const icons = [<TrophyOutlined />, <FireOutlined />, <StarOutlined />, <BugOutlined />];
      return { 
        icon: icons[index % icons.length], 
        color: colors[index % colors.length] 
      };
    }
  };

  // 转换指标数据为StatisticsPanel需要的格式
  const statistics = metrics.map((metric, index) => {
    const { icon, color } = getIconAndColor(metric.name, index);

    return {
      title: metric.name,
      value: metric.value,
      unit: metric.unit,
      change: metric.change,
      changeType: metric.changeType,
      color: color,
      icon: icon
    };
  });

  return (
    <div className={`metric-statistics ${className}`}>
      <StatisticsPanel
        title={title}
        statistics={statistics}
      />
    </div>
  );
};

export default MetricStatistics;
