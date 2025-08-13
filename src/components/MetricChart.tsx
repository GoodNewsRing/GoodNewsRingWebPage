import React from 'react';
import ReactECharts from 'echarts-for-react';
import { Card } from 'antd';
import './MetricChart.css';

interface MetricDataPoint {
  date: string;
  value: number;
}

interface MetricChartProps {
  title: string;
  data: MetricDataPoint[];
  unit?: string;
  color?: string;
  height?: number;
}

const MetricChart: React.FC<MetricChartProps> = ({
  title,
  data,
  unit = '',
  color = '#667eea',
  height = 300
}) => {
  // 如果没有数据，生成最近7天的零值数据
  const generateDefaultData = (): MetricDataPoint[] => {
    const defaultData: MetricDataPoint[] = [];
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      defaultData.push({
        date: date.toISOString().split('T')[0],
        value: 0
      });
    }
    
    return defaultData;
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
      formatter: (params: any) => {
        const point = params[0];
        return `${point.axisValue}<br/>${title}: ${point.value}${unit}`;
      },
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderColor: color,
      borderWidth: 1,
      textStyle: {
        color: '#333'
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '15%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: chartData.map(item => {
        const date = new Date(item.date);
        return `${date.getMonth() + 1}/${date.getDate()}`;
      }),
      axisLine: {
        lineStyle: {
          color: '#e8e8e8'
        }
      },
      axisLabel: {
        color: '#666',
        fontSize: 12
      }
    },
    yAxis: {
      type: 'value',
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
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: {
          color: color,
          width: 3
        },
        itemStyle: {
          color: color,
          borderColor: '#fff',
          borderWidth: 2
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              {
                offset: 0,
                color: `${color}40`
              },
              {
                offset: 1,
                color: `${color}10`
              }
            ]
          }
        },
        data: chartData.map(item => item.value),
        emphasis: {
          focus: 'series',
          itemStyle: {
            shadowBlur: 10,
            shadowColor: color
          }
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

export default MetricChart;
