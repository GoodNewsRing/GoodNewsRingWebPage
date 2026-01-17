import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Tag, Alert, ColorPicker, message } from 'antd';
import { 
  SendOutlined,
  InfoCircleOutlined,
  LinkOutlined
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import './NotificationConfig.css';

const { TextArea } = Input;
const { Text, Link } = Typography;

interface DiscordConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

const DiscordConfig: React.FC<DiscordConfigProps> = ({ value = {}, onChange }) => {
  const { t } = useTranslation();
  const [testing, setTesting] = useState(false);

  const VARIABLE_PLACEHOLDERS = [
    { key: '{{metric_name}}', desc: t('discordConfig.variables.metricName') },
    { key: '{{old_value}}', desc: t('discordConfig.variables.oldValue') },
    { key: '{{new_value}}', desc: t('discordConfig.variables.newValue') },
    { key: '{{change}}', desc: t('discordConfig.variables.change') },
    { key: '{{change_percent}}', desc: t('discordConfig.variables.changePercent') },
    { key: '{{timestamp}}', desc: t('discordConfig.variables.timestamp') },
    { key: '{{product_name}}', desc: t('discordConfig.variables.productName') },
  ];

  const DEFAULT_MESSAGE = t('discordConfig.defaultMessage');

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
      message.error(t('discordConfig.enterWebhookUrl'));
      return;
    }

    setTesting(true);
    try {
      await api.post('/notifications/test', {
        type: 'discord',
        config: {
          webhook_url: value.webhookUrl,
          embed_title: value.embedTitle || t('discordConfig.embedTitlePlaceholder'),
          embed_color: value.embedColor || '#5865F2',
          message_template: value.messageTemplate || DEFAULT_MESSAGE,
        }
      });
      message.success(t('discordConfig.testSent'));
    } catch (err: any) {
      message.error(err.response?.data?.error || t('discordConfig.testFailed'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card 
      className="notification-config-card" 
      title={<><SendOutlined /> {t('discordConfig.title')}</>}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          message={t('discordConfig.howToGetWebhook')}
          description={
            <ol style={{ margin: 0, paddingLeft: 20 }}>
              <li>{t('discordConfig.step1')}</li>
              <li>{t('discordConfig.step2')}</li>
              <li>{t('discordConfig.step3')}</li>
            </ol>
          }
          type="info"
          showIcon
        />

        <Form.Item
          label={t('discordConfig.webhookUrl')}
          required
          help={t('discordConfig.webhookUrlHelp')}
        >
          <Input
            placeholder={t('discordConfig.webhookUrlPlaceholder')}
            value={value.webhookUrl}
            onChange={handleWebhookUrlChange}
            size="large"
            prefix={<LinkOutlined />}
          />
        </Form.Item>

        <Form.Item
          label={t('discordConfig.embedTitle')}
          help={t('discordConfig.embedTitleHelp')}
        >
          <Input
            placeholder={t('discordConfig.embedTitlePlaceholder')}
            value={value.embedTitle || t('discordConfig.embedTitlePlaceholder')}
            onChange={handleTitleChange}
            size="large"
          />
        </Form.Item>

        <Form.Item
          label={t('discordConfig.embedColor')}
          help={t('discordConfig.embedColorHelp')}
        >
          <Space>
            <ColorPicker
              value={value.embedColor || '#5865F2'}
              onChange={handleColorChange}
              showText
            />
            <Text type="secondary">{t('discordConfig.discordDefaultBlue')}</Text>
          </Space>
        </Form.Item>

        <Form.Item label={t('discordConfig.messageTemplate')}>
          <div className="variable-hints">
            <Text type="secondary">
              <InfoCircleOutlined /> {t('discordConfig.availableVariables')}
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
          {t('discordConfig.sendTest')}
        </Button>
      </Space>
    </Card>
  );
};

export default DiscordConfig;
