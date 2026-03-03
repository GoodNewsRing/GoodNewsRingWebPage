import React, { useState } from 'react';
import { Alert, Button, Card, Form, Input, InputNumber, Space, Switch, Typography, message } from 'antd';
import { useTranslation } from 'react-i18next';
import { API_URL } from '../config/api';
import LanguageSwitcher from '../components/LanguageSwitcher';

const { Title, Text } = Typography;

interface SetupFormValues {
  db_host: string;
  db_port: number;
  db_user: string;
  db_password: string;
  db_name: string;
  jwt_secret: string;
  github_client_id?: string;
  github_client_secret?: string;
  cors_origin: string;
  guest_mode_enabled: boolean;
}

const Setup: React.FC = () => {
  const { t } = useTranslation();
  const [form] = Form.useForm<SetupFormValues>();
  const [testing, setTesting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [restartTip, setRestartTip] = useState(false);
  const [restarting, setRestarting] = useState(false);

  const getPayload = (): SetupFormValues => {
    return form.getFieldsValue(true) as SetupFormValues;
  };

  const handleTestDB = async () => {
    try {
      const values = await form.validateFields();
      setTesting(true);
      const response = await fetch(`${API_URL}/setup/test-db`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t('setup.dbTestFailed'));
      }
      message.success(t('setup.dbTestSuccess'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('setup.dbTestFailed'));
    } finally {
      setTesting(false);
    }
  };

  const handleInitialize = async () => {
    try {
      await form.validateFields();
      setSubmitting(true);
      setRestartTip(false);

      const response = await fetch(`${API_URL}/setup/initialize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(getPayload()),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t('setup.initFailed'));
      }

      message.success(t('setup.initSaved'));
      setRestartTip(true);
      setRestarting(true);
      await waitForBackendRestart();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('setup.initFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const waitForBackendRestart = async () => {
    const maxRetries = 60;
    const intervalMs = 2000;

    for (let i = 0; i < maxRetries; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      try {
        const response = await fetch(`${API_URL}/setup/status`);
        if (!response.ok) {
          continue;
        }
        const data = await response.json();
        if (data.initialized) {
          window.location.href = '/login';
          return;
        }
      } catch {
        // backend重启期间请求失败是正常现象，继续重试
      }
    }

    setRestarting(false);
    message.warning(t('setup.restartTimeout'));
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f5f5f5', padding: '24px 12px' }}>
      <Card style={{ maxWidth: 820, margin: '0 auto' }}>
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div>
              <Title level={3} style={{ marginBottom: 4 }}>{t('setup.pageTitle')}</Title>
              <Text type="secondary">{t('setup.subtitle')}</Text>
            </div>
            <LanguageSwitcher />
          </div>

          {restartTip && (
            <Alert
              type="success"
              showIcon
              message={t('setup.initCompleted')}
              description={restarting ? t('setup.restartingDesc') : t('setup.restartDoneDesc')}
            />
          )}

          <Form
            form={form}
            layout="vertical"
            initialValues={{
              db_host: '127.0.0.1',
              db_port: 3306,
              db_user: 'root',
              db_password: '',
              db_name: 'goodnewsring',
              jwt_secret: 'change-this-secret-in-production',
              github_client_id: '',
              github_client_secret: '',
              cors_origin: 'http://localhost:58307',
              guest_mode_enabled: true,
            }}
          >
            <Title level={5}>{t('setup.dbConfigTitle')}</Title>
            <Space style={{ width: '100%' }} size={12} wrap>
              <Form.Item
                label="DB Host"
                name="db_host"
                rules={[{ required: true, message: t('setup.dbHostRequired') }]}
                style={{ minWidth: 220, flex: 1 }}
              >
                <Input />
              </Form.Item>
              <Form.Item
                label="DB Port"
                name="db_port"
                rules={[{ required: true, message: t('setup.dbPortRequired') }]}
                style={{ width: 140 }}
              >
                <InputNumber style={{ width: '100%' }} min={1} max={65535} />
              </Form.Item>
            </Space>

            <Space style={{ width: '100%' }} size={12} wrap>
              <Form.Item
                label="DB User"
                name="db_user"
                rules={[{ required: true, message: t('setup.dbUserRequired') }]}
                style={{ minWidth: 220, flex: 1 }}
              >
                <Input />
              </Form.Item>
              <Form.Item
                label="DB Name"
                name="db_name"
                rules={[{ required: true, message: t('setup.dbNameRequired') }]}
                style={{ minWidth: 220, flex: 1 }}
              >
                <Input />
              </Form.Item>
            </Space>

            <Form.Item label="DB Password" name="db_password">
              <Input.Password />
            </Form.Item>

            <Title level={5}>{t('setup.systemConfigTitle')}</Title>
            <Form.Item
              label="JWT Secret"
              name="jwt_secret"
              rules={[{ required: true, message: t('setup.jwtRequired') }, { min: 16, message: t('setup.jwtMinLength') }]}
            >
              <Input.Password />
            </Form.Item>

            <Form.Item label={t('setup.githubClientIdOptional')} name="github_client_id">
              <Input />
            </Form.Item>
            <Form.Item label={t('setup.githubClientSecretOptional')} name="github_client_secret">
              <Input.Password />
            </Form.Item>

            <Form.Item
              label="CORS Origin"
              name="cors_origin"
              rules={[{ required: true, message: t('setup.corsRequired') }]}
            >
              <Input />
            </Form.Item>

            <Form.Item label={t('setup.enableGuestMode')} name="guest_mode_enabled" valuePropName="checked">
              <Switch />
            </Form.Item>

            <Space>
              <Button onClick={handleTestDB} loading={testing}>
                {t('setup.testDb')}
              </Button>
              <Button type="primary" onClick={handleInitialize} loading={submitting}>
                {t('setup.saveAndInit')}
              </Button>
            </Space>
          </Form>
        </Space>
      </Card>
    </div>
  );
};

export default Setup;
