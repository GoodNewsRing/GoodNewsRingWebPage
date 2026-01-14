import React, { useState } from 'react';
import { Form, Input, Button, Card, Space, Typography, Tag, message } from 'antd';
import { 
  MailOutlined, 
  PlusOutlined,
  SendOutlined,
  InfoCircleOutlined
} from '@ant-design/icons';
import api from '../../services/api';
import './NotificationConfig.css';

const { TextArea } = Input;
const { Text } = Typography;

interface EmailConfigProps {
  value?: any;
  onChange?: (value: any) => void;
}

const VARIABLE_PLACEHOLDERS = [
  { key: '{{metric_name}}', desc: '指标名称' },
  { key: '{{old_value}}', desc: '旧值' },
  { key: '{{new_value}}', desc: '新值' },
  { key: '{{change}}', desc: '变化量' },
  { key: '{{change_percent}}', desc: '变化百分比' },
  { key: '{{timestamp}}', desc: '时间戳' },
  { key: '{{product_name}}', desc: '产品名称' },
];

const DEFAULT_SUBJECT = '【指标变化提醒】{{metric_name}} 发生变化';
const DEFAULT_BODY = `您好，

您关注的指标 {{metric_name}} 发生了变化：

- 产品：{{product_name}}
- 旧值：{{old_value}}
- 新值：{{new_value}}
- 变化：{{change}} ({{change_percent}}%)
- 时间：{{timestamp}}

请及时关注。

---
GoodNewsRing 指标监控系统`;

const EmailConfig: React.FC<EmailConfigProps> = ({ value = {}, onChange }) => {
  const [inputEmail, setInputEmail] = useState('');
  const [testing, setTesting] = useState(false);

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
      message.warning('请输入邮箱地址');
      return;
    }
    if (!isValidEmail(email)) {
      message.error('请输入有效的邮箱地址');
      return;
    }
    if (recipients.includes(email)) {
      message.warning('该邮箱已添加');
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
      message.error('请至少添加一个收件人');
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
      message.success('测试邮件已发送！');
    } catch (err: any) {
      message.error(err.response?.data?.error || '测试失败');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="notification-config-card" title={<><MailOutlined /> 邮件通知配置</>}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Form.Item
          label="收件人"
          required
          help="输入邮箱地址后按回车添加，支持多个收件人"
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
              placeholder="输入邮箱地址"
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
              添加
            </Button>
          </Space.Compact>
        </Form.Item>

        <Form.Item label="邮件主题">
          <Input
            value={value.subjectTemplate || DEFAULT_SUBJECT}
            onChange={handleSubjectChange}
            placeholder={DEFAULT_SUBJECT}
            size="large"
          />
        </Form.Item>

        <Form.Item label="邮件正文">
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
          发送测试邮件
        </Button>
      </Space>
    </Card>
  );
};

export default EmailConfig;
