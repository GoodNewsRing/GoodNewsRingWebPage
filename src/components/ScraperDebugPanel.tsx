import React, { useState } from 'react';
import { Card, Button, Typography, Space, Tag, Spin, Alert, Collapse, Descriptions } from 'antd';
import { 
  BugOutlined, 
  CheckCircleOutlined, 
  CloseCircleOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  WarningOutlined
} from '@ant-design/icons';
import api from '../services/api';
import './ScraperDebugPanel.css';

const { Text, Paragraph } = Typography;
const { Panel } = Collapse;

interface ScraperConfig {
  url: string;
  selectorType: 'xpath' | 'css';
  selector: string;
  textProcessing: string;
  regexPattern?: string;
}

interface DebugResult {
  success: boolean;
  extracted_value?: string;
  matched_html?: string;
  status_code?: number;
  response_time_ms?: number;
  error?: string;
  security_warning?: string;
}

interface ScraperDebugPanelProps {
  getConfig: () => ScraperConfig;
}

const ScraperDebugPanel: React.FC<ScraperDebugPanelProps> = ({ getConfig }) => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DebugResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDebug = async () => {
    const config = getConfig();
    
    // 前端验证
    if (!config.url) {
      setError('请先输入目标网页 URL');
      return;
    }
    if (!config.selector) {
      setError('请先输入选择器表达式');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await api.post('/scraper/debug', {
        url: config.url,
        selector_type: config.selectorType,
        selector: config.selector,
        text_processing: config.textProcessing,
        regex_pattern: config.regexPattern,
      });
      setResult(response.data);
    } catch (err: any) {
      if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else if (err.message) {
        setError(err.message);
      } else {
        setError('调试请求失败，请检查网络连接');
      }
    } finally {
      setLoading(false);
    }
  };

  const renderStatusTag = () => {
    if (!result) return null;
    
    if (result.success) {
      return (
        <Tag icon={<CheckCircleOutlined />} color="success">
          采集成功
        </Tag>
      );
    } else {
      return (
        <Tag icon={<CloseCircleOutlined />} color="error">
          采集失败
        </Tag>
      );
    }
  };

  const renderResult = () => {
    if (loading) {
      return (
        <div className="debug-loading">
          <Spin size="large" />
          <Text type="secondary">正在测试采集配置...</Text>
        </div>
      );
    }

    if (error) {
      return (
        <Alert
          message="调试失败"
          description={error}
          type="error"
          showIcon
        />
      );
    }

    if (!result) {
      return (
        <div className="debug-placeholder">
          <BugOutlined className="placeholder-icon" />
          <Text type="secondary">点击"测试采集"按钮验证配置是否正确</Text>
        </div>
      );
    }

    return (
      <div className="debug-result">
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {/* 状态和响应信息 */}
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label="状态">
              {renderStatusTag()}
            </Descriptions.Item>
            <Descriptions.Item label="HTTP 状态码">
              <Tag color={result.status_code === 200 ? 'green' : 'orange'}>
                {result.status_code || 'N/A'}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="响应时间">
              <Space>
                <ClockCircleOutlined />
                <Text>{result.response_time_ms ? `${result.response_time_ms} ms` : 'N/A'}</Text>
              </Space>
            </Descriptions.Item>
            <Descriptions.Item label="提取结果">
              {result.success ? (
                <Text strong className="extracted-value">
                  {result.extracted_value || '(空值)'}
                </Text>
              ) : (
                <Text type="danger">未能提取</Text>
              )}
            </Descriptions.Item>
          </Descriptions>

          {/* 安全警告 */}
          {result.security_warning && (
            <Alert
              message="安全警告"
              description={result.security_warning}
              type="warning"
              showIcon
              icon={<WarningOutlined />}
            />
          )}

          {/* 错误信息 */}
          {result.error && (
            <Alert
              message="错误信息"
              description={result.error}
              type="error"
              showIcon
            />
          )}

          {/* 匹配的 HTML */}
          {result.matched_html && (
            <Collapse>
              <Panel 
                header={
                  <Space>
                    <CodeOutlined />
                    <span>匹配的 HTML 元素</span>
                  </Space>
                } 
                key="html"
              >
                <pre className="matched-html">
                  {result.matched_html}
                </pre>
              </Panel>
            </Collapse>
          )}
        </Space>
      </div>
    );
  };

  return (
    <Card 
      className="scraper-debug-panel"
      title={
        <Space>
          <BugOutlined />
          <span>在线调试</span>
        </Space>
      }
      extra={
        <Button 
          type="primary" 
          onClick={handleDebug}
          loading={loading}
          icon={<BugOutlined />}
        >
          测试采集
        </Button>
      }
    >
      {renderResult()}
    </Card>
  );
};

export default ScraperDebugPanel;
