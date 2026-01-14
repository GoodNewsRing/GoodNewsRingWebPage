import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Tag, Alert, ColorPicker, message } from 'antd';
import { 
  SendOutlined,
  InfoCircleOutlined,
  LinkOutlined
} from '@ant-design/icons';
import api from '../../services/api';
import './NotificationConfig.css';

const { TextArea } = Input;
const { Text, Link } = Typography;

interface DiscordConfigProps {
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

const DEFAULT_MESSAGE = `📊 **指标变化提醒**

**指标：** {{metric_name}}
**产品：** {{product_name}}

• 旧值：{{old_value}}
• 新值：{{new_value}}
• 变化：{{change}} ({{change_percent}}%)

*时间：{{timestamp}}*`;

const DiscordConfig: React.FC<DiscordConfigProps> = ({ value = {}, onChange }) => {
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

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    triggerChange({ embedTitle: e.target.value });
  };

  const handleColorChange = (color: any) => {
    const hexColor = typeof color === 'string' ? color : color.toHexString();
    triggerChange({ embedColor: hexColor });
  };

  const handleMessageChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    triggerChange({ messageTemplate: e.target.value });
  };

  const handleTest = async () => {
    if (!value.webhookUrl) {
      message.error('请输入 Discord Webhook URL');
      return;
    }

    setTesting(true);
    try {
      await api.post('/notifications/test', {
        type: 'discord',
        config: {
          webhook_url: value.webhookUrl,
          embed_title: value.embedTitle || '指标变化提醒',
          embed_color: value.embedColor || '#5865F2',
          message_template: value.messageTemplate || DEFAULT_MESSAGE,
        }
      });
      message.success('Discord 测试消息已发送！');
    } catch (err: any) {
      message.error(err.response?.data?.error || '测试失败');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card 
      className="notification-config-card" 
      title={<><SendOutlined /> Discord 通知配置</>}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          message="如何获取 Discord Webhook URL"
          description={
            <ol style={{ margin: 0, paddingLeft: 20 }}>
              <li>在 Discord 服务器中，右键点击目标频道</li>
              <li>选择 "编辑频道" → "整合" → "Webhooks"</li>
              <li>点击 "新建 Webhook" 并复制 Webhook URL</li>
            </ol>
          }
          type="info"
          showIcon
        />

        <Form.Item
          label="Webhook URL"
          required
          help="Discord 频道的 Webhook URL"
        >
          <Input
            placeholder="https://discord.com/api/webhooks/..."
            value={value.webhookUrl}
            onChange={handleWebhookUrlChange}
            size="large"
            prefix={<LinkOutlined />}
          />
        </Form.Item>

        <Form.Item
          label="Embed 标题"
          help="消息嵌入块的标题"
        >
          <Input
            placeholder="指标变化提醒"
            value={value.embedTitle || '指标变化提醒'}
            onChange={handleTitleChange}
            size="large"
          />
        </Form.Item>

        <Form.Item
          label="Embed 颜色"
          help="消息嵌入块左侧的颜色条"
        >
          <Space>
            <ColorPicker
              value={value.embedColor || '#5865F2'}
              onChange={handleColorChange}
              showText
            />
            <Text type="secondary">Discord 默认蓝色: #5865F2</Text>
          </Space>
        </Form.Item>

        <Form.Item label="消息模板">
          <div className="variable-hints">
            <Text type="secondary">
              <InfoCircleOutlined /> 可用变量（支持 <Link href="https://support.discord.com/hc/en-us/articles/210298617" target="_blank">Discord Markdown</Link>）：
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

export default DiscordConfig;
