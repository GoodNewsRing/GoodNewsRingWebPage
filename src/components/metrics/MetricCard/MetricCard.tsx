import React from 'react';
import { Card, Statistic } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import './MetricCard.css';

interface MetricCardProps {
  id: number;
  name: string;
  value: number;
  unit: string;
  change: number;
  changeType: 'increase' | 'decrease';
  className?: string;
}

const MetricCard: React.FC<MetricCardProps> = ({
  name,
  value,
  unit,
  change,
  changeType,
  className = ''
}) => {
  return (
    <Card className={`metric-card ${className}`}>
      <Statistic
        title={name}
        value={value}
        suffix={unit}
        valueStyle={{
          color: changeType === 'increase' ? '#3f8600' : '#cf1322',
          fontSize: '2rem',
          fontWeight: 'bold'
        }}
        prefix={
          change !== 0 ? (
            changeType === 'increase' ?
              <ArrowUpOutlined /> :
              <ArrowDownOutlined />
          ) : null
        }
      />
      {change !== 0 && (
        <div className={`change-indicator ${changeType}`}>
          {changeType === 'increase' ? '+' : ''}{change}
        </div>
      )}
    </Card>
  );
};

export default MetricCard;
