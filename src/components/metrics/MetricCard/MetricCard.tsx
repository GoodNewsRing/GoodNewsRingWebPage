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
  const valueColor = changeType === 'increase'
    ? 'var(--theme-status-increase, #16a34a)'
    : 'var(--theme-status-decrease, #dc2626)';

  return (
    <Card className={`metric-card ${changeType} ${className}`}>
      <Statistic
        title={name}
        value={value}
        suffix={unit}
        valueStyle={{
          color: valueColor,
          fontSize: '2.15rem',
          fontWeight: 700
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
