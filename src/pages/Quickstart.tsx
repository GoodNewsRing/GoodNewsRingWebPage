import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Card, Form, Input, InputNumber, Space, Statistic, Tag, Typography, message } from 'antd';
import { ArrowLeftOutlined, BellOutlined, CopyOutlined, DashboardOutlined, RocketOutlined } from '@ant-design/icons';
import api from '../services/api';
import { API_BASE_URL } from '../config/api';
import { playBuiltinSound } from '../utils/soundSynth';
import { formatMetricNumber } from '../utils/numberFormat';
import './Quickstart.css';

const { Title, Paragraph, Text } = Typography;

/** 后端 POST /api/quickstart 返回的「已响一次」事实。 */
export interface QuickstartRing {
  already_sounded: boolean;
  alert_name?: string;
  event_id?: number;
  sound?: string;
  speech?: string;
  old_value?: number;
  new_value?: number;
}

/** 一次调用建好全部之后，前端要展示并交给用户的全部内容。 */
export interface QuickstartResult {
  product_id: number;
  metric_id: number;
  alert_id: number;
  notification_id?: number;
  webhook_url?: string;
  auth_token?: string;
  dashboard_url?: string;
  share_url?: string;
  badge_url?: string;
  badge_markdown?: string;
  metric_name?: string;
  current_value?: number;
  unit?: string;
  ring?: QuickstartRing | null;
  warnings?: string[];
}

export interface QuickstartFormValues {
  name: string;
  value: number;
}

/**
 * 「90 秒上手」：只问一个名字 + 一个数字。
 *
 * 这是首页空态的第一条路。旧路径要先建产品、再建指标、再配提醒、再打开大屏，
 * 新人走完仍然听不到任何声音；这里把「数字进来 → 当场响 → 拿到可转发成果」
 * 压成一次提交，并在结果页把三样「下一步」直接给出：真响过的那一下、
 * 可发给别人看的分享页、可贴进 README 的 badge。
 */
interface QuickstartProps {
  /** 嵌在首页空态里时隐藏返回按钮、不显示整页标题。 */
  embedded?: boolean;
  onDone?: () => void;
}

