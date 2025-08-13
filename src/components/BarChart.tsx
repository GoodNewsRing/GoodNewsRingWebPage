import React from 'react';
import ReactECharts from 'echarts-for-react';
import { Card } from 'antd';
import './MetricChart.css';

interface BarDataItem {
  name: string;
  value: number;
  color?: string;
}

interface BarChartProps {
  title: string;
  data: BarDataItem[];
  height?: number;
  horizontal?: boolean;
}

const BarChart: React.FC<BarChartProps> = ({
  title,
  data,
  height = 300,
  horizontal = false
}) => {
  // 如果没有数据，生成默认数据
  const generateDefaultData = (): BarDataItem[] => {
    return [
      { name: 'GitHub Stars', value: 128, color: '#f39c12' },
      { name: 'GitHub Forks', value: 45, color: '#3498db' },
      { name: 'Issues', value: 12, color: '#e74c3c' },
      { name: 'Pull Requests', value: 8, color: '#2ecc71' }
    ];
  };

  const chartData = data.length > 0 ? data : generateDefaultData();

  const option = {
    title: {
      text: title,
      left: 'center',
      textStyle: {
        color: '#333',
        fontSize: 16,
        fontWeight: 'bold'
      }
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      },
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderWidth: 1,
      textStyle: {
        color: '#333'
      }
    },
    grid: {
      left: horizontal ? '15%' : '3%',
      right: '4%',
      bottom: '3%',
      top: '15%',
      containLabel: true
    },
    xAxis: {
      type: horizontal ? 'value' : 'category',
      data: horizontal ? undefined : chartData.map(item => item.name),
      axisLine: {
        lineStyle: {
          color: '#e8e8e8'
        }
      },
      axisLabel: {
        color: '#666',
        fontSize: 12,
        interval: 0,
        rotate: horizontal ? 0 : 45
      }
    },
    yAxis: {
      type: horizontal ? 'category' : 'value',
      data: horizontal ? chartData.map(item => item.name) : undefined,
      axisLine: {
        lineStyle: {
          color: '#e8e8e8'
        }
      },
      axisLabel: {
        color: '#666',
        fontSize: 12,
        formatter: (value: number) => {
          if (value >= 1000) {
            return `${(value / 1000).toFixed(1)}k`;
          }
          return value.toString();
        }
      },
      splitLine: {
        lineStyle: {
          color: '#f0f0f0',
          type: 'dashed'
        }
      }
    },
    series: [
      {
        name: title,
        type: 'bar',
        data: chartData.map(item => ({
          value: item.value,
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: horizontal ? 1 : 0,
              y2: horizontal ? 0 : 1,
              colorStops: [
                {
                  offset: 0,
                  color: item.color || '#667eea'
                },
                {
                  offset: 1,
                  color: `${item.color || '#667eea'}80`
                }
              ]
            },
            borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]
          }
        })),
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(0, 0, 0, 0.3)'
          }
        },
        animationDelay: function (idx: number) {
          return idx * 100;
        }
      }
    ],
    animation: true,
    animationDuration: 1000,
    animationEasing: 'cubicOut'
  };

  return (
    <Card className="metric-chart-card">
      <ReactECharts
        option={option}
        style={{ height: `${height}px`, width: '100%' }}
        opts={{ renderer: 'canvas' }}
      />
    </Card>
  );
};

export default BarChart;
