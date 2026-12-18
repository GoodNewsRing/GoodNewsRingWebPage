import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Alert, message } from 'antd';
import { WechatOutlined, SendOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { mergeNotificationForm } from '../../utils/notificationForm';
import './NotificationConfig.css';

const { Text, Link } = Typography;

interface PushDeerConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

/** PushDeer：推送到微信/自建服务。填一个 PushKey 即可。 */
const PushDeerConfig: React.FC<PushDeerConfigProps> = ({ value = {}, onChange }) => {
  const { t } = useTranslation();
  const [testing, setTesting] = useState(false);

  const triggerChange = (changedValue: Record<string, unknown>) => {
    onChange?.(mergeNotificationForm(value, changedValue));
  };

  const handleTest = async () => {
    if (!value.pushKey) {
      message.error(t('pushDeerConfig.enterPushKey'));
      return;
    }
    setTesting(true);
    try {
      await api.post('/notifications/test-config', {
        type: 'pushdeer',
        config: {
          endpoint: value.endpoint || '',
          push_key: value.pushKey,
        },
      });
      message.success(t('pushDeerConfig.testSent'));
    } catch (err: any) {
      message.error(err.response?.data?.error || t('pushDeerConfig.testFailed'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="notification-config-card" title={<><WechatOutlined /> {t('pushDeerConfig.title')}</>}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          type="info"
          showIcon
          icon={<InfoCircleOutlined />}
          message={
            <>
              {t('pushDeerConfig.howTo')}
              <Link href="https://pushdeer.com" target="_blank">{t('pushDeerConfig.siteLink')}</Link>
            </>
          }
        />
        <Form.Item label={t('pushDeerConfig.pushKey')} required help={t('pushDeerConfig.pushKeyHelp')}>
          <Input.Password
            placeholder="PDUxxxxxxxx"
            value={value.pushKey}
            onChange={(e) => triggerChange({ pushKey: e.target.value })}
            size="large"
          />
        </Form.Item>
        <Form.Item label={t('pushDeerConfig.endpointOptional')} help={t('pushDeerConfig.endpointHelp')}>
          <Input
            placeholder="https://api2.pushdeer.com"
            value={value.endpoint}
            onChange={(e) => triggerChange({ endpoint: e.target.value })}
            size="large"
          />
        </Form.Item>
        <Button type="primary" icon={<SendOutlined />} onClick={handleTest} loading={testing}>
          {t('pushDeerConfig.sendTest')}
        </Button>
        <Text type="secondary">{t('pushDeerConfig.note')}</Text>
      </Space>
    </Card>
  );
};

export default PushDeerConfig;
