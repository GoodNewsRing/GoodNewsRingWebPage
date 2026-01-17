import React, { useState } from 'react';
import { Form, Input, Select, Button, Card, Space, Typography, Tag, Alert, Collapse, message } from 'antd';
import { 
  ApiOutlined, 
  PlusOutlined, 
  DeleteOutlined,
  SendOutlined,
  InfoCircleOutlined
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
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

const WebHookConfig: React.FC<WebHookConfigProps> = ({ value = {}, onChange }) => {
  const { t } = useTranslation();
  const [headers, setHeaders] = useState<Array<{ key: string; value: string }>>(
    value.headers ? Object.entries(value.headers).map(([k, v]) => ({ key: k, value: v as string })) : []
  );
  const [testing, setTesting] = useState(false);

  const VARIABLE_PLACEHOLDERS = [
    { key: '{{metric_name}}', desc: t('webhookConfig.variables.metricName') },
    { key: '{{old_value}}', desc: t('webhookConfig.variables.oldValue') },
    { key: '{{new_value}}', desc: t('webhookConfig.variables.newValue') },
    { key: '{{change}}', desc: t('webhookConfig.variables.change') },
    { key: '{{change_percent}}', desc: t('webhookConfig.variables.changePercent') },
    { key: '{{timestamp}}', desc: t('webhookConfig.variables.timestamp') },
    { key: '{{product_name}}', desc: t('webhookConfig.variables.productName') },
  ];

  const DEFAULT_BODY_TEMPLATE = t('webhookConfig.defaultBody');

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
      message.error(t('webhookConfig.enterWebhookUrl'));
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
      message.success(t('webhookConfig.testSuccess'));
    } catch (err: any) {
      message.error(err.response?.data?.error || t('webhookConfig.testFailed'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="notification-config-card" title={<><ApiOutlined /> {t('webhookConfig.title')}</>}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          message={t('webhookConfig.securityTip')}
          description={t('webhookConfig.securityTipContent')}
          type="info"
          showIcon
        />

        <Form.Item
          label={t('webhookConfig.webhookUrl')}
          required
          rules={[
            { required: true, message: t('webhookConfig.enterWebhookUrl') },
            { type: 'url', message: t('webhookConfig.invalidUrl') },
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
            placeholder={t('webhookConfig.webhookUrlPlaceholder')}
            value={value.url}
            onChange={handleUrlChange}
            size="large"
            prefix={<ApiOutlined />}
          />
        </Form.Item>

        <Form.Item label={t('webhookConfig.httpMethod')}>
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
          <Panel header={t('webhookConfig.customHeaders')} key="headers">
            <Space direction="vertical" style={{ width: '100%' }}>
              {headers.map((header, index) => (
                <Space key={index} style={{ width: '100%' }}>
                  <Input
                    placeholder={t('webhookConfig.headerName')}
                    value={header.key}
                    onChange={(e) => updateHeader(index, 'key', e.target.value)}
                    style={{ width: 200 }}
                  />
                  <Input
                    placeholder={t('webhookConfig.headerValue')}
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
                {t('webhookConfig.addHeader')}
              </Button>
            </Space>
          </Panel>
        </Collapse>

        <Form.Item label={t('webhookConfig.bodyTemplate')}>
          <div className="variable-hints">
            <Text type="secondary"><InfoCircleOutlined /> {t('webhookConfig.availableVariables')}</Text>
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
          {t('webhookConfig.sendTest')}
        </Button>
      </Space>
    </Card>
  );
};

export default WebHookConfig;
