import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Alert, message } from 'antd';
import { InfoCircleOutlined, SendOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { mergeNotificationForm } from '../../utils/notificationForm';
import './NotificationConfig.css';

const { Text, Link } = Typography;

/**
 * 通用渠道配置组件工厂。
 *
 * 2026-12-14 扩展的 9 个渠道（ntfy / Pushover / Gotify / WxPusher /
 * 企业微信应用消息 / Google Chat / Teams / Mattermost / Rocket.Chat）
 * 都是「一组字段 + 一条测试按钮」，逐个头文件写会大量重复。
 * 这份工厂把「字段声明 → 表单 → 测试发送」统一起来：
 * 每个渠道只需要在 channelSpecs.ts 里声明字段与 wire 映射。
 */

export interface ChannelField {
  /** 表单里用的 camelCase 键 */
  key: string;
  /** 提交给后端的 snake_case 键 */
  wire: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  secret?: boolean;
  type?: 'text' | 'textarea';
  help?: string;
}

export interface ChannelSpec {
  type: string;
  /** i18n 命名空间，用于 title / howTo / testSent / testFailed */
  i18n: string;
  icon: React.ReactNode;
  fields: ChannelField[];
  docUrl?: string;
  /** 额外固定字段（例如 contentType: 3） */
  fixed?: Record<string, unknown>;
  /** 特殊字段转换（例如 uids 逗号分隔 → 数组） */
  transform?: (raw: Record<string, unknown>) => Record<string, unknown>;
}

export function createChannelConfig(spec: ChannelSpec) {
  const ChannelConfig: React.FC<{ value?: any; onChange?: (value: any) => void }> = ({
    value = {},
    onChange,
  }) => {
    const { t } = useTranslation();
    const [testing, setTesting] = useState(false);

    const triggerChange = (changedValue: Record<string, unknown>) => {
      onChange?.(mergeNotificationForm(value, changedValue));
    };

    const requiredField = spec.fields.find((f) => f.required);

    const handleTest = async () => {
      for (const field of spec.fields) {
        if (field.required && !value[field.key]) {
          message.error(t('channelCommon.fieldRequired', { field: field.label }));
          return;
        }
      }
      if (!requiredField) {
        // 允许没有必填字段的渠道（例如只有频道可选的 Webhook）。
      }

      const config: Record<string, unknown> = { ...(spec.fixed || {}) };
      for (const field of spec.fields) {
        if (value[field.key] !== undefined && value[field.key] !== '') {
          config[field.wire] = value[field.key];
        }
      }
      const finalConfig = spec.transform ? spec.transform(config) : config;

      setTesting(true);
      try {
        await api.post('/notifications/test-config', { type: spec.type, config: finalConfig });
        message.success(t(`${spec.i18n}.testSent`));
      } catch (err: any) {
        message.error(err.response?.data?.error || t(`${spec.i18n}.testFailed`));
      } finally {
        setTesting(false);
      }
    };

    return (
      <Card className="notification-config-card" title={<><span style={{ marginRight: 8 }}>{spec.icon}</span>{t(`${spec.i18n}.title`)}</>}>
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Alert
            type="info"
            showIcon
            icon={<InfoCircleOutlined />}
            message={
              spec.docUrl ? (
                <>
                  {t(`${spec.i18n}.howTo`)}
                  <Link href={spec.docUrl} target="_blank">{t(`${spec.i18n}.docLink`)}</Link>
                </>
              ) : (
                t(`${spec.i18n}.howTo`)
              )
            }
          />
          {spec.fields.map((field) => (
            <Form.Item key={field.key} label={field.label} required={field.required} help={field.help}>
              {field.secret ? (
                <Input.Password
                  placeholder={field.placeholder}
                  value={value[field.key]}
                  onChange={(e) => triggerChange({ [field.key]: e.target.value })}
                  size="large"
                />
              ) : field.type === 'textarea' ? (
                <Input.TextArea
                  rows={3}
                  placeholder={field.placeholder}
                  value={value[field.key]}
                  onChange={(e) => triggerChange({ [field.key]: e.target.value })}
                />
              ) : (
                <Input
                  placeholder={field.placeholder}
                  value={value[field.key]}
                  onChange={(e) => triggerChange({ [field.key]: e.target.value })}
                  size="large"
                />
              )}
            </Form.Item>
          ))}
          <Button type="primary" icon={<SendOutlined />} onClick={handleTest} loading={testing}>
            {t(`${spec.i18n}.sendTest`, 'Send test message')}
          </Button>
          <Text type="secondary">{t(`${spec.i18n}.note`)}</Text>
        </Space>
      </Card>
    );
  };
  return ChannelConfig;
}
