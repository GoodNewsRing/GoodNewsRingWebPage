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
  const readCssVar = (name: string, fallback: string): string => {
    if (typeof window === 'undefined') return fallback;
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  };

  const themeTextPrimary = readCssVar('--theme-text-primary', '#e5e7eb');
  const themeTextSecondary = readCssVar('--theme-text-secondary', '#94a3b8');
  const themeBorder = readCssVar('--theme-border-primary', 'rgba(148,163,184,0.25)');
  const themeCardBg = readCssVar('--theme-metric-card-bg', 'rgba(15,23,42,0.78)');
  const areaStartColor = `${color}55`;
  const areaEndColor = `${color}12`;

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

  // 智能生成X轴标签
  const generateSmartXAxisLabels = (data: MetricDataPoint[]): string[] => {
    if (data.length === 0) return [];

    const dates = data.map(item => new Date(item.date));
    const firstDate = dates[0];
    const lastDate = dates[dates.length - 1];
    const timeDiff = lastDate.getTime() - firstDate.getTime();

    // 时间差（毫秒）
    const oneMinute = 60 * 1000;
    const oneHour = 60 * oneMinute;
    const oneDay = 24 * oneHour;
    const oneWeek = 7 * oneDay;

    return dates.map(date => {
      if (timeDiff <= 30 * oneMinute) {
        // 30分钟内：显示时:分
        return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
      } else if (timeDiff <= 2 * oneHour) {
        // 2小时内：显示时:分（每10分钟）
        const minutes = Math.floor(date.getMinutes() / 10) * 10;
        return `${date.getHours().toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
      } else if (timeDiff <= oneDay) {
        // 1天内：显示小时
        return `${date.getHours().toString().padStart(2, '0')}:00`;
      } else if (timeDiff <= oneWeek) {
        // 1周内：显示月日
        return `${date.getMonth() + 1}/${date.getDate()}`;
      } else if (timeDiff <= 30 * oneDay) {
        // 30天内：显示月日
        return `${date.getMonth() + 1}/${date.getDate()}`;
      } else {
        // 超过30天：显示年月
        return `${date.getFullYear()}/${date.getMonth() + 1}`;
      }
    });
  };

  const chartData = data.length > 0 ? data : generateDefaultData();
  const xAxisLabels = generateSmartXAxisLabels(chartData);

  const option = {
    title: {
      text: title,
      left: 'center',
      textStyle: {
        color: themeTextPrimary,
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
      backgroundColor: themeCardBg,
      borderColor: themeBorder,
      borderWidth: 1,
      textStyle: {
        color: themeTextPrimary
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
      data: xAxisLabels,
      axisLine: {
        lineStyle: {
          color: themeBorder
        }
      },
      axisLabel: {
        color: themeTextSecondary,
        fontSize: 12,
        rotate: xAxisLabels.length > 10 ? 45 : 0, // 数据点多时旋转标签
        interval: xAxisLabels.length > 20 ? 'auto' : 0 // 自动间隔显示
      }
    },
    yAxis: {
      type: 'value',
      axisLine: {
        lineStyle: {
          color: themeBorder
        }
      },
      axisLabel: {
        color: themeTextSecondary,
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
          color: themeBorder,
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
                color: areaStartColor
              },
              {
                offset: 1,
                color: areaEndColor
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
