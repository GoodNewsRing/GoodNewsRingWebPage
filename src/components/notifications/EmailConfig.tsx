import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Tag, message } from 'antd';
import { 
  MailOutlined, 
  PlusOutlined,
  SendOutlined,
  InfoCircleOutlined
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import './NotificationConfig.css';

const { TextArea } = Input;
const { Text } = Typography;

interface EmailConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

const EmailConfig: React.FC<EmailConfigProps> = ({ value = {}, onChange }) => {
  const { t } = useTranslation();
  const [inputEmail, setInputEmail] = useState('');
  const [testing, setTesting] = useState(false);

  const VARIABLE_PLACEHOLDERS = [
    { key: '{{metric_name}}', desc: t('emailConfig.variables.metricName') },
    { key: '{{old_value}}', desc: t('emailConfig.variables.oldValue') },
    { key: '{{new_value}}', desc: t('emailConfig.variables.newValue') },
    { key: '{{change}}', desc: t('emailConfig.variables.change') },
    { key: '{{change_percent}}', desc: t('emailConfig.variables.changePercent') },
    { key: '{{timestamp}}', desc: t('emailConfig.variables.timestamp') },
    { key: '{{product_name}}', desc: t('emailConfig.variables.productName') },
  ];

  const DEFAULT_SUBJECT = t('emailConfig.defaultSubject');
  const DEFAULT_BODY = t('emailConfig.defaultBody');

  const recipients: string[] = value.recipients || [];

  const triggerChange = (changedValue: any) => {
    onChange?.({
      ...value,
      ...changedValue,
    });
  };

  const isValidEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const addRecipient = () => {
    const email = inputEmail.trim();
    if (!email) {
      message.warning(t('emailConfig.enterEmail'));
      return;
    }
    if (!isValidEmail(email)) {
      message.error(t('emailConfig.invalidEmail'));
      return;
    }
    if (recipients.includes(email)) {
      message.warning(t('emailConfig.emailExists'));
      return;
    }
    triggerChange({ recipients: [...recipients, email] });
    setInputEmail('');
  };

  const removeRecipient = (email: string) => {
    triggerChange({ recipients: recipients.filter(r => r !== email) });
  };

  const handleSubjectChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    triggerChange({ subjectTemplate: e.target.value });
  };

  const handleBodyChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    triggerChange({ bodyTemplate: e.target.value });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addRecipient();
    }
  };

  const handleTest = async () => {
    if (recipients.length === 0) {
      message.error(t('emailConfig.atLeastOneRecipient'));
      return;
    }

    setTesting(true);
    try {
      await api.post('/notifications/test', {
        type: 'email',
        config: {
          recipients: recipients,
          subject_template: value.subjectTemplate || DEFAULT_SUBJECT,
          body_template: value.bodyTemplate || DEFAULT_BODY,
        }
      });
      message.success(t('emailConfig.testSent'));
    } catch (err: any) {
      message.error(err.response?.data?.error || t('emailConfig.testFailed'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="notification-config-card" title={<><MailOutlined /> {t('emailConfig.title')}</>}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Form.Item
          label={t('emailConfig.recipients')}
          required
          help={t('emailConfig.recipientsHelp')}
        >
          <div className="recipient-list">
            {recipients.map(email => (
              <Tag
                key={email}
                className="recipient-tag"
                closable
                onClose={() => removeRecipient(email)}
              >
                <MailOutlined /> {email}
              </Tag>
            ))}
          </div>
          <Space.Compact style={{ width: '100%' }}>
            <Input
              placeholder={t('emailConfig.recipientPlaceholder')}
              value={inputEmail}
              onChange={(e) => setInputEmail(e.target.value)}
              onKeyPress={handleKeyPress}
              size="large"
              prefix={<MailOutlined />}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={addRecipient}
              size="large"
            >
              {t('emailConfig.addRecipient')}
            </Button>
          </Space.Compact>
        </Form.Item>

        <Form.Item label={t('emailConfig.subject')}>
          <Input
            value={value.subjectTemplate || DEFAULT_SUBJECT}
            onChange={handleSubjectChange}
            placeholder={DEFAULT_SUBJECT}
            size="large"
          />
        </Form.Item>

        <Form.Item label={t('emailConfig.body')}>
          <div className="variable-hints">
            <Text type="secondary"><InfoCircleOutlined /> {t('emailConfig.availableVariables')}</Text>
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
            value={value.bodyTemplate || DEFAULT_BODY}
            onChange={handleBodyChange}
            placeholder={DEFAULT_BODY}
          />
        </Form.Item>

        <Button
          type="primary"
          icon={<SendOutlined />}
          onClick={handleTest}
          loading={testing}
        >
          {t('emailConfig.sendTest')}
        </Button>
      </Space>
    </Card>
  );
};

export default EmailConfig;
