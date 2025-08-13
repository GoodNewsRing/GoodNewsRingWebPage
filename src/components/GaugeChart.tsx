import React from 'react';
import ReactECharts from 'echarts-for-react';
import { Card } from 'antd';
import './MetricChart.css';

interface GaugeChartProps {
  title: string;
  value: number;
  max?: number;
  unit?: string;
  color?: string;
  height?: number;
}

const GaugeChart: React.FC<GaugeChartProps> = ({
  title,
  value,
  max = 200,
  unit = '',
  color = '#667eea',
  height = 300
}) => {
  // const percentage = Math.min((value / max) * 100, 100);

  const option = {
    title: {
      text: title,
      left: 'center',
      top: '10%',
      textStyle: {
        color: '#333',
        fontSize: 16,
        fontWeight: 'bold'
      }
    },
    tooltip: {
      formatter: `{a} <br/>{b}: {c}${unit}`,
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderColor: color,
      borderWidth: 1,
      textStyle: {
        color: '#333'
      }
    },
    series: [
      {
        name: title,
        type: 'gauge',
        center: ['50%', '60%'],
        radius: '80%',
        min: 0,
        max: max,
        splitNumber: 5,
        progress: {
          show: true,
          width: 18,
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                {
                  offset: 0,
                  color: color
                },
                {
                  offset: 1,
                  color: `${color}80`
                }
              ]
            }
          }
        },
        pointer: {
          itemStyle: {
            color: color
          }
        },
        axisLine: {
          lineStyle: {
            width: 18,
            color: [
              [0.3, '#fd666d'],
              [0.7, '#37a2da'],
              [1, '#67e0e3']
            ]
          }
        },
        axisTick: {
          distance: -30,
          length: 8,
          lineStyle: {
            color: '#fff',
            width: 2
          }
        },
        splitLine: {
          distance: -30,
          length: 30,
          lineStyle: {
            color: '#fff',
            width: 4
          }
        },
        axisLabel: {
          color: '#666',
          distance: 40,
          fontSize: 12,
          formatter: function (value: number) {
            if (value >= 1000) {
              return `${(value / 1000).toFixed(1)}k`;
            }
            return value.toString();
          }
        },
        detail: {
          backgroundColor: color,
          borderColor: '#fff',
          borderWidth: 2,
          width: '60%',
          lineHeight: 40,
          height: 40,
          borderRadius: 8,
          offsetCenter: [0, '35%'],
          valueAnimation: true,
          formatter: function (value: number) {
            return `{value|${value}}{unit|${unit}}`;
          },
          rich: {
            value: {
              fontSize: 20,
              fontWeight: 'bold',
              color: '#fff'
            },
            unit: {
              fontSize: 14,
              color: '#fff',
              padding: [0, 0, 0, 10]
            }
          }
        },
        data: [
          {
            value: value,
            name: title
          }
        ],
        animationDuration: 2000,
        animationEasing: 'cubicInOut'
      }
    ]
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

export default GaugeChart;
