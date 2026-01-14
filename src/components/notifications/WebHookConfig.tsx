import React, { useState } from 'react';
import { Form, Input, Select, Button, Card, Space, Typography, Tag, Alert, Collapse, message } from 'antd';
import { 
  ApiOutlined, 
  PlusOutlined, 
  DeleteOutlined,
  SendOutlined,
  InfoCircleOutlined
} from '@ant-design/icons';
import api from '../../services/api';
import { validateWebhookUrl } from '../../utils/securityValidation';
import './NotificationConfig.css';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;
const { Panel } = Collapse;

interface WebHookConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

const VARIABLE_PLACEHOLDERS = [
  { key: '{{metric_name}}', desc: '指标名称' },
  { key: '{{old_value}}', desc: '旧值' },
  { key: '{{new_value}}', desc: '新值' },
  { key: '{{change}}', desc: '变化量' },
  { key: '{{change_percent}}', desc: '变化百分比' },
  { key: '{{timestamp}}', desc: '时间戳' },
  { key: '{{product_name}}', desc: '产品名称' },
];

const DEFAULT_BODY_TEMPLATE = `{
  "metric": "{{metric_name}}",
  "old_value": "{{old_value}}",
  "new_value": "{{new_value}}",
  "change": "{{change}}",
  "timestamp": "{{timestamp}}"
}`;

const WebHookConfig: React.FC<WebHookConfigProps> = ({ value = {}, onChange }) => {
  const [headers, setHeaders] = useState<Array<{ key: string; value: string }>>(
    value.headers ? Object.entries(value.headers).map(([k, v]) => ({ key: k, value: v as string })) : []
  );
  const [testing, setTesting] = useState(false);

  const triggerChange = (changedValue: any) => {
    onChange?.({
      ...value,
      ...changedValue,
    });
  };

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    triggerChange({ url: e.target.value });
  };

  const handleMethodChange = (method: string) => {
    triggerChange({ method });
  };

  const handleBodyTemplateChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    triggerChange({ bodyTemplate: e.target.value });
  };

  const addHeader = () => {
    const newHeaders = [...headers, { key: '', value: '' }];
    setHeaders(newHeaders);
    updateHeaders(newHeaders);
  };

  const removeHeader = (index: number) => {
    const newHeaders = headers.filter((_, i) => i !== index);
    setHeaders(newHeaders);
    updateHeaders(newHeaders);
  };

  const updateHeader = (index: number, field: 'key' | 'value', val: string) => {
    const newHeaders = [...headers];
    newHeaders[index][field] = val;
    setHeaders(newHeaders);
    updateHeaders(newHeaders);
  };

  const updateHeaders = (headerList: Array<{ key: string; value: string }>) => {
    const headersObj: Record<string, string> = {};
    headerList.forEach(h => {
      if (h.key) {
        headersObj[h.key] = h.value;
      }
    });
    triggerChange({ headers: headersObj });
  };

  const insertVariable = (variable: string) => {
    const textarea = document.querySelector('.webhook-body-template') as HTMLTextAreaElement;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const currentValue = value.bodyTemplate || DEFAULT_BODY_TEMPLATE;
      const newValue = currentValue.substring(0, start) + variable + currentValue.substring(end);
      triggerChange({ bodyTemplate: newValue });
    }
  };

  const handleTest = async () => {
    if (!value.url) {
      message.error('请先输入 WebHook URL');
      return;
    }

    setTesting(true);
    try {
      await api.post('/notifications/test', {
        type: 'webhook',
        config: {
          url: value.url,
          method: value.method || 'POST',
          headers: value.headers || {},
          body_template: value.bodyTemplate || DEFAULT_BODY_TEMPLATE,
        }
      });
      message.success('WebHook 测试成功！');
    } catch (err: any) {
      message.error(err.response?.data?.error || '测试失败');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="notification-config-card" title={<><ApiOutlined /> WebHook 配置</>}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          message="安全提示"
          description="WebHook URL 必须使用 HTTPS 协议，且不能指向内网地址。"
          type="info"
          showIcon
        />

        <Form.Item
          label="WebHook URL"
          required
          rules={[
            { required: true, message: '请输入 WebHook URL' },
            { type: 'url', message: '请输入有效的 URL' },
            {
              validator: (_, val) => {
                if (!val) return Promise.resolve();
                const result = validateWebhookUrl(val);
                if (!result.valid) {
                  return Promise.reject(result.error);
                }
                return Promise.resolve();
              }
            }
          ]}
        >
          <Input
            placeholder="https://your-server.com/webhook"
            value={value.url}
            onChange={handleUrlChange}
            size="large"
            prefix={<ApiOutlined />}
          />
        </Form.Item>

        <Form.Item label="HTTP 方法">
          <Select
            value={value.method || 'POST'}
            onChange={handleMethodChange}
            size="large"
            style={{ width: 150 }}
          >
            <Option value="POST">POST</Option>
            <Option value="GET">GET</Option>
          </Select>
        </Form.Item>

        <Collapse>
          <Panel header="自定义请求头 (可选)" key="headers">
            <Space direction="vertical" style={{ width: '100%' }}>
              {headers.map((header, index) => (
                <Space key={index} style={{ width: '100%' }}>
                  <Input
                    placeholder="Header 名称"
                    value={header.key}
                    onChange={(e) => updateHeader(index, 'key', e.target.value)}
                    style={{ width: 200 }}
                  />
                  <Input
                    placeholder="Header 值"
                    value={header.value}
                    onChange={(e) => updateHeader(index, 'value', e.target.value)}
                    style={{ width: 300 }}
                  />
                  <Button
                    icon={<DeleteOutlined />}
                    danger
                    onClick={() => removeHeader(index)}
                  />
                </Space>
              ))}
              <Button
                type="dashed"
                onClick={addHeader}
                icon={<PlusOutlined />}
                style={{ width: '100%' }}
              >
                添加请求头
              </Button>
            </Space>
          </Panel>
        </Collapse>

        <Form.Item label="请求体模板">
          <div className="variable-hints">
            <Text type="secondary"><InfoCircleOutlined /> 可用变量（点击插入）：</Text>
            <div className="variable-tags">
              {VARIABLE_PLACEHOLDERS.map(v => (
                <Tag
                  key={v.key}
                  className="variable-tag"
                  onClick={() => insertVariable(v.key)}
                >
                  {v.key} - {v.desc}
                </Tag>
              ))}
            </div>
          </div>
          <TextArea
            className="webhook-body-template"
            rows={8}
            value={value.bodyTemplate || DEFAULT_BODY_TEMPLATE}
            onChange={handleBodyTemplateChange}
            placeholder={DEFAULT_BODY_TEMPLATE}
          />
        </Form.Item>

        <Button
          type="primary"
          icon={<SendOutlined />}
          onClick={handleTest}
          loading={testing}
        >
          测试 WebHook
        </Button>
      </Space>
    </Card>
  );
};

export default WebHookConfig;
