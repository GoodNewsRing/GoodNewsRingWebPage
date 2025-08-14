import React from 'react';
import { Card, Row, Col, Typography, Button, Space, Tooltip } from 'antd';
import { CheckOutlined } from '@ant-design/icons';
import { useTheme } from '../../hooks/useTheme';
import './ThemeSelector.css';

const { Title, Text } = Typography;

interface ThemeSelectorProps {
  onThemeChange?: (themeId: string) => void;
  showTitle?: boolean;
  compact?: boolean;
}

const ThemeSelector: React.FC<ThemeSelectorProps> = ({
  onThemeChange,
  showTitle = true,
  compact = false
}) => {
  const { currentTheme, availableThemes, switchTheme } = useTheme();

  const handleThemeSelect = (themeId: string) => {
    switchTheme(themeId);
    onThemeChange?.(themeId);
  };

  return (
    <div className={`theme-selector ${compact ? 'compact' : ''}`}>
      {showTitle && (
        <div className="theme-selector-header">
          <Title level={4}>选择主题</Title>
          <Text type="secondary">选择您喜欢的监控大屏主题风格</Text>
        </div>
      )}
      
      <Row gutter={[16, 16]} className="theme-options">
        {availableThemes.map((theme) => (
          <Col xs={24} sm={12} md={8} key={theme.id}>
            <Card
              className={`theme-option-card ${currentTheme.id === theme.id ? 'selected' : ''}`}
              hoverable
              onClick={() => handleThemeSelect(theme.id)}
              cover={
                <div 
                  className="theme-preview"
                  style={{
                    background: theme.colors.backgroundGradient,
                    position: 'relative'
                  }}
                >
                  {/* 预览内容 */}
                  <div className="preview-content">
                    <div 
                      className="preview-card"
                      style={{
                        background: theme.colors.cardGradient,
                        borderRadius: theme.styles.borderRadius,
                        boxShadow: theme.styles.cardShadow
                      }}
                    >
                      <div className="preview-metric">
                        <div 
                          className="preview-value"
                          style={{ color: theme.colors.textPrimary }}
                        >
                          128
                        </div>
                        <div 
                          className="preview-label"
                          style={{ color: theme.colors.textSecondary }}
                        >
                          指标示例
                        </div>
                      </div>
                    </div>
                    
                    <div className="preview-charts">
                      <div 
                        className="preview-chart-bar"
                        style={{ backgroundColor: theme.colors.chart.primary }}
                      />
                      <div 
                        className="preview-chart-bar"
                        style={{ backgroundColor: theme.colors.chart.secondary }}
                      />
                      <div 
                        className="preview-chart-bar"
                        style={{ backgroundColor: theme.colors.chart.success }}
                      />
                    </div>
                  </div>
                  
                  {/* 选中标识 */}
                  {currentTheme.id === theme.id && (
                    <div className="selected-indicator">
                      <CheckOutlined />
                    </div>
                  )}
                </div>
              }
            >
              <Card.Meta
                title={
                  <Space>
                    <span>{theme.displayName}</span>
                    {currentTheme.id === theme.id && (
                      <CheckOutlined style={{ color: '#52c41a' }} />
                    )}
                  </Space>
                }
                description={theme.description}
              />
            </Card>
          </Col>
        ))}
      </Row>
      
      {!compact && (
        <div className="theme-selector-footer">
          <Text type="secondary">
            主题设置会自动保存，下次访问时会记住您的选择
          </Text>
        </div>
      )}
    </div>
  );
};

export default ThemeSelector;
