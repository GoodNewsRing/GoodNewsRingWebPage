import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  ArrowLeftOutlined,
  BarChartOutlined,
  CheckCircleOutlined,
  ExperimentOutlined,
  SaveOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import api from '../../services/api';
import './AISetting.css';

const { Title, Paragraph, Text } = Typography;
const { TextArea } = Input;

interface AISetting {
  enabled: boolean;
  base_url: string;
  model: string;
  temperature: number;
  max_tokens: number;
  system_extra_prompt: string;
  api_key_configured: boolean;
}

// AIUsage 是 /admin/ai/usage 的响应：只含次数/token/延迟，不含对话正文。
interface AIUsage {
  days: number;
  total: number;
  failed: number;
  tokens: number;
  retries: number;
  avg_latency_ms: number;
  by_kind: Array<{ kind: string; count: number; failed: number; tokens: number }>;
  daily: Array<{ date: string; count: number; failed: number; tokens: number }>;
  models: Array<{ model: string; count: number; tokens: number }>;
}

const MODEL_PRESETS = [
  { value: 'https://api.openai.com/v1', label: 'OpenAI', model: 'gpt-4o-mini' },
  { value: 'https://api.deepseek.com/v1', label: 'DeepSeek', model: 'deepseek-chat' },
  { value: 'https://dashscope.aliyuncs.com/compatible-mode/v1', label: '通义千问', model: 'qwen-plus' },
  { value: 'https://api.moonshot.cn/v1', label: 'Kimi', model: 'moonshot-v1-8k' },
  { value: 'http://127.0.0.1:11434/v1', label: 'Ollama（本地）', model: 'llama3' },
];

const AISettingPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [setting, setSetting] = useState<AISetting | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; model_reply?: string } | null>(null);
  // 密钥是受控输入：Form 不参与托管，避免它随字段值序列化到调试输出或表单状态里。
  const [apiKey, setApiKey] = useState('');
  const [usage, setUsage] = useState<AIUsage | null>(null);

  const loadUsage = async () => {
    try {
      const response = await api.get('/admin/ai/usage', { params: { days: 7 } });
      const data = response.data as AIUsage | undefined;
      // 老测试/老后端可能只返回 setting：缺字段时按空用量处理，
      // 而不是让 undefined 在渲染里炸掉整页。
      setUsage(data && Array.isArray(data.by_kind) ? data : {
        days: 7, total: 0, failed: 0, tokens: 0, retries: 0, avg_latency_ms: 0,
        by_kind: [], daily: [], models: [],
      });
    } catch {
      setUsage(null);
    }
  };

  const load = async () => {
    try {
      const response = await api.get('/admin/ai/setting');
      const s = response.data.setting as AISetting;
      setSetting(s);
      setApiKey('');
      form.setFieldsValue({
        enabled: s.enabled,
        base_url: s.base_url,
        model: s.model,
        temperature: s.temperature,
        max_tokens: s.max_tokens,
        system_extra_prompt: s.system_extra_prompt,
      });
    } catch {
      message.error(t('aiSetting.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    loadUsage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      await api.put('/admin/ai/setting', { ...values, api_key: apiKey });
      message.success(t('aiSetting.saveSuccess'));
      setTestResult(null);
      await load();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        return;
      }
      const detail = typeof err === 'object' && err && 'response' in err
        ? String((err as { response?: { data?: { error?: string } } }).response?.data?.error || '')
        : '';
      message.error(detail || t('aiSetting.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (presetValue: string) => {
    const preset = MODEL_PRESETS.find((p) => p.label === presetValue);
    if (!preset) return;
    form.setFieldsValue({ base_url: preset.value, model: preset.model });
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const response = await api.post('/admin/ai/setting/test');
      setTestResult(response.data as { ok: boolean; message: string; model_reply?: string });
    } catch {
      setTestResult({ ok: false, message: t('aiSetting.testFailed') });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="ai-setting-page">
      <div className="ai-setting-header">
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin')}>
            {t('common.back')}
          </Button>
          <Title level={3} style={{ margin: 0 }}>
            <RobotOutlined /> {t('aiSetting.pageTitle')}
          </Title>
        </Space>
        <Paragraph type="secondary" style={{ marginTop: 8 }}>
          {t('aiSetting.pageDesc')}
        </Paragraph>
      </div>

      <Card loading={loading} className="ai-setting-card">
        <Form form={form} layout="vertical">
          <Form.Item name="enabled" label={t('aiSetting.enabled')} valuePropName="checked">
            <Switch checkedChildren={t('aiSetting.on')} unCheckedChildren={t('aiSetting.off')} />
          </Form.Item>

          <Form.Item label={t('aiSetting.preset')}>
            <Select
              placeholder={t('aiSetting.presetPlaceholder')}
              options={MODEL_PRESETS.map((p) => ({ value: p.label, label: `${p.label}（${p.model}）` }))}
              onChange={applyPreset}
              allowClear
            />
          </Form.Item>

          <Form.Item
            name="base_url"
            label={t('aiSetting.baseUrl')}
            rules={[{ required: true, message: t('aiSetting.baseUrlRequired') }]}
            extra={t('aiSetting.baseUrlExtra')}
          >
            <Input placeholder="https://api.openai.com/v1" />
          </Form.Item>

          <Form.Item
            name="model"
            label={t('aiSetting.model')}
            rules={[{ required: true, message: t('aiSetting.modelRequired') }]}
          >
            <Input placeholder="gpt-4o-mini" />
          </Form.Item>

          <Form.Item label={t('aiSetting.apiKey')} extra={t('aiSetting.apiKeyExtra')}>
            <Input.Password
              value={apiKey}
              placeholder={setting?.api_key_configured ? t('aiSetting.apiKeyConfigured') : 'sk-...'}
              onChange={(e) => setApiKey(e.target.value)}
              autoComplete="off"
            />
            {setting?.api_key_configured && (
              <Space style={{ marginTop: 8 }}>
                <Tag color="green"><CheckCircleOutlined /> {t('aiSetting.apiKeyConfiguredTag')}</Tag>
                <Button
                  size="small"
                  danger
                  onClick={() => {
                    setApiKey('');
                    setSetting((prev) => (prev ? { ...prev, api_key_configured: false } : prev));
                    message.info(t('aiSetting.apiKeyWillClear'));
                  }}
                >
                  {t('aiSetting.clearApiKey')}
                </Button>
              </Space>
            )}
          </Form.Item>

          <Form.Item name="temperature" label={t('aiSetting.temperature')} extra={t('aiSetting.temperatureExtra')}>
            <InputNumber min={0} max={2} step={0.1} style={{ width: 160 }} />
          </Form.Item>

          <Form.Item name="max_tokens" label={t('aiSetting.maxTokens')}>
            <InputNumber min={100} max={4096} step={100} style={{ width: 160 }} />
          </Form.Item>

          <Form.Item name="system_extra_prompt" label={t('aiSetting.extraPrompt')} extra={t('aiSetting.extraPromptExtra')}>
            <TextArea rows={3} placeholder={t('aiSetting.extraPromptPlaceholder')} maxLength={2000} showCount />
          </Form.Item>
        </Form>

        {testResult && (
          <Alert
            style={{ marginBottom: 16 }}
            type={testResult.ok ? 'success' : 'error'}
            showIcon
            message={testResult.ok ? t('aiSetting.testOk') : t('aiSetting.testFail')}
            description={testResult.ok ? testResult.model_reply : testResult.message}
          />
        )}

        <Space>
          <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={save}>
            {t('aiSetting.save')}
          </Button>
          <Button icon={<ExperimentOutlined />} loading={testing} onClick={testConnection}>
            {t('aiSetting.test')}
          </Button>
        </Space>
      </Card>

      <Card className="ai-setting-note" size="small">
        <Text type="secondary">{t('aiSetting.securityNote')}</Text>
      </Card>

      {/* 用量看板：只显示次数/token/延迟，不含对话正文。
          plan 每次都会真实调用模型（按 token 计费），管理员要知道「今天花了多少」。 */}
      <Card
        className="ai-setting-usage"
        size="small"
        title={<Space><BarChartOutlined />{t('aiSetting.usageTitle')}</Space>}
        loading={!usage}
      >
        {usage && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Row gutter={16}>
              <Col span={6}>
                <Statistic title={t('aiSetting.usageCalls')} value={usage.total} suffix={`/ ${usage.days}${t('aiSetting.usageDays')}`} />
              </Col>
              <Col span={6}>
                <Statistic
                  title={t('aiSetting.usageFailed')}
                  value={usage.failed}
                  valueStyle={{ color: usage.failed > 0 ? '#cf1322' : undefined }}
                />
              </Col>
              <Col span={6}>
                <Statistic title={t('aiSetting.usageTokens')} value={usage.tokens} />
              </Col>
              <Col span={6}>
                <Statistic title={t('aiSetting.usageLatency')} value={Math.round(usage.avg_latency_ms)} suffix="ms" />
              </Col>
            </Row>
            {usage.retries > 0 && (
              <Text type="warning">{t('aiSetting.usageRetries', { count: usage.retries })}</Text>
            )}
            {usage.by_kind.length > 0 && (
              <Table
                size="small"
                rowKey="kind"
                pagination={false}
                dataSource={usage.by_kind}
                columns={[
                  { title: t('aiSetting.usageKind'), dataIndex: 'kind' },
                  { title: t('aiSetting.usageCalls'), dataIndex: 'count' },
                  { title: t('aiSetting.usageFailed'), dataIndex: 'failed' },
                  { title: t('aiSetting.usageTokens'), dataIndex: 'tokens' },
                ]}
              />
            )}
          </Space>
        )}
      </Card>
    </div>
  );
};

export default AISettingPage;
