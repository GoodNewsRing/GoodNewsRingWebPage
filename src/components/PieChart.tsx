import React from 'react';
import ReactECharts from 'echarts-for-react';
import { Card } from 'antd';
import './MetricChart.css';

interface PieDataItem {
  name: string;
  value: number;
  color?: string;
}

interface PieChartProps {
  title: string;
  data: PieDataItem[];
  height?: number;
}

const PieChart: React.FC<PieChartProps> = ({
  title,
  data,
  height = 300
}) => {
  // 如果没有数据，生成默认数据
  const generateDefaultData = (): PieDataItem[] => {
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
      trigger: 'item',
      formatter: '{a} <br/>{b}: {c} ({d}%)',
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderWidth: 1,
      textStyle: {
        color: '#333'
      }
    },
    legend: {
      orient: 'vertical',
      left: 'left',
      top: 'middle',
      textStyle: {
        color: '#666',
        fontSize: 12
      }
    },
    series: [
      {
        name: title,
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['60%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 8,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: false,
          position: 'center'
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 20,
            fontWeight: 'bold',
            color: '#333'
          },
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        },
        labelLine: {
          show: false
        },
        data: chartData.map(item => ({
          name: item.name,
          value: item.value,
          itemStyle: {
            color: item.color || '#667eea'
          }
        })),
        animationType: 'scale',
        animationEasing: 'elasticOut',
        animationDelay: function (_idx: number) {
          return Math.random() * 200;
        }
      }
    ],
    animation: true,
    animationDuration: 1000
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

export default PieChart;
