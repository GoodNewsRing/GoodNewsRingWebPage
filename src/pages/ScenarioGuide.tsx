import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  Row,
  Space,
  Spin,
  Steps,
  Tag,
  Typography,
  message,
} from 'antd';
import DryRunDrawer from '../components/DryRunDrawer';
import {
  ApiOutlined,
  ArrowLeftOutlined,
  BellOutlined,
  CheckCircleOutlined,
  CloudDownloadOutlined,
  DownloadOutlined,
  RocketOutlined,
  PlayCircleOutlined,
  SendOutlined,
  StarOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import api from '../services/api';
import './ScenarioGuide.css';

const { Title, Paragraph, Text } = Typography;
const { TextArea } = Input;

type Field = {
  key: string;
  label: string;
  placeholder: string;
  required: boolean;
  type: string;
  default: string;
  options?: string[];
};

type Scenario = {
  key: string;
  title: string;
  description: string;
  icon: string;
  fields: Field[];
  steps: string[];
  highlights: string[];
};

type ApplyResult = {
  product_id: number;
  product_name: string;
  metric_ids?: number[];
  metric_names: string[];
  alert_names: string[];
  webhook_url: string;
  auth_token?: string;
  dashboard_url: string;
  notification_ids?: number[];
  warnings?: string[];
};

const scenarioIcon = (icon: string) => {
  if (icon === 'star') return <StarOutlined />;
  if (icon === 'rocket') return <RocketOutlined />;
  if (icon === 'wechat') return <SendOutlined />;
  if (icon === 'bell') return <BellOutlined />;
  if (icon === 'pull') return <DownloadOutlined />;
  if (icon === 'download') return <CloudDownloadOutlined />;
  // 「星标推送提醒」用微信图标；其余未知图标给一个通用 API 图标，
  // 后端新增场景时不会因为图标名没登记而渲染成空白。
  return <ApiOutlined />;
};

const ScenarioGuide: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeKey, setActiveKey] = useState<string>('');
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [testingNotify, setTestingNotify] = useState<number | null>(null);
  const [dryRunOpen, setDryRunOpen] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    const load = async () => {
      try {
        const response = await api.get('/scenarios');
        setScenarios(response.data.scenarios || []);
      } catch {
        message.error(t('scenarioGuide.loadFailed'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [t]);

  // 从产品详情页进入时复用已有产品：不再要求填产品名，避免多出一个同名产品。
  const hasTargetProduct = Boolean(id);
  const visibleFields = (scenario: Scenario) =>
    hasTargetProduct ? scenario.fields.filter((f) => f.key !== 'product_name') : scenario.fields;

  const openScenario = (scenario: Scenario) => {
    setActiveKey(scenario.key);
    setResult(null);
    const initial: Record<string, string> = {};
    scenario.fields.forEach((f) => {
      initial[f.key] = f.default || '';
    });
    form.setFieldsValue(initial);
  };

  const applyScenario = async (scenario: Scenario) => {
    try {
      const values = await form.validateFields();
      setApplying(true);
      const payload = {
        ...values,
        ...(hasTargetProduct ? { product_id: parseInt(id as string, 10) } : {}),
      };
      const response = await api.post(`/scenarios/${scenario.key}/apply`, payload);
      setResult(response.data.result as ApplyResult);
      message.success(t('scenarioGuide.applySuccess'));
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        return; // 表单校验失败，antd 已展示提示
      }
      message.error(t('scenarioGuide.applyFailed'));
    } finally {
      setApplying(false);
    }
  };

  // 让用户当场验证「微信真的能收到」，而不是等第一次 Star 才知道配错了。
  const testNotification = async (notificationId: number) => {
    setTestingNotify(notificationId);
    try {
      const response = await api.post(`/notifications/${notificationId}/test`);
      message.success(
        response.data?.message || t('scenarioGuide.testSent'),
      );
    } catch (err) {
      const detail = typeof err === 'object' && err && 'response' in err
        ? String((err as { response?: { data?: { error?: string } } }).response?.data?.error || '')
        : '';
      message.error(detail || t('scenarioGuide.testFailed'));
    } finally {
      setTestingNotify(null);
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(t('scenarioGuide.copied'));
    } catch {
      message.error(t('scenarioGuide.copyFailed'));
    }
  };

  const activeScenario = scenarios.find((s) => s.key === activeKey);

  if (loading) {
    return (
      <div className="scenario-guide scenario-guide-loading">
        <Spin size="large" />
      </div>
    );
  }

  if (result) {
    // 后端配了 PUBLIC_BASE_URL 时会返回绝对地址（生产是 gnr-api.*）；
    // 只有相对路径（本地开发）才用当前页面 origin 补齐。
    const absoluteWebhook = (path: string) =>
      /^https?:\/\//.test(path) ? path : window.location.origin.replace(/[/]$/, '') + path;
    const curlExample = result.auth_token
      ? `curl -X POST "${absoluteWebhook(result.webhook_url)}" \\\n  -H "Authorization: Bearer ${result.auth_token}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"value": 100}'`
      : '';
    return (
      <div className="scenario-guide">
        <div className="scenario-guide-header">
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(`/products/${result.product_id}`)}>
            {t('scenarioGuide.backToProduct')}
          </Button>
        </div>
        <Card className="scenario-result-card">
          <Title level={3}>
            <CheckCircleOutlined style={{ color: '#52c41a', marginRight: 8 }} />
            {t('scenarioGuide.resultTitle', { name: result.product_name })}
          </Title>

          {result.warnings && result.warnings.length > 0 && (
            <Alert type="warning" showIcon message={result.warnings.join('；')} style={{ marginBottom: 16 }} />
          )}

          <Steps
            direction="vertical"
            current={4}
            items={[
              { title: t('scenarioGuide.resultProduct'), description: `${result.product_name} (#${result.product_id})` },
              { title: t('scenarioGuide.resultMetrics'), description: result.metric_names.join('、') || t('scenarioGuide.none') },
              { title: t('scenarioGuide.resultAlerts'), description: result.alert_names.join('、') || t('scenarioGuide.none') },
              ...(result.notification_ids && result.notification_ids.length > 0
                ? [{
                    title: t('scenarioGuide.resultNotifications'),
                    description: (
                      <Space>
                        <Text>{t('scenarioGuide.wechatReady')}</Text>
                        <Button
                          size="small"
                          loading={testingNotify === result.notification_ids[0]}
                          onClick={() => testNotification(result.notification_ids![0])}
                        >
                          {t('scenarioGuide.testWechat')}
                        </Button>
                      </Space>
                    ),
                  }]
                : []),
              {
                title: t('scenarioGuide.resultAccess'),
                description: (
                  <Space direction="vertical">
                    {result.webhook_url && (
                      <Space>
                        <Text code>{result.webhook_url}</Text>
                        <Button size="small" onClick={() => copyText(absoluteWebhook(result.webhook_url))}>
                          {t('scenarioGuide.copy')}
                        </Button>
                      </Space>
                    )}
                    {result.auth_token && (
                      <Space>
                        <Text type="secondary">{t('scenarioGuide.authToken')}</Text>
                        <Text code>{result.auth_token}</Text>
                        <Button size="small" onClick={() => copyText(result.auth_token!)}>
                          {t('scenarioGuide.copy')}
                        </Button>
                      </Space>
                    )}
                    {curlExample && (
                      <>
                        <TextArea autoSize readOnly value={curlExample} style={{ fontFamily: 'monospace', fontSize: 12 }} />
                        <Button size="small" onClick={() => copyText(curlExample)}>
                          {t('scenarioGuide.copyCurl')}
                        </Button>
                      </>
                    )}
                  </Space>
                ),
              },
            ]}
          />

          <Space style={{ marginTop: 24 }} wrap>
            {/* 配完立刻验证完整链路：上报 → 命中提醒 → 大屏响 → 通知发出。
                与上面「测通知」的区别是它测的是「这条增长会不会触发」。 */}
            {result.metric_ids && result.metric_ids.length > 0 && (
              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                onClick={() => setDryRunOpen(true)}
              >
                {t('scenarioGuide.dryRun', '试响：现在涨一次看看')}
              </Button>
            )}
            <Button onClick={() => navigate(result.dashboard_url)}>
              {t('scenarioGuide.openDashboard')}
            </Button>
            <Button onClick={() => navigate(`/products/${result.product_id}/metrics`)}>
              {t('scenarioGuide.manageMetrics')}
            </Button>
            <Button onClick={() => { setResult(null); setActiveKey(''); }}>
              {t('scenarioGuide.applyAnother')}
            </Button>
          </Space>
        </Card>
        <DryRunDrawer
          metricId={result.metric_ids?.[0]}
          open={dryRunOpen}
          onClose={() => setDryRunOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="scenario-guide">
      <div className="scenario-guide-header">
        <Title level={2}>
          <ThunderboltOutlined /> {t('scenarioGuide.pageTitle')}
        </Title>
        <Paragraph type="secondary">{t('scenarioGuide.pageDesc')}</Paragraph>
      </div>

      <Row gutter={[16, 16]}>
        {scenarios.map((scenario) => (
          <Col xs={24} md={8} key={scenario.key}>
            <Card
              hoverable
              className={`scenario-card ${activeKey === scenario.key ? 'active' : ''}`}
              title={<Space>{scenarioIcon(scenario.icon)}{scenario.title}</Space>}
              onClick={() => openScenario(scenario)}
            >
              <Paragraph>{scenario.description}</Paragraph>
              <Space wrap>
                {scenario.highlights.map((h) => (
                  <Tag key={h} color="blue">{h}</Tag>
                ))}
              </Space>
              <div className="scenario-steps">
                {scenario.steps.map((step, index) => (
                  <div key={step} className="scenario-step">
                    <span className="scenario-step-index">{index + 1}</span>
                    <Text>{step}</Text>
                  </div>
                ))}
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      {scenarios.length === 0 && <Empty description={t('scenarioGuide.noScenarios')} />}

      {activeScenario && (
        <Card
          className="scenario-form-card"
          title={<Space>{scenarioIcon(activeScenario.icon)}{activeScenario.title}</Space>}
        >
          {hasTargetProduct && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message={t('scenarioGuide.reuseProductHint')}
            />
          )}
          <Form form={form} layout="vertical">
            {visibleFields(activeScenario).map((field) => (
              <Form.Item
                key={field.key}
                name={field.key}
                label={field.label}
                rules={[
                  {
                    required: field.required,
                    message: t('scenarioGuide.fieldRequired', { field: field.label }),
                  },
                ]}
              >
                {field.type === 'textarea' ? (
                  <TextArea rows={3} placeholder={field.placeholder} />
                ) : (
                  <Input placeholder={field.placeholder} />
                )}
              </Form.Item>
            ))}
          </Form>
          <Space>
            <Button
              type="primary"
              loading={applying}
              icon={<ThunderboltOutlined />}
              onClick={() => applyScenario(activeScenario)}
            >
              {t('scenarioGuide.applyNow')}
            </Button>
            <Button onClick={() => setActiveKey('')}>{t('common.cancel')}</Button>
          </Space>
        </Card>
      )}
    </div>
  );
};

export default ScenarioGuide;
