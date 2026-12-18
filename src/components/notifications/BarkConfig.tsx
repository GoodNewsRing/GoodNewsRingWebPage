import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Alert, message } from 'antd';
import { MobileOutlined, SendOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { mergeNotificationForm } from '../../utils/notificationForm';
import './NotificationConfig.css';

const { Text, Link } = Typography;

interface BarkConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

/** Bark：iOS 推送到手机。填一个 Device Key 即可，Server 留空用官方服务。 */
const BarkConfig: React.FC<BarkConfigProps> = ({ value = {}, onChange }) => {
  const { t } = useTranslation();
  const [testing, setTesting] = useState(false);

  const triggerChange = (changedValue: Record<string, unknown>) => {
    onChange?.(mergeNotificationForm(value, changedValue));
  };

  const handleTest = async () => {
    if (!value.deviceKey) {
      message.error(t('barkConfig.enterDeviceKey'));
      return;
    }
    setTesting(true);
    try {
      await api.post('/notifications/test-config', {
        type: 'bark',
        config: {
          server: value.server || '',
          device_key: value.deviceKey,
          group: value.group || '',
        },
      });
      message.success(t('barkConfig.testSent'));
    } catch (err: any) {
      message.error(err.response?.data?.error || t('barkConfig.testFailed'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="notification-config-card" title={<><MobileOutlined /> {t('barkConfig.title')}</>}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Alert
          type="info"
          showIcon
          icon={<InfoCircleOutlined />}
          message={
            <>
              {t('barkConfig.howTo')}
              <Link href="https://bark.day.app" target="_blank">{t('barkConfig.appLink')}</Link>
            </>
          }
        />
        <Form.Item label={t('barkConfig.deviceKey')} required help={t('barkConfig.deviceKeyHelp')}>
          <Input
            placeholder={t('barkConfig.deviceKeyPlaceholder')}
            value={value.deviceKey}
            onChange={(e) => triggerChange({ deviceKey: e.target.value })}
            size="large"
          />
        </Form.Item>
        <Form.Item label={t('barkConfig.serverOptional')} help={t('barkConfig.serverHelp')}>
          <Input
            placeholder="https://api.day.app"
            value={value.server}
            onChange={(e) => triggerChange({ server: e.target.value })}
            size="large"
          />
        </Form.Item>
        <Form.Item label={t('barkConfig.groupOptional')}>
          <Input
            placeholder="goodnewsring"
            value={value.group}
            onChange={(e) => triggerChange({ group: e.target.value })}
            size="large"
          />
        </Form.Item>
        <Button type="primary" icon={<SendOutlined />} onClick={handleTest} loading={testing}>
          {t('barkConfig.sendTest')}
        </Button>
        <Text type="secondary">{t('barkConfig.note')}</Text>
      </Space>
    </Card>
  );
};

export default BarkConfig;
