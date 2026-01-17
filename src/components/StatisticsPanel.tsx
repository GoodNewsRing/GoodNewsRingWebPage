import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Row, Col, Statistic, Progress, Typography } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

interface StatisticItem {
  title: string;
  value: number;
  unit?: string;
  change?: number;
  changeType?: 'increase' | 'decrease';
  color?: string;
  icon?: React.ReactNode;
}

interface StatisticsPanelProps {
  title: string;
  statistics: StatisticItem[];
}

const StatisticsPanel: React.FC<StatisticsPanelProps> = ({
  title,
  statistics
}) => {
  const { t } = useTranslation();
  // 计算总值用于进度条
  const totalValue = statistics.reduce((sum, stat) => sum + stat.value, 0);

  return (
    <Card 
      className="metric-chart-card"
      title={
        <Title level={4} style={{ margin: 0, color: '#333' }}>
          {title}
        </Title>
      }
    >
      <Row gutter={[16, 16]}>
        {statistics.map((stat, index) => (
          <Col xs={24} sm={12} lg={6} key={index}>
            <Card 
              size="small" 
              style={{ 
                background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
                border: 'none',
                borderRadius: '12px'
              }}
            >
              <Statistic
                title={
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {stat.icon}
                    <Text style={{ fontSize: '12px', color: '#666' }}>{stat.title}</Text>
                  </div>
                }
                value={stat.value}
                suffix={stat.unit}
                valueStyle={{
                  color: stat.color || '#1890ff',
                  fontSize: '1.5rem',
                  fontWeight: 'bold'
                }}
                prefix={
                  stat.change !== undefined && stat.change !== 0 ? (
                    stat.changeType === 'increase' ?
                      <ArrowUpOutlined style={{ color: '#3f8600' }} /> :
                      <ArrowDownOutlined style={{ color: '#cf1322' }} />
                  ) : null
                }
              />
              
              {/* 进度条显示相对比例 */}
              <Progress
                percent={totalValue > 0 ? Math.round((stat.value / totalValue) * 100) : 0}
                size="small"
                strokeColor={stat.color || '#1890ff'}
                showInfo={false}
                style={{ marginTop: '8px' }}
              />
              
              {/* 变化指示器 */}
              {stat.change !== undefined && stat.change !== 0 && (
                <div style={{ 
                  marginTop: '8px', 
                  textAlign: 'center',
                  fontSize: '12px',
                  color: stat.changeType === 'increase' ? '#3f8600' : '#cf1322'
                }}>
                  {stat.changeType === 'increase' ? '+' : ''}{stat.change}
                </div>
              )}
            </Card>
          </Col>
        ))}
      </Row>
      
      {/* 总计信息 */}
      <div style={{ 
        marginTop: '16px', 
        padding: '16px', 
        background: 'rgba(102, 126, 234, 0.1)', 
        borderRadius: '8px',
        textAlign: 'center'
      }}>
        <Text strong style={{ fontSize: '16px', color: '#333' }}>
          {t('statistics.total')}: {totalValue} {t('statistics.itemsMetrics')}
        </Text>
        <div style={{ marginTop: '8px' }}>
          <Text type="secondary" style={{ fontSize: '12px' }}>
            {t('statistics.dataUpdateTime')}: {new Date().toLocaleString()}
          </Text>
        </div>
      </div>
    </Card>
  );
};

export default StatisticsPanel;
