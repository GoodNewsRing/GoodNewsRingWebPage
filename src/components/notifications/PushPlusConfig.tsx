import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Alert, message } from 'antd';
import { WechatOutlined, SendOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { mergeNotificationForm } from '../../utils/notificationForm';
import './NotificationConfig.css';

const { Text, Link } = Typography;

interface PushPlusConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

/** PushPlus：推送到微信。填一个 Token 即可。 */
const PushPlusConfig: React.FC<PushPlusConfigProps> = ({ value = {}, onChange }) => {
  const { t } = useTranslation();
  const [testing, setTesting] = useState(false);

  const triggerChange = (changedValue: Record<string, unknown>) => {
    onChange?.(mergeNotificationForm(value, changedValue));
  };

  const handleTest = async () => {
    if (!value.token) {
      message.error(t('pushPlusConfig.enterToken'));
      return;
    }
    setTesting(true);
    try {
      await api.post('/notifications/test-config', {
        type: 'pushplus',
        config: {
          token: value.token,
          topic: value.topic || '',
          template: 'markdown',
        },
      });
      message.success(t('pushPlusConfig.testSent'));
    } catch (err: any) {
      message.error(err.response?.data?.error || t('pushPlusConfig.testFailed'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="notification-config-card" title={<><WechatOutlined /> {t('pushPlusConfig.title')}</>}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          type="info"
          showIcon
          icon={<InfoCircleOutlined />}
          message={
            <>
              {t('pushPlusConfig.howTo')}
              <Link href="https://www.pushplus.plus" target="_blank">{t('pushPlusConfig.siteLink')}</Link>
            </>
          }
        />
        <Form.Item label={t('pushPlusConfig.token')} required help={t('pushPlusConfig.tokenHelp')}>
          <Input.Password
            placeholder={t('pushPlusConfig.tokenPlaceholder')}
            value={value.token}
            onChange={(e) => triggerChange({ token: e.target.value })}
            size="large"
          />
        </Form.Item>
        <Form.Item label={t('pushPlusConfig.topicOptional')} help={t('pushPlusConfig.topicHelp')}>
          <Input
            placeholder={t('pushPlusConfig.topicPlaceholder')}
            value={value.topic}
            onChange={(e) => triggerChange({ topic: e.target.value })}
            size="large"
          />
        </Form.Item>
        <Button type="primary" icon={<SendOutlined />} onClick={handleTest} loading={testing}>
          {t('pushPlusConfig.sendTest')}
        </Button>
        <Text type="secondary">{t('pushPlusConfig.note')}</Text>
      </Space>
    </Card>
  );
};

export default PushPlusConfig;
