import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Tag, Alert, message } from 'antd';
import { 
  SlackOutlined,
  SendOutlined,
  InfoCircleOutlined,
  LinkOutlined
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import './NotificationConfig.css';

const { TextArea } = Input;
const { Text, Link } = Typography;

interface SlackConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

const SlackConfig: React.FC<SlackConfigProps> = ({ value = {}, onChange }) => {
  const { t } = useTranslation();
  const [testing, setTesting] = useState(false);

  const VARIABLE_PLACEHOLDERS = [
    { key: '{{metric_name}}', desc: t('slackConfig.variables.metricName') },
    { key: '{{old_value}}', desc: t('slackConfig.variables.oldValue') },
    { key: '{{new_value}}', desc: t('slackConfig.variables.newValue') },
    { key: '{{change}}', desc: t('slackConfig.variables.change') },
    { key: '{{change_percent}}', desc: t('slackConfig.variables.changePercent') },
    { key: '{{timestamp}}', desc: t('slackConfig.variables.timestamp') },
    { key: '{{product_name}}', desc: t('slackConfig.variables.productName') },
  ];

  const DEFAULT_MESSAGE = t('slackConfig.defaultMessage');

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
      message.error(t('slackConfig.enterWebhookUrl'));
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
      message.success(t('slackConfig.testSent'));
    } catch (err: any) {
      message.error(err.response?.data?.error || t('slackConfig.testFailed'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card 
      className="notification-config-card" 
      title={<><SlackOutlined /> {t('slackConfig.title')}</>}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          message={t('slackConfig.howToGetWebhook')}
          description={
            <ol style={{ margin: 0, paddingLeft: 20 }}>
              <li>{t('slackConfig.step1')} <Link href="https://api.slack.com/apps" target="_blank">Slack API</Link></li>
              <li>{t('slackConfig.step2')}</li>
              <li>{t('slackConfig.step3')}</li>
              <li>{t('slackConfig.step4')}</li>
            </ol>
          }
          type="info"
          showIcon
        />

        <Form.Item
          label={t('slackConfig.webhookUrl')}
          required
          help={t('slackConfig.webhookUrlHelp')}
        >
          <Input
            placeholder={t('slackConfig.webhookUrlPlaceholder')}
            value={value.webhookUrl}
            onChange={handleWebhookUrlChange}
            size="large"
            prefix={<LinkOutlined />}
          />
        </Form.Item>

        <Form.Item label={t('slackConfig.messageTemplate')}>
          <div className="variable-hints">
            <Text type="secondary">
              <InfoCircleOutlined /> {t('slackConfig.availableVariables')}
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
          {t('slackConfig.sendTest')}
        </Button>
      </Space>
    </Card>
  );
};

export default SlackConfig;
