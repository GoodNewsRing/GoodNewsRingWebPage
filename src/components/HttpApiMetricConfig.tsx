import React, { useState, useEffect } from 'react';
import { Form, Input, Select, Radio, Typography, Card, Space } from 'antd';
import { ApiOutlined, SendOutlined, DownloadOutlined } from '@ant-design/icons';
import DurationInput from './DurationInput';
import KeyValueEditor from './KeyValueEditor';
import CurlImporter from './CurlImporter';
import './HttpApiMetricConfig.css';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

interface HttpApiMetricConfigProps {
  // 可以添加props如果需要
}

const HttpApiMetricConfig: React.FC<HttpApiMetricConfigProps> = () => {
  const [apiMode, setApiMode] = useState<string>('push');
  const [httpMethod, setHttpMethod] = useState<string>('POST');
  const form = Form.useFormInstance();

  // 监听表单中httpMethod字段的变化
  useEffect(() => {
    const currentHttpMethod = form.getFieldValue(['config', 'httpMethod']);
    if (currentHttpMethod && currentHttpMethod !== httpMethod) {
      setHttpMethod(currentHttpMethod);
    }
  }, [form, httpMethod]);

  // 处理curl导入
  const handleCurlImport = (curlData: any) => {
    // 自动填充表单字段
    const currentConfig = form.getFieldValue('config') || {};
    form.setFieldsValue({
      config: {
        ...currentConfig,
        apiUrl: curlData.url,
        method: curlData.method,
        headers: curlData.headers,
        requestBody: curlData.body || ''
      }
    });
  };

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
            name={['config', 'httpMethod']}
            label="HTTP方法"
            extra="选择推送数据时使用的HTTP方法"
            rules={[{ required: true, message: '请选择HTTP方法' }]}
            initialValue="POST"
          >
            <Radio.Group
              onChange={(e) => setHttpMethod(e.target.value)}
              size="large"
              value={httpMethod}
            >
              <Radio.Button value="POST">POST</Radio.Button>
              <Radio.Button value="GET">GET</Radio.Button>
            </Radio.Group>
          </Form.Item>

          {httpMethod === 'POST' && (
            <>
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
                label="字段JSON Path Selector"
                extra="推送数据中包含指标数值的JSON路径表达式，支持使用gjson语法"
                rules={[{ required: true, message: '请输入字段JSON路径选择器' }]}
              >
                <Input
                  placeholder="例如：value, data.count, result.metrics.total"
                  size="large"
                />
              </Form.Item>
            </>
          )}

          {httpMethod === 'GET' && (
            <Form.Item
              name={['config', 'valueParam']}
              label="数值参数名"
              extra="GET请求中包含指标数值的query string参数名称"
              rules={[{ required: true, message: '请输入数值参数名' }]}
            >
              <Input
                placeholder="例如：value, count, total"
                size="large"
              />
            </Form.Item>
          )}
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
          extra={
            <CurlImporter
              onImport={handleCurlImport}
              size="middle"
            />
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
            extra="设置HTTP请求头，支持多个键值对"
          >
            <KeyValueEditor
              placeholder={{
                key: '请输入请求头名称',
                value: '请输入请求头值'
              }}
              title="HTTP请求头"
              description="例如：Authorization、Content-Type等"
              size="large"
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
            extra="数据拉取的时间间隔，最低1秒，最长1年"
            rules={[
              { required: true, message: '请设置拉取频率' }
            ]}
          >
            <DurationInput
              placeholder="请输入拉取频率"
              size="large"
            />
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
