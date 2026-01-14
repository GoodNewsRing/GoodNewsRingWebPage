import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Tag, Alert, message } from 'antd';
import { 
  SendOutlined,
  InfoCircleOutlined,
  KeyOutlined,
  MessageOutlined
} from '@ant-design/icons';
import api from '../../services/api';
import './NotificationConfig.css';

const { TextArea } = Input;
const { Text, Link } = Typography;

interface TelegramConfigProps {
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

📌 指标：{{metric_name}}
📦 产品：{{product_name}}

📉 旧值：{{old_value}}
📈 新值：{{new_value}}
📊 变化：{{change}} ({{change_percent}}%)

⏰ 时间：{{timestamp}}`;

const TelegramConfig: React.FC<TelegramConfigProps> = ({ value = {}, onChange }) => {
  const [testing, setTesting] = useState(false);

  const triggerChange = (changedValue: any) => {
    onChange?.({
      ...value,
      ...changedValue,
    });
  };

  const handleBotTokenChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    triggerChange({ botToken: e.target.value });
  };

  const handleChatIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    triggerChange({ chatId: e.target.value });
  };

  const handleMessageChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    triggerChange({ messageTemplate: e.target.value });
  };

  const handleTest = async () => {
    if (!value.botToken) {
      message.error('请输入 Bot Token');
      return;
    }
    if (!value.chatId) {
      message.error('请输入 Chat ID');
      return;
    }

    setTesting(true);
    try {
      await api.post('/notifications/test', {
        type: 'telegram',
        config: {
          bot_token: value.botToken,
          chat_id: value.chatId,
          message_template: value.messageTemplate || DEFAULT_MESSAGE,
        }
      });
      message.success('Telegram 测试消息已发送！');
    } catch (err: any) {
      message.error(err.response?.data?.error || '测试失败');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card 
      className="notification-config-card" 
      title={<><SendOutlined /> Telegram 通知配置</>}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          message="如何获取 Bot Token 和 Chat ID"
          description={
            <ol style={{ margin: 0, paddingLeft: 20 }}>
              <li>在 Telegram 中搜索 <Link href="https://t.me/BotFather" target="_blank">@BotFather</Link> 创建机器人获取 Bot Token</li>
              <li>将机器人添加到群组或与机器人私聊</li>
              <li>搜索 <Link href="https://t.me/userinfobot" target="_blank">@userinfobot</Link> 获取您的 Chat ID</li>
            </ol>
          }
          type="info"
          showIcon
        />

        <Form.Item
          label="Bot Token"
          required
          help="从 @BotFather 获取的机器人令牌"
        >
          <Input.Password
            placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
            value={value.botToken}
            onChange={handleBotTokenChange}
            size="large"
            prefix={<KeyOutlined />}
          />
        </Form.Item>

        <Form.Item
          label="Chat ID"
          required
          help="接收消息的用户或群组 ID"
        >
          <Input
            placeholder="-1001234567890 或 123456789"
            value={value.chatId}
            onChange={handleChatIdChange}
            size="large"
            prefix={<MessageOutlined />}
          />
        </Form.Item>

        <Form.Item label="消息模板">
          <div className="variable-hints">
            <Text type="secondary"><InfoCircleOutlined /> 可用变量（支持 Markdown 格式）：</Text>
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

export default TelegramConfig;
