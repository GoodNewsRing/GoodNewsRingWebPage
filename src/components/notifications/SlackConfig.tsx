import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Tag, Alert, message } from 'antd';
import { 
  SlackOutlined,
  SendOutlined,
  InfoCircleOutlined,
  LinkOutlined
} from '@ant-design/icons';
import api from '../../services/api';
import './NotificationConfig.css';

const { TextArea } = Input;
const { Text, Link } = Typography;

interface SlackConfigProps {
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

const DEFAULT_MESSAGE = `📊 *指标变化提醒*

*指标：* {{metric_name}}
*产品：* {{product_name}}

• 旧值：{{old_value}}
• 新值：{{new_value}}
• 变化：{{change}} ({{change_percent}}%)

_时间：{{timestamp}}_`;

const SlackConfig: React.FC<SlackConfigProps> = ({ value = {}, onChange }) => {
  const [testing, setTesting] = useState(false);

  const triggerChange = (changedValue: any) => {
    onChange?.({
      ...value,
      ...changedValue,
    });
  };

  const handleWebhookUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    triggerChange({ webhookUrl: e.target.value });
  };

  const handleMessageChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    triggerChange({ messageTemplate: e.target.value });
  };

  const handleTest = async () => {
    if (!value.webhookUrl) {
      message.error('请输入 Slack Webhook URL');
      return;
    }

    setTesting(true);
    try {
      await api.post('/notifications/test', {
        type: 'slack',
        config: {
          webhook_url: value.webhookUrl,
          message_template: value.messageTemplate || DEFAULT_MESSAGE,
        }
      });
      message.success('Slack 测试消息已发送！');
    } catch (err: any) {
      message.error(err.response?.data?.error || '测试失败');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card 
      className="notification-config-card" 
      title={<><SlackOutlined /> Slack 通知配置</>}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          message="如何获取 Slack Webhook URL"
          description={
            <ol style={{ margin: 0, paddingLeft: 20 }}>
              <li>访问 <Link href="https://api.slack.com/apps" target="_blank">Slack API</Link> 创建应用</li>
              <li>在应用设置中启用 "Incoming Webhooks"</li>
              <li>添加新的 Webhook 到工作区并选择频道</li>
              <li>复制生成的 Webhook URL</li>
            </ol>
          }
          type="info"
          showIcon
        />

        <Form.Item
          label="Webhook URL"
          required
          help="Slack Incoming Webhook URL"
        >
          <Input
            placeholder="https://hooks.slack.com/services/YOUR_WORKSPACE_ID/YOUR_CHANNEL_ID/YOUR_TOKEN"
            value={value.webhookUrl}
            onChange={handleWebhookUrlChange}
            size="large"
            prefix={<LinkOutlined />}
          />
        </Form.Item>

        <Form.Item label="消息模板">
          <div className="variable-hints">
            <Text type="secondary">
              <InfoCircleOutlined /> 可用变量（支持 <Link href="https://api.slack.com/reference/surfaces/formatting" target="_blank">Slack 格式</Link>）：
            </Text>
            <div className="variable-tags">
              {VARIABLE_PLACEHOLDERS.map(v => (
                <Tag key={v.key} className="variable-tag">
                  {v.key} - {v.desc}
                </Tag>
              ))}
            </div>
          </div>
          <TextArea
            rows={10}
            value={value.messageTemplate || DEFAULT_MESSAGE}
            onChange={handleMessageChange}
            placeholder={DEFAULT_MESSAGE}
          />
        </Form.Item>

        <Button
          type="primary"
          icon={<SendOutlined />}
          onClick={handleTest}
          loading={testing}
        >
          发送测试消息
        </Button>
      </Space>
    </Card>
  );
};

export default SlackConfig;