const Quickstart: React.FC<QuickstartProps> = ({ embedded = false, onDone }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form] = Form.useForm<QuickstartFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuickstartResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const badgeMarkdown = useMemo(() => {
    if (!result) return '';
    if (result.badge_markdown) return result.badge_markdown;
    if (!result.badge_url) return '';
    return `![${result.metric_name ?? t('quickstart.badgeAlt')}](${result.badge_url})`;
  }, [result, t]);

  // badge 地址可能是相对路径（后端未配对外基址时），把它拼成当前 API 的绝对地址，
  // 否则复制出去的 markdown 在别人页面上根本加载不到图。
  const absoluteBadgeMarkdown = useMemo(() => {
    if (!badgeMarkdown) return '';
    return badgeMarkdown.replace(/\]\((?!https?:)/, `](${API_BASE_URL}`);
  }, [badgeMarkdown]);

  const handleSubmit = async (values: QuickstartFormValues) => {
    setSubmitting(true);
    setError(null);
    try {
      const resp = await api.post('/quickstart', {
        name: values.name,
        value: values.value ?? 0,
      });
      const data: QuickstartResult = resp.data.quickstart;
      setResult(data);

      // 真响的那一下当场播：不是「测试成功」提示，而是用户刚接入的那个数字的声音。
      const ring = data.ring;
      if (ring?.already_sounded && ring.sound) {
        const id = ring.sound.replace(/^builtin:/, '');
        try {
          playBuiltinSound(id);
        } catch {
          // 浏览器可能禁止自动播放；不阻断结果页，用户仍能看到全部链接。
        }
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        (err instanceof Error ? err.message : '');
      setError(msg || t('quickstart.failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const copy = async (text: string, okKey: string) => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(t(okKey));
    } catch {
      message.error(t('quickstart.copyFailed'));
    }
  };

  if (result) {
    return (
      <div className={embedded ? 'quickstart quickstart--embedded' : 'quickstart'}>
        <Card>
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div>
              <Title level={3} style={{ marginBottom: 4 }}>
                {result.ring?.already_sounded ? t('quickstart.rangTitle') : t('quickstart.createdTitle')}
              </Title>
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                {result.ring?.already_sounded
                  ? t('quickstart.rangDesc', {
                      name: result.metric_name,
                      alert: result.ring.alert_name,
                      value: formatMetricNumber(result.current_value ?? 0),
                    })
                  : t('quickstart.noRingDesc')}
              </Paragraph>
            </div>

            <Space size="large" wrap>
              <Statistic
                title={result.metric_name}
                value={formatMetricNumber(result.current_value ?? 0)}
                suffix={result.unit}
              />
              {result.ring?.already_sounded && <Tag color="green">{t('quickstart.rangOnce')}</Tag>}
            </Space>

            <div>
              <Text strong>{t('quickstart.shareTitle')}</Text>
              {result.share_url ? (
                <Space.Compact style={{ width: '100%' }}>
                  <Input readOnly value={result.share_url} aria-label={t('quickstart.shareLink')} />
                  <Button icon={<CopyOutlined />} onClick={() => copy(result.share_url as string, 'quickstart.copied')}>
                    {t('quickstart.copy')}
                  </Button>
                </Space.Compact>
              ) : (
                <Alert type="warning" showIcon message={t('quickstart.noPublicBase')} />
              )}
            </div>

            <div>
              <Text strong>{t('quickstart.badgeTitle')}</Text>
              <Paragraph type="secondary">{t('quickstart.badgeHint')}</Paragraph>
              {absoluteBadgeMarkdown ? (
                <Space.Compact style={{ width: '100%' }}>
                  <Input readOnly value={absoluteBadgeMarkdown} aria-label={t('quickstart.badgeMarkdown')} />
                  <Button icon={<CopyOutlined />} onClick={() => copy(absoluteBadgeMarkdown, 'quickstart.copiedBadge')}>
                    {t('quickstart.copy')}
                  </Button>
                </Space.Compact>
              ) : (
                <Alert type="warning" showIcon message={t('quickstart.noPublicBase')} />
              )}
            </div>

            {result.warnings && result.warnings.length > 0 && (
              <Alert type="info" showIcon message={result.warnings.join('；')} />
            )}

            <Space wrap>
              {result.share_url && (
                <Button type="primary" icon={<DashboardOutlined />} href={result.share_url} target="_blank">
                  {t('quickstart.openShare')}
                </Button>
              )}
              <Button
                icon={<BellOutlined />}
                onClick={() => navigate(`/products/${result.product_id}/metrics/${result.metric_id}/alerts`)}
              >
                {t('quickstart.tuneAlert')}
              </Button>
              <Button
                onClick={() => {
                  setResult(null);
                  form.resetFields();
                  onDone?.();
                }}
              >
                {t('quickstart.again')}
              </Button>
            </Space>
          </Space>
        </Card>
      </div>
    );
  }

  return (
    <div className={embedded ? 'quickstart quickstart--embedded' : 'quickstart'}>
      <Card>
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <div>
            {!embedded && (
              <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} style={{ paddingLeft: 0 }}>
                {t('quickstart.back')}
              </Button>
            )}
            <Title level={3}>
              <RocketOutlined /> {t('quickstart.title')}
            </Title>
            <Paragraph type="secondary">{t('quickstart.subtitle')}</Paragraph>
          </div>

          {error && <Alert type="error" showIcon message={error} />}

          <Form form={form} layout="vertical" onFinish={handleSubmit} initialValues={{ value: 1 }}>
            <Form.Item
              name="name"
              label={t('quickstart.nameLabel')}
              rules={[{ required: true, whitespace: true, message: t('quickstart.nameRequired') }]}
            >
              <Input placeholder={t('quickstart.namePlaceholder')} maxLength={60} />
            </Form.Item>
            <Form.Item name="value" label={t('quickstart.valueLabel')} extra={t('quickstart.valueHint')}>
              <InputNumber style={{ width: '100%' }} step={1} />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={submitting} block size="large">
              {t('quickstart.submit')}
            </Button>
          </Form>
        </Space>
      </Card>
    </div>
  );
};

export default Quickstart;
