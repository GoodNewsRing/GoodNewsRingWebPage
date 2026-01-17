import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Tag, Alert, message } from 'antd';
import { 
  SendOutlined,
  InfoCircleOutlined,
  KeyOutlined,
  MessageOutlined
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import './NotificationConfig.css';

const { TextArea } = Input;
const { Text, Link } = Typography;

interface TelegramConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

const TelegramConfig: React.FC<TelegramConfigProps> = ({ value = {}, onChange }) => {
  const { t } = useTranslation();
  const [testing, setTesting] = useState(false);

  const VARIABLE_PLACEHOLDERS = [
    { key: '{{metric_name}}', desc: t('telegramConfig.variables.metricName') },
    { key: '{{old_value}}', desc: t('telegramConfig.variables.oldValue') },
    { key: '{{new_value}}', desc: t('telegramConfig.variables.newValue') },
    { key: '{{change}}', desc: t('telegramConfig.variables.change') },
    { key: '{{change_percent}}', desc: t('telegramConfig.variables.changePercent') },
    { key: '{{timestamp}}', desc: t('telegramConfig.variables.timestamp') },
    { key: '{{product_name}}', desc: t('telegramConfig.variables.productName') },
  ];

  const DEFAULT_MESSAGE = t('telegramConfig.defaultMessage');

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
      message.error(t('telegramConfig.enterBotToken'));
      return;
    }
    if (!value.chatId) {
      message.error(t('telegramConfig.enterChatId'));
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
      message.success(t('telegramConfig.testSent'));
    } catch (err: any) {
      message.error(err.response?.data?.error || t('telegramConfig.testFailed'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card 
      className="notification-config-card" 
      title={<><SendOutlined /> {t('telegramConfig.title')}</>}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          message={t('telegramConfig.howToGetTokenAndChatId')}
          description={
            <ol style={{ margin: 0, paddingLeft: 20 }}>
              <li>{t('telegramConfig.step1')} <Link href="https://t.me/BotFather" target="_blank">@BotFather</Link></li>
              <li>{t('telegramConfig.step2')}</li>
              <li>{t('telegramConfig.step3')} <Link href="https://t.me/userinfobot" target="_blank">@userinfobot</Link></li>
            </ol>
          }
          type="info"
          showIcon
        />

        <Form.Item
          label={t('telegramConfig.botToken')}
          required
          help={t('telegramConfig.botTokenHelp')}
        >
          <Input.Password
            placeholder={t('telegramConfig.botTokenPlaceholder')}
            value={value.botToken}
            onChange={handleBotTokenChange}
            size="large"
            prefix={<KeyOutlined />}
          />
        </Form.Item>

        <Form.Item
          label={t('telegramConfig.chatId')}
          required
          help={t('telegramConfig.chatIdHelp')}
        >
          <Input
            placeholder={t('telegramConfig.chatIdPlaceholder')}
            value={value.chatId}
            onChange={handleChatIdChange}
            size="large"
            prefix={<MessageOutlined />}
          />
        </Form.Item>

        <Form.Item label={t('telegramConfig.messageTemplate')}>
          <div className="variable-hints">
            <Text type="secondary"><InfoCircleOutlined /> {t('telegramConfig.availableVariables')}</Text>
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
          {t('telegramConfig.sendTest')}
        </Button>
      </Space>
    </Card>
  );
};

export default TelegramConfig;
