import React, { useState } from 'react';
import { Form, Input, Select, Radio, Typography, Card, Space } from 'antd';
import { ApiOutlined, SendOutlined, DownloadOutlined } from '@ant-design/icons';
import './HttpApiMetricConfig.css';

const { TextArea } = Input;
const { Option } = Select;
const { Text, Title } = Typography;

interface HttpApiMetricConfigProps {
  // 可以添加props如果需要
}

const HttpApiMetricConfig: React.FC<HttpApiMetricConfigProps> = () => {
  const [apiMode, setApiMode] = useState<string>('push');

  return (
    <div className="http-api-metric-config">
      <div className="config-header">
        <ApiOutlined className="config-icon" />
        <Text strong>HTTP API 配置</Text>
      </div>

      <Form.Item
        name={['config', 'mode']}
        label="API 模式"
        rules={[{ required: true, message: '请选择API模式' }]}
        initialValue="push"
      >
        <Radio.Group onChange={(e) => setApiMode(e.target.value)} size="large">
          <Radio.Button value="push">
            <SendOutlined /> 推送模式
          </Radio.Button>
          <Radio.Button value="pull">
            <DownloadOutlined /> 拉取模式
          </Radio.Button>
        </Radio.Group>
      </Form.Item>

      {apiMode === 'push' && (
        <Card 
          title={
            <Space>
              <SendOutlined />
              <span>推送模式配置</span>
            </Space>
          }
          className="mode-config-card"
        >
          <Form.Item
            name={['config', 'webhookUrl']}
            label="Webhook URL"
            extra="系统将自动生成一个唯一的Webhook URL供您推送数据"
          >
            <Input
              placeholder="将在创建后自动生成"
              size="large"
              disabled
              prefix={<ApiOutlined />}
            />
          </Form.Item>

          <Form.Item
            name={['config', 'authToken']}
            label="认证令牌"
            extra="用于验证推送请求的安全令牌，将在创建后自动生成"
          >
            <Input.Password
              placeholder="将在创建后自动生成"
              size="large"
              disabled
            />
          </Form.Item>

          <Form.Item
            name={['config', 'dataFormat']}
            label="数据格式"
            extra="推送数据时使用的格式"
          >
            <Select placeholder="选择数据格式" size="large" defaultValue="json">
              <Option value="json">JSON</Option>
              <Option value="form">Form Data</Option>
              <Option value="xml">XML</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name={['config', 'valueField']}
            label="数值字段名"
            extra="推送数据中包含指标数值的字段名"
            rules={[{ required: true, message: '请输入数值字段名' }]}
          >
            <Input
              placeholder="例如：value, count, number"
              size="large"
            />
          </Form.Item>
        </Card>
      )}

      {apiMode === 'pull' && (
        <Card 
          title={
            <Space>
              <DownloadOutlined />
              <span>拉取模式配置</span>
            </Space>
          }
          className="mode-config-card"
        >
          <Form.Item
            name={['config', 'apiUrl']}
            label="API 地址"
            rules={[
              { required: true, message: '请输入API地址' },
              { type: 'url', message: '请输入有效的URL地址' }
            ]}
          >
            <Input
              placeholder="https://api.example.com/metrics"
              size="large"
              prefix={<ApiOutlined />}
            />
          </Form.Item>

          <Form.Item
            name={['config', 'method']}
            label="请求方法"
          >
            <Select placeholder="选择请求方法" size="large" defaultValue="GET">
              <Option value="GET">GET</Option>
              <Option value="POST">POST</Option>
              <Option value="PUT">PUT</Option>
              <Option value="PATCH">PATCH</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name={['config', 'headers']}
            label="请求头 (可选)"
            extra='JSON格式的请求头，例如：{"Authorization": "Bearer token"}'
          >
            <TextArea
              rows={3}
              placeholder='{"Content-Type": "application/json", "Authorization": "Bearer your-token"}'
            />
          </Form.Item>

          <Form.Item
            name={['config', 'requestBody']}
            label="请求体 (可选)"
            extra="POST/PUT请求的请求体内容"
          >
            <TextArea
              rows={3}
              placeholder='{"query": "SELECT COUNT(*) FROM users"}'
            />
          </Form.Item>

          <Form.Item
            name={['config', 'responseValuePath']}
            label="响应数值路径"
            rules={[{ required: true, message: '请输入响应数值的JSON路径' }]}
            extra="使用点号分隔的JSON路径，例如：data.count 或 result.metrics.total"
          >
            <Input
              placeholder="data.count"
              size="large"
            />
          </Form.Item>

          <Form.Item
            name={['config', 'pullInterval']}
            label="拉取频率"
            extra="数据拉取的时间间隔"
          >
            <Select placeholder="选择拉取频率" size="large" defaultValue="hourly">
              <Option value="minute">每分钟</Option>
              <Option value="hourly">每小时</Option>
              <Option value="daily">每天</Option>
              <Option value="weekly">每周</Option>
            </Select>
          </Form.Item>
        </Card>
      )}

      <Form.Item
        name={['config', 'timeout']}
        label="超时时间 (秒)"
        extra="API请求的超时时间"
      >
        <Input
          type="number"
          placeholder="30"
          size="large"
          min={1}
          max={300}
        />
      </Form.Item>

      <Form.Item
        name={['config', 'description']}
        label="配置说明 (可选)"
        extra="描述这个API配置的用途或注意事项"
      >
        <TextArea
          rows={2}
          placeholder="例如：从用户管理系统获取活跃用户数"
          maxLength={200}
          showCount
        />
      </Form.Item>
    </div>
  );
};

export default HttpApiMetricConfig;
