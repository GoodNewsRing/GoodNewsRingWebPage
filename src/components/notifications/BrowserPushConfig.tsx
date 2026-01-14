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
import './NotificationConfig.css';

const { Text } = Typography;

interface BrowserPushConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

const VARIABLE_PLACEHOLDERS = [
  { key: '{{metric_name}}', desc: '指标名称' },
  { key: '{{old_value}}', desc: '旧值' },
  { key: '{{new_value}}', desc: '新值' },
  { key: '{{change}}', desc: '变化量' },
  { key: '{{product_name}}', desc: '产品名称' },
];

const DEFAULT_TITLE = '{{metric_name}} 发生变化';
const DEFAULT_BODY = '{{product_name}}: {{old_value}} → {{new_value}} ({{change}})';

type PermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

const BrowserPushConfig: React.FC<BrowserPushConfigProps> = ({ value = {}, onChange }) => {
  const [permissionState, setPermissionState] = useState<PermissionState>('default');
  const [requesting, setRequesting] = useState(false);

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
      message.error('您的浏览器不支持通知功能');
      return;
    }

    setRequesting(true);
    try {
      const permission = await Notification.requestPermission();
      setPermissionState(permission as PermissionState);
      
      if (permission === 'granted') {
        message.success('通知权限已授予');
        triggerChange({ enabled: true });
      } else if (permission === 'denied') {
        message.warning('通知权限被拒绝，请在浏览器设置中手动开启');
      }
    } catch (err) {
      message.error('请求权限失败');
    } finally {
      setRequesting(false);
    }
  };

  const sendTestNotification = () => {
    if (permissionState !== 'granted') {
      message.error('请先授予通知权限');
      return;
    }

    const title = (value.titleTemplate || DEFAULT_TITLE)
      .replace('{{metric_name}}', '测试指标')
      .replace('{{product_name}}', '测试产品');
    
    const body = (value.bodyTemplate || DEFAULT_BODY)
      .replace('{{metric_name}}', '测试指标')
      .replace('{{product_name}}', '测试产品')
      .replace('{{old_value}}', '100')
      .replace('{{new_value}}', '150')
      .replace('{{change}}', '+50');

    new Notification(title, {
      body,
      icon: '/favicon.ico',
      tag: 'test-notification',
    });

    message.success('测试通知已发送');
  };

  const renderPermissionStatus = () => {
    switch (permissionState) {
      case 'granted':
        return (
          <Alert
            message="通知权限已授予"
            description="您可以接收浏览器推送通知"
            type="success"
            showIcon
            icon={<CheckCircleOutlined />}
          />
        );
      case 'denied':
        return (
          <Alert
            message="通知权限被拒绝"
            description="请在浏览器设置中手动开启通知权限：设置 → 隐私和安全 → 网站设置 → 通知"
            type="error"
            showIcon
            icon={<CloseCircleOutlined />}
          />
        );
      case 'unsupported':
        return (
          <Alert
            message="浏览器不支持"
            description="您的浏览器不支持 Web 通知功能，请使用 Chrome、Firefox 或 Edge 等现代浏览器"
            type="warning"
            showIcon
            icon={<ExclamationCircleOutlined />}
          />
        );
      default:
        return (
          <Alert
            message="需要授权"
            description="点击下方按钮授予通知权限，以便接收浏览器推送通知"
            type="info"
            showIcon
            action={
              <Button 
                type="primary" 
                size="small"
                onClick={requestPermission}
                loading={requesting}
              >
                授予权限
              </Button>
            }
          />
        );
    }
  };

  return (
    <Card 
      className="notification-config-card" 
      title={<><BellOutlined /> 浏览器推送通知配置</>}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        {renderPermissionStatus()}

        {permissionState !== 'unsupported' && (
          <>
            <Form.Item
              label="通知标题"
              help="浏览器通知的标题"
            >
              <Input
                placeholder={DEFAULT_TITLE}
                value={value.titleTemplate || DEFAULT_TITLE}
                onChange={handleTitleChange}
                size="large"
                disabled={permissionState === 'denied'}
              />
            </Form.Item>

            <Form.Item label="通知内容">
              <div className="variable-hints">
                <Text type="secondary"><InfoCircleOutlined /> 可用变量：</Text>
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
              发送测试通知
            </Button>
          </>
        )}
      </Space>
    </Card>
  );
};

export default BrowserPushConfig;
