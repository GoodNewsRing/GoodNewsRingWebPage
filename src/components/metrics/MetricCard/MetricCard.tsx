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
  // 目标与进度：设了目标才展示「x / 目标 y，还差 z」。口径由后端算好
  // （progress_percent 已封顶 100），前端只负责渲染，避免两处除法两种答案。
  targetValue?: number;
  progressPercent?: number;
  remaining?: number;
  // 时效那一行（「5 小时前」/「还没有数据」）。由调用方译好再传进来，
  // 组件本身不碰 i18n，也不自己算时间——服务端时间才是准的。
  freshnessText?: string | null;
  stale?: boolean;
}

const MetricCard: React.FC<MetricCardProps> = ({
  name,
  value,
  unit,
  change,
  changeType,
  className = '',
  targetValue = 0,
  progressPercent,
  remaining,
  freshnessText,
  stale = false,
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
      {/* 数据时效：会议室里最常犯的错误是把上周的数字当成今天的现状。
          超过 24 小时（或从未上报）时整行加 stale 类做视觉强调。 */}
      {freshnessText && (
        <div className={`metric-freshness${stale ? ' stale' : ''}`}>
          {/* 画一个褪色的原点而不是小圆点：陈旧时它是灰的，新鲜时是绿的，
              不靠颜色单独表意（色弱用户也看得出）。 */}
          <span className="metric-freshness-dot" aria-hidden />
          <span>{freshnessText}</span>
        </div>
      )}
      {targetValue > 0 && (
        <div className="metric-target">
          <div className="metric-target-line">
            <span>{Math.round(progressPercent ?? 0)}%</span>
            <span className="metric-target-goal">
              / {targetValue}{unit}
            </span>
          </div>
          <div className="metric-target-bar" aria-hidden>
            <div
              className="metric-target-fill"
              style={{ width: `${Math.min(100, Math.max(0, progressPercent ?? 0))}%` }}
            />
          </div>
          {remaining !== undefined && (
            <div className="metric-target-remaining">
              {remaining > 0 ? `还差 ${Math.round(remaining)}${unit}` : '已达成目标'}
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

export default MetricCard;
