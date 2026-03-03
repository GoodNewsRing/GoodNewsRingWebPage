import React, { useState, useEffect } from 'react';
import { Form, Input, Select, Radio, Typography, Card, Space } from 'antd';
import { ApiOutlined, SendOutlined, DownloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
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
  const { i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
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
        requestBody: curlData.body || '',
      },
    });
  };

  return (
    <div className="http-api-metric-config">
      <div className="config-header">
        <ApiOutlined className="config-icon" />
        <Text strong>{l('HTTP API 配置', 'HTTP API Configuration')}</Text>
      </div>

      <Form.Item
        name={['config', 'mode']}
        label={l('API 模式', 'API Mode')}
        rules={[{ required: true, message: l('请选择API模式', 'Please select API mode') }]}
        initialValue="push"
      >
        <Radio.Group onChange={(e) => setApiMode(e.target.value)} size="large">
          <Radio.Button value="push">
            <SendOutlined /> {l('推送模式', 'Push Mode')}
          </Radio.Button>
          <Radio.Button value="pull">
            <DownloadOutlined /> {l('拉取模式', 'Pull Mode')}
          </Radio.Button>
        </Radio.Group>
      </Form.Item>

      {apiMode === 'push' && (
        <Card
          title={(
            <Space>
              <SendOutlined />
              <span>{l('推送模式配置', 'Push Mode Settings')}</span>
            </Space>
          )}
          className="mode-config-card"
        >
          <Form.Item
            name={['config', 'webhookUrl']}
            label="Webhook URL"
            extra={l('系统将自动生成一个唯一的Webhook URL供您推送数据', 'A unique webhook URL will be generated automatically for data push')}
          >
            <Input
              placeholder={l('将在创建后自动生成', 'Will be generated after creation')}
              size="large"
              disabled
              prefix={<ApiOutlined />}
            />
          </Form.Item>

          <Form.Item
            name={['config', 'authToken']}
            label={l('认证令牌', 'Auth Token')}
            extra={l('用于验证推送请求的安全令牌，将在创建后自动生成', 'Security token for validating push requests, auto-generated after creation')}
          >
            <Input.Password
              placeholder={l('将在创建后自动生成', 'Will be generated after creation')}
              size="large"
              disabled
            />
          </Form.Item>

          <Form.Item
            name={['config', 'httpMethod']}
            label={l('HTTP方法', 'HTTP Method')}
            extra={l('选择推送数据时使用的HTTP方法', 'Choose HTTP method for pushing data')}
            rules={[{ required: true, message: l('请选择HTTP方法', 'Please select HTTP method') }]}
            initialValue="POST"
          >
            <Radio.Group onChange={(e) => setHttpMethod(e.target.value)} size="large" value={httpMethod}>
              <Radio.Button value="POST">POST</Radio.Button>
              <Radio.Button value="GET">GET</Radio.Button>
            </Radio.Group>
          </Form.Item>

          {httpMethod === 'POST' && (
            <>
              <Form.Item
                name={['config', 'dataFormat']}
                label={l('数据格式', 'Data Format')}
                extra={l('推送数据时使用的格式', 'Data format used when pushing')}
              >
                <Select placeholder={l('选择数据格式', 'Select data format')} size="large" defaultValue="json">
                  <Option value="json">JSON</Option>
                  <Option value="form">Form Data</Option>
                  <Option value="xml">XML</Option>
                </Select>
              </Form.Item>

              <Form.Item
                name={['config', 'valueField']}
                label={l('字段JSON Path Selector', 'Value JSON Path Selector')}
                extra={l('推送数据中包含指标数值的JSON路径表达式，支持使用gjson语法', 'JSON path expression of metric value in payload (gjson syntax supported)')}
                rules={[{ required: true, message: l('请输入字段JSON路径选择器', 'Please enter value JSON path selector') }]}
              >
                <Input
                  placeholder={l('例如：value, data.count, result.metrics.total', 'e.g. value, data.count, result.metrics.total')}
                  size="large"
                />
              </Form.Item>
            </>
          )}

          {httpMethod === 'GET' && (
            <Form.Item
              name={['config', 'valueParam']}
              label={l('数值参数名', 'Value Query Parameter')}
              extra={l('GET请求中包含指标数值的query string参数名称', 'Query parameter name carrying metric value in GET request')}
              rules={[{ required: true, message: l('请输入数值参数名', 'Please enter value query parameter') }]}
            >
              <Input
                placeholder={l('例如：value, count, total', 'e.g. value, count, total')}
                size="large"
              />
            </Form.Item>
          )}
        </Card>
      )}

      {apiMode === 'pull' && (
        <Card
          title={(
            <Space>
              <DownloadOutlined />
              <span>{l('拉取模式配置', 'Pull Mode Settings')}</span>
            </Space>
          )}
          extra={(
            <CurlImporter
              onImport={handleCurlImport}
              size="middle"
            />
          )}
          className="mode-config-card"
        >
          <Form.Item
            name={['config', 'apiUrl']}
            label={l('API 地址', 'API URL')}
            rules={[
              { required: true, message: l('请输入API地址', 'Please enter API URL') },
              { type: 'url', message: l('请输入有效的URL地址', 'Please enter a valid URL') },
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
            label={l('请求方法', 'Request Method')}
          >
            <Select placeholder={l('选择请求方法', 'Select request method')} size="large" defaultValue="GET">
              <Option value="GET">GET</Option>
              <Option value="POST">POST</Option>
              <Option value="PUT">PUT</Option>
              <Option value="PATCH">PATCH</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name={['config', 'headers']}
            label={l('请求头 (可选)', 'Headers (Optional)')}
            extra={l('设置HTTP请求头，支持多个键值对', 'Set HTTP headers with multiple key-value pairs')}
          >
            <KeyValueEditor
              placeholder={{
                key: l('请输入请求头名称', 'Header name'),
                value: l('请输入请求头值', 'Header value'),
              }}
              title={l('HTTP请求头', 'HTTP Headers')}
              description={l('例如：Authorization、Content-Type等', 'e.g. Authorization, Content-Type')}
              size="large"
            />
          </Form.Item>

          <Form.Item
            name={['config', 'requestBody']}
            label={l('请求体 (可选)', 'Request Body (Optional)')}
            extra={l('POST/PUT请求的请求体内容', 'Request body for POST/PUT')}
          >
            <TextArea
              rows={3}
              placeholder='{"query": "SELECT COUNT(*) FROM users"}'
            />
          </Form.Item>

          <Form.Item
            name={['config', 'responseValuePath']}
            label={l('响应数值路径', 'Response Value Path')}
            rules={[{ required: true, message: l('请输入响应数值的JSON路径', 'Please enter JSON path for response value') }]}
            extra={l('使用点号分隔的JSON路径，例如：data.count 或 result.metrics.total', 'Dot-separated JSON path, e.g. data.count or result.metrics.total')}
          >
            <Input
              placeholder="data.count"
              size="large"
            />
          </Form.Item>

          <Form.Item
            name={['config', 'pullInterval']}
            label={l('拉取频率', 'Pull Interval')}
            extra={l('数据拉取的时间间隔，最低1秒，最长1年', 'Data pull interval, minimum 1 second and maximum 1 year')}
            rules={[{ required: true, message: l('请设置拉取频率', 'Please set pull interval') }]}
          >
            <DurationInput
              placeholder={l('请输入拉取频率', 'Please enter pull interval')}
              size="large"
            />
          </Form.Item>
        </Card>
      )}

      <Form.Item
        name={['config', 'timeout']}
        label={l('超时时间 (秒)', 'Timeout (seconds)')}
        extra={l('API请求的超时时间', 'Timeout for API requests')}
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
        label={l('配置说明 (可选)', 'Description (Optional)')}
        extra={l('描述这个API配置的用途或注意事项', 'Describe this API config usage or notes')}
      >
        <TextArea
          rows={2}
          placeholder={l('例如：从用户管理系统获取活跃用户数', 'e.g. Fetch active users from user management system')}
          maxLength={200}
          showCount
        />
      </Form.Item>
    </div>
  );
};

export default HttpApiMetricConfig;
