import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Card, Space, Typography, Tag, Alert, message } from 'antd';
import { 
  BellOutlined,
  SendOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import './NotificationConfig.css';

const { Text } = Typography;

interface BrowserPushConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

type PermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

const BrowserPushConfig: React.FC<BrowserPushConfigProps> = ({ value = {}, onChange }) => {
  const { t } = useTranslation();
  const [permissionState, setPermissionState] = useState<PermissionState>('default');
  const [requesting, setRequesting] = useState(false);

  const VARIABLE_PLACEHOLDERS = [
    { key: '{{metric_name}}', desc: t('notifications.browserPush.variables.metricName') },
    { key: '{{old_value}}', desc: t('notifications.browserPush.variables.oldValue') },
    { key: '{{new_value}}', desc: t('notifications.browserPush.variables.newValue') },
    { key: '{{change}}', desc: t('notifications.browserPush.variables.change') },
    { key: '{{product_name}}', desc: t('notifications.browserPush.variables.productName') },
  ];

  const DEFAULT_TITLE = t('notifications.browserPush.defaultTitle');
  const DEFAULT_BODY = t('notifications.browserPush.defaultBody');

  useEffect(() => {
    checkPermission();
  }, []);

  const checkPermission = () => {
    if (!('Notification' in window)) {
      setPermissionState('unsupported');
      return;
    }
    setPermissionState(Notification.permission as PermissionState);
  };

  const triggerChange = (changedValue: any) => {
    onChange?.({
      ...value,
      ...changedValue,
    });
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    triggerChange({ titleTemplate: e.target.value });
  };

  const handleBodyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    triggerChange({ bodyTemplate: e.target.value });
  };

  const requestPermission = async () => {
    if (!('Notification' in window)) {
      message.error(t('notifications.browserPush.browserNotSupported'));
      return;
    }

    setRequesting(true);
    try {
      const permission = await Notification.requestPermission();
      setPermissionState(permission as PermissionState);
      
      if (permission === 'granted') {
        message.success(t('notifications.browserPush.permissionGranted'));
        triggerChange({ enabled: true });
      } else if (permission === 'denied') {
        message.warning(t('notifications.browserPush.permissionDenied'));
      }
    } catch (err) {
      message.error(t('notifications.browserPush.requestFailed'));
    } finally {
      setRequesting(false);
    }
  };

  const sendTestNotification = () => {
    if (permissionState !== 'granted') {
      message.error(t('notifications.browserPush.permissionRequired'));
      return;
    }

    const title = (value.titleTemplate || DEFAULT_TITLE)
      .replace('{{metric_name}}', t('notifications.browserPush.testMetric'))
      .replace('{{product_name}}', t('notifications.browserPush.testProduct'));
    
    const body = (value.bodyTemplate || DEFAULT_BODY)
      .replace('{{metric_name}}', t('notifications.browserPush.testMetric'))
      .replace('{{product_name}}', t('notifications.browserPush.testProduct'))
      .replace('{{old_value}}', '100')
      .replace('{{new_value}}', '150')
      .replace('{{change}}', '+50');

    new Notification(title, {
      body,
      icon: '/favicon.ico',
      tag: 'test-notification',
    });

    message.success(t('notifications.browserPush.testSent'));
  };

  const renderPermissionStatus = () => {
    switch (permissionState) {
      case 'granted':
        return (
          <Alert
            message={t('notifications.browserPush.status.granted.title')}
            description={t('notifications.browserPush.status.granted.description')}
            type="success"
            showIcon
            icon={<CheckCircleOutlined />}
          />
        );
      case 'denied':
        return (
          <Alert
            message={t('notifications.browserPush.status.denied.title')}
            description={t('notifications.browserPush.status.denied.description')}
            type="error"
            showIcon
            icon={<CloseCircleOutlined />}
          />
        );
      case 'unsupported':
        return (
          <Alert
            message={t('notifications.browserPush.status.unsupported.title')}
            description={t('notifications.browserPush.status.unsupported.description')}
            type="warning"
            showIcon
            icon={<ExclamationCircleOutlined />}
          />
        );
      default:
        return (
          <Alert
            message={t('notifications.browserPush.status.default.title')}
            description={t('notifications.browserPush.status.default.description')}
            type="info"
            showIcon
            action={
              <Button 
                type="primary" 
                size="small"
                onClick={requestPermission}
                loading={requesting}
              >
                {t('notifications.browserPush.status.default.grantButton')}
              </Button>
            }
          />
        );
    }
  };

  return (
    <Card 
      className="notification-config-card" 
      title={<><BellOutlined /> {t('notifications.browserPush.title')}</>}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        {renderPermissionStatus()}

        {permissionState !== 'unsupported' && (
          <>
            <Form.Item
              label={t('notifications.browserPush.notificationTitle')}
              help={t('notifications.browserPush.notificationTitleHelp')}
            >
              <Input
                placeholder={DEFAULT_TITLE}
                value={value.titleTemplate || DEFAULT_TITLE}
                onChange={handleTitleChange}
                size="large"
                disabled={permissionState === 'denied'}
              />
            </Form.Item>

            <Form.Item label={t('notifications.browserPush.notificationContent')}>
              <div className="variable-hints">
                <Text type="secondary"><InfoCircleOutlined /> {t('notifications.browserPush.availableVariables')}</Text>
                <div className="variable-tags">
                  {VARIABLE_PLACEHOLDERS.map(v => (
                    <Tag key={v.key} className="variable-tag">
                      {v.key} - {v.desc}
                    </Tag>
                  ))}
                </div>
              </div>
              <Input
                placeholder={DEFAULT_BODY}
                value={value.bodyTemplate || DEFAULT_BODY}
                onChange={handleBodyChange}
                size="large"
                disabled={permissionState === 'denied'}
              />
            </Form.Item>

            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={sendTestNotification}
              disabled={permissionState !== 'granted'}
            >
              {t('notifications.browserPush.sendTest')}
            </Button>
          </>
        )}
      </Space>
    </Card>
  );
};

export default BrowserPushConfig;
