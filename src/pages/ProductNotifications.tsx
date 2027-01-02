import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { API_BASE_URL } from '../config/api';
import { sendBrowserNotification } from '../utils/audioPlayback';
import {
  Card,
  Button,
  Typography,
  Space,
  Spin,
  message,
  Table,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Popconfirm,
  Tag,
  Divider,
  InputNumber,
  Tabs,
  Collapse,
  Statistic,
  Row,
  Col,
  Tooltip,
  Progress,
  Alert,
} from 'antd';
import {
  ArrowLeftOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  NotificationOutlined,
  ExperimentOutlined,
  HistoryOutlined,
  SettingOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
  EyeOutlined,
  RedoOutlined,
} from '@ant-design/icons';
import Breadcrumb from '../components/Breadcrumb';
import {
  BarkConfig,
  PushPlusConfig,
  PushDeerConfig,
  NtfyConfig,
  PushoverConfig,
  GotifyConfig,
  WxPusherConfig,
  WorkWechatAppConfig,
  GoogleChatConfig,
  MSTeamsConfig,
  MattermostConfig,
  RocketChatConfig,
  PushbulletConfig,
  SimplepushConfig,
  ZulipConfig,
  MatrixConfig,
  MastodonConfig,
  TwilioSmsConfig,
  QmsgConfig,
  PushMeConfig,
  WebexConfig,
  PagerDutyConfig,
  OpsGenieConfig,
  SlackBotConfig,
  PushsaferConfig,
  FeishuAppConfig,
  DingTalkAppConfig,
  DiscordBotConfig,
  WebHookConfig,
  EmailConfig,
  TelegramConfig,
  SlackConfig,
  DiscordConfig,
  BrowserPushConfig,
} from '../components/notifications';
import { channelConfigToWire, notificationConfigFromWire, notificationConfigToWire } from '../utils/notificationForm';
import './ProductNotifications.css';

const { Title, Text, Paragraph } = Typography;

/** 解析后端返回的渠道配置；空串或非法 JSON 一律按空对象处理，避免保存流程被打断。 */
function parseConfigObject(raw?: string): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
const { TextArea } = Input;
const { Panel } = Collapse;

type Availability = 'verified' | 'ok' | 'degraded' | 'broken' | 'unknown' | 'local';

interface AvailabilitySummary {
  availability?: Availability;
  last_manual_at?: string | null;
  last_manual_success?: boolean | null;
  last_success_at?: string | null;
  last_failure_at?: string | null;
  last_error?: string;
}
const AVAILABILITY: Record<Availability, { color: string; zh: string; en: string }> = {
  verified: { color: 'green', zh: '已验证可用', en: 'Verified' },
  ok: { color: 'green', zh: '最近可达', en: 'OK' },
  degraded: { color: 'orange', zh: '时好时坏', en: 'Degraded' },
  broken: { color: 'red', zh: '发送失败', en: 'Broken' },
  unknown: { color: 'default', zh: '未验证', en: 'Unverified' },
  // 浏览器推送：送达发生在用户浏览器里，服务端没有可验证的送达证据，
  // 因此既不说「可用」也不说「坏了」。以前它被当成普通渠道，一条失败记录
  // 就让整行亮红，用户去修也修不好——服务端本来就不该发它。
  local: { color: 'blue', zh: '浏览器内提醒', en: 'In-browser' },
};

// 勿扰状态由后端算好下发：跨午夜与服务器时区只在后端有一份实现，
// 前端拿浏览器时钟自己算会在跨零点时给出错误的结论。
interface QuietHoursStatus {
  enabled: boolean;
  in_quiet_hours: boolean;
  start: string;
  end: string;
  resume_at: string;
}

// 日报与勿扰的冲突事实，同样由后端算好：
// 用户完全可能把日报设成 07:00，而勿扰窗口是 22:00–08:00——两者天天撞车，
// 旧实现里日报不看窗口，于是「设了勿扰却每天 07:00 收到一条」。
interface DigestQuietInfo {
  notification_id: number;
  name: string;
  digest_time: string;
  quiet_start: string;
  quiet_end: string;
  resume_at: string;
}

interface DigestQuietSummary {
  digest_enabled_count: number;
  channels: DigestQuietInfo[];
  pending_deferred: number;
}

interface ProductNotification {
  id: number;
  product_id: number;
  name: string;
  type: 'work_wechat' | 'dingtalk' | 'feishu' | 'serverchan' | 'bark' | 'pushplus' | 'pushdeer'
    | 'ntfy' | 'pushover' | 'gotify' | 'wxpusher' | 'work_wechat_app'
    | 'google_chat' | 'msteams' | 'mattermost' | 'rocketchat'
    | 'pushbullet' | 'simplepush' | 'zulip' | 'matrix' | 'mastodon' | 'twilio_sms'
    | 'qmsg' | 'pushme' | 'webex' | 'pagerduty' | 'opsgenie' | 'slack_bot'
    | 'pushsafer' | 'feishu_app' | 'dingtalk_app' | 'discord_bot'
    | 'webhook' | 'email' | 'telegram' | 'slack' | 'discord' | 'browser_push';
  enabled: boolean;
  config: string;
  description: string;
  trigger_type: string;
  trigger_threshold: number;
  cooldown_minutes: number;
  metric_id?: number | null;
  title_template: string;
  content_template: string;
  max_retries: number;
  retry_interval: number;
  digest_enabled?: boolean;
  digest_time?: string;
  // 夜间勿扰窗口：窗口内命中触发的通知不立即发送，推迟到窗口结束后补发。
  // 与「静默期（分钟）」是两件事：静默期防刷屏，勿扰窗口防半夜叫醒。
  quiet_hours_enabled?: boolean;
  quiet_hours_start?: string;
  quiet_hours_end?: string;
  // 这条渠道发不出去时改由谁送达（本渠道的后备渠道）。空 = 老行为：失败就失败。
  // 被指向的渠道在常规评估里不自己发，只在主力失败时由兜底链交给它。
  fallback_notification_id?: number | null;
  total_sent: number;
  success_count: number;
  failure_count: number;
  last_sent_at: string | null;
  success_rate: number;
  is_healthy: boolean;
  created_at: string;
  updated_at: string;
}

interface NotificationRecord {
  id: number;
  notification_config_id: number;
  metric_id: number;
  // deferred：夜间勿扰窗口里攒着，到点（next_retry_at）才补发。不是失败，也不是已送达。
  status: 'pending' | 'success' | 'failed' | 'retrying' | 'local_exec' | 'deferred';
  // 来源：metric 指标触发 / digest 每日摘要 / manual 手动测试。
  // 摘要发成功会写一条 trigger=digest 的独立记录，「昨晚日报到底发了没」看这里。
  trigger?: 'metric' | 'digest' | 'manual';
  request_payload: string;
  response_payload: string;
  error_message: string;
  retry_count: number;
  next_retry_at: string | null;
  // 勿扰折叠的账：这一夜被并进来几次变化、合计多少。
  // 不随状态变化而失效：补发失败（status=failed）时，那「一夜 2 次、合计 +50」
  // 仍是发生过的事实，抽屉要照旧展示，否则失败的瞬间恰好把账抹掉。
  deferred_count?: number;
  deferred_change?: number;
  // 兜底痕迹：这条记录原本属于 notification_config_id（主力），
  // 主力失败后实际由 delivered_by_notification_id 送达（0 = 主力自己送的）。
  delivered_by_notification_id?: number;
  fallback_attempts?: string;
  created_at: string;
  updated_at: string;
}

// 兜底结论（后端 DescribeRecordFallback 派生）：
// 两档事实必须分开说——「主力坏了但后备送到了」不等于「消息丢了」。
interface FallbackTrace {
  notification_id: number;
  notification_name: string;
  type?: string;
  error_code?: string;
  error: string;
  retryable: boolean;
  at?: string;
}

interface FallbackLanding {
  primary_name: string;
  primary_type?: string;
  delivered_by_name: string;
  primary_failed: boolean;
  // kind: fallback_delivered（没丢） / all_failed（丢了） / 空（不适用）
  kind?: 'fallback_delivered' | 'all_failed' | '';
  summary_en?: string;
  attempts: FallbackTrace[];
}

interface NotificationStats {
  total_sent: number;
  success_count: number;
  failure_count: number;
  pending_count: number;
  retrying_count: number;
  success_rate: number;
  last_sent_at: string | null;
  is_healthy: boolean;
}

interface Product {
  id: number;
  name: string;
}

// 产品级送达证明：回答「指标涨了那一刻，这个产品到底会不会通知到我」。
// 全部由后端从已有渠道与可用性统计派生，前端只负责把结论说成一句人话。
type DeliveryProofTrigger = 'all_good' | 'partial' | 'all_bad' | 'unconfigured';

interface DeliveryProof {
  trigger: DeliveryProofTrigger;
  total: number;
  enabled: number;
  usable: number;
  degraded: number;
  failed: number;
  unverified: number;
  local_only: number;
  last_delivery_at: string | null;
  last_delivery_channel: string;
  failing_names: string[];
  unverified_names: string[];
}

// proofSentence 把送达证明翻成一句话。三档主结论 + 最近真实送达时间 + 需不需要修，
// 都在这句话里；明细在第二行，不要求用户去数表里的标签。
const proofSentence = (
  proof: DeliveryProof,
  l: (zh: string, en: string) => string,
  locale: string,
): { level: 'success' | 'warning' | 'error' | 'info'; text: string; detail?: string } => {
  const lastDelivery = proof.last_delivery_at
    ? `${new Date(proof.last_delivery_at).toLocaleString(locale)}（${proof.last_delivery_channel}）`
    : l('还没有一次真实送达记录', 'No real delivery recorded yet');
  const counts = l(
    `${proof.usable} 个能用 / ${proof.degraded} 个时好时坏 / ${proof.failed} 个失败 / ${proof.unverified} 个没验证`,
    `${proof.usable} working / ${proof.degraded} flaky / ${proof.failed} failing / ${proof.unverified} unverified`,
  );
  const browserOnly = proof.local_only > 0
    ? l(
      `另有 ${proof.local_only} 个只在浏览器里提醒（浏览器关着就收不到）。`,
      ` Plus ${proof.local_only} in-browser popup(s) that require the browser to be open.`,
    )
    : '';
  const failing = proof.failing_names.length > 0
    ? l(
      `要修一下：${proof.failing_names.join('、')}。`,
      ` Needs a fix: ${proof.failing_names.join(', ')}.`,
    )
    : '';
  const unverified = proof.unverified_names.length > 0
    ? l(
      `没验证过的先点一次「测试」：${proof.unverified_names.join('、')}。`,
      ` Test these once: ${proof.unverified_names.join(', ')}.`,
    )
    : '';

  if (proof.trigger === 'unconfigured') {
    return {
      level: 'info',
      text: l(
        '还没有启用的通知渠道——指标涨了不会有人告诉你。',
        'No enabled notification channel yet — nobody will tell you when a metric grows.',
      ),
    };
  }
  if (proof.trigger === 'all_bad') {
    return {
      level: 'error',
      text: l(
        `现在一个通知渠道都送达不了：${counts}。最近一次真实送达 ${lastDelivery}。`,
        `Not a single channel can deliver right now: ${counts}. Last real delivery ${lastDelivery}.`,
      ),
      detail: l(
        `增长发生了但没人知道。先修渠道，再谈「会不会收到」。${failing}`,
        `Growth happens and nobody knows. Fix the channel before asking whether you'd be told. ${failing}`,
      ),
    };
  }
  if (proof.trigger === 'all_good') {
    return {
      level: 'success',
      text: l(
        `${proof.usable} 个渠道能把你叫醒，最近一次真实送达 ${lastDelivery}。`,
        `${proof.usable} channel(s) will reach you; last real delivery ${lastDelivery}.`,
      ),
      detail: browserOnly || undefined,
    };
  }
  return {
    level: 'warning',
    text: l(
      `还能收到，但不稳：${counts}。最近一次真实送达 ${lastDelivery}。`,
      `You'd still hear about it, but it's shaky: ${counts}. Last real delivery ${lastDelivery}.`,
    ),
    detail: `${failing}${unverified}${browserOnly}` || undefined,
  };
};

const ProductNotifications: React.FC = () => {
  const { t, i18n } = useTranslation();
  const l = (zh: string, en: string) => (i18n.language === 'en-US' ? en : zh);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [notifications, setNotifications] = useState<ProductNotification[]>([]);
  const [availability, setAvailability] = useState<Record<number, AvailabilitySummary>>({});
  const [quietHours, setQuietHours] = useState<Record<number, QuietHoursStatus>>({});
  const [quietHoursActiveCount, setQuietHoursActiveCount] = useState(0);
  const [digestQuiet, setDigestQuiet] = useState<DigestQuietSummary | null>(null);
  const [deliveryProof, setDeliveryProof] = useState<DeliveryProof | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingNotification, setEditingNotification] = useState<ProductNotification | null>(null);
  const [testingNotification, setTestingNotification] = useState(false);
  const [form] = Form.useForm();
  
  // 通知记录相关状态
  const [recordsModalVisible, setRecordsModalVisible] = useState(false);
  const [selectedNotificationId, setSelectedNotificationId] = useState<number | null>(null);
  const [records, setRecords] = useState<NotificationRecord[]>([]);
  // 后端随记录一起下发兜底结论（只对走过兜底链的记录有条目），按记录 id 索引。
  const [recordFallbacks, setRecordFallbacks] = useState<Record<number, FallbackLanding>>({});
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsTotal, setRecordsTotal] = useState(0);
  const [recordsPage, setRecordsPage] = useState(1);
  const [stats, setStats] = useState<NotificationStats | null>(null);
  
  // 模板预览相关状态
  const [templatePreview, setTemplatePreview] = useState<{ title: string; content: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  // 可选指标列表：通知可以只对某个指标生效（例如只推 Star）。
  const [metrics, setMetrics] = useState<Array<{ id: number; name: string; type: string }>>([]);

  const notificationTypes = [
    { value: 'work_wechat', label: t('productNotifications.types.workWechat'), color: 'green' },
    { value: 'dingtalk', label: t('productNotifications.types.dingtalk'), color: 'blue' },
    { value: 'feishu', label: t('productNotifications.types.feishu'), color: 'purple' },
    { value: 'serverchan', label: t('productNotifications.types.serverchan'), color: 'orange' },
    { value: 'bark', label: t('productNotifications.types.bark'), color: 'geekblue' },
    { value: 'pushplus', label: t('productNotifications.types.pushplus'), color: 'green' },
    { value: 'pushdeer', label: t('productNotifications.types.pushdeer'), color: 'cyan' },
    { value: 'ntfy', label: t('productNotifications.types.ntfy'), color: 'green' },
    { value: 'pushover', label: t('productNotifications.types.pushover'), color: 'blue' },
    { value: 'gotify', label: t('productNotifications.types.gotify'), color: 'purple' },
    { value: 'wxpusher', label: t('productNotifications.types.wxpusher'), color: 'lime' },
    { value: 'work_wechat_app', label: t('productNotifications.types.workWechatApp'), color: 'green' },
    { value: 'google_chat', label: t('productNotifications.types.googleChat'), color: 'yellow' },
    { value: 'msteams', label: t('productNotifications.types.msTeams'), color: 'blue' },
    { value: 'mattermost', label: t('productNotifications.types.mattermost'), color: 'geekblue' },
    { value: 'rocketchat', label: t('productNotifications.types.rocketChat'), color: 'red' },
    { value: 'pushbullet', label: t('productNotifications.types.pushbullet'), color: 'orange' },
    { value: 'simplepush', label: t('productNotifications.types.simplepush'), color: 'volcano' },
    { value: 'zulip', label: t('productNotifications.types.zulip'), color: 'cyan' },
    { value: 'matrix', label: t('productNotifications.types.matrix'), color: 'purple' },
    { value: 'mastodon', label: t('productNotifications.types.mastodon'), color: 'magenta' },
    { value: 'twilio_sms', label: t('productNotifications.types.twilioSms'), color: 'orange' },
    { value: 'qmsg', label: t('productNotifications.types.qmsg'), color: 'blue' },
    { value: 'pushme', label: t('productNotifications.types.pushme'), color: 'green' },
    { value: 'webex', label: t('productNotifications.types.webex'), color: 'cyan' },
    { value: 'pagerduty', label: t('productNotifications.types.pagerduty'), color: 'red' },
    { value: 'opsgenie', label: t('productNotifications.types.opsgenie'), color: 'volcano' },
    { value: 'slack_bot', label: t('productNotifications.types.slackBot'), color: 'lime' },
    { value: 'pushsafer', label: t('productNotifications.types.pushsafer'), color: 'gold' },
    { value: 'feishu_app', label: t('productNotifications.types.feishuApp'), color: 'purple' },
    { value: 'dingtalk_app', label: t('productNotifications.types.dingTalkApp'), color: 'blue' },
    { value: 'discord_bot', label: t('productNotifications.types.discordBot'), color: 'volcano' },
    { value: 'webhook', label: t('productNotifications.types.webhook'), color: 'cyan' },
    { value: 'email', label: t('productNotifications.types.email'), color: 'magenta' },
    { value: 'telegram', label: t('productNotifications.types.telegram'), color: 'geekblue' },
    { value: 'slack', label: t('productNotifications.types.slack'), color: 'lime' },
    { value: 'discord', label: t('productNotifications.types.discord'), color: 'volcano' },
    { value: 'browser_push', label: t('productNotifications.types.browserPush'), color: 'gold' },
  ];

  const triggerTypes = [
    { value: 'any_change', label: t('productNotifications.triggers.anyChange'), description: t('productNotifications.triggers.anyChangeDesc') },
    { value: 'absolute', label: t('productNotifications.triggers.absolute'), description: t('productNotifications.triggers.absoluteDesc') },
    { value: 'relative', label: t('productNotifications.triggers.relative'), description: t('productNotifications.triggers.relativeDesc') },
  ];

  const statusColors: Record<string, string> = {
    pending: 'processing',
    success: 'success',
    failed: 'error',
    retrying: 'warning',
    // 本地执行型渠道的中性终态：服务端没投递，既不是成功也不是失败。
    local_exec: 'blue',
    // 夜间勿扰推迟：攒着等窗口结束补发。用紫色与「处理中」区分——它没有正在跑的任务。
    deferred: 'purple',
  };

  const statusLabels: Record<string, string> = {
    pending: t('productNotifications.status.pending'),
    success: t('productNotifications.status.success'),
    failed: t('productNotifications.status.failed'),
    retrying: t('productNotifications.status.retrying'),
    local_exec: l('浏览器内送达', 'In-browser'),
    deferred: l('夜间推迟', 'Deferred'),
  };

  // 获取产品信息
  const fetchProduct = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
        navigate('/login');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProduct(data.product);
      } else {
        message.error(t('productNotifications.fetchProductFailed'));
        navigate('/products');
      }
    } catch (error) {
      console.error('fetch product failed:', error);
      message.error(t('productNotifications.fetchProductFailed'));
    }
  };

  // 获取通知配置列表
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
        navigate('/login');
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}/notifications`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setNotifications(data.notifications || []);
        setAvailability(data.availability || {});
        setDeliveryProof(data.delivery_proof || null);
        setQuietHours(data.quiet_hours || {});
        setQuietHoursActiveCount(data.quiet_hours_active_count || 0);
        setDigestQuiet(data.digest_quiet || null);
      } else {
        message.error(t('productNotifications.fetchFailed'));
      }
    } catch (error) {
      console.error('fetch notifications failed:', error);
      message.error(t('productNotifications.fetchFailed'));
    } finally {
      setLoading(false);
    }
  };

  // 获取通知记录
  const fetchRecords = async (notificationId: number, page: number = 1) => {
    try {
      setRecordsLoading(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(
        `${apiBaseUrl}/api/notifications/${notificationId}/records?page=${page}&page_size=10`,
        {
          headers: { 'Authorization': `Bearer ${token}` },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setRecords(data.records || []);
        setRecordFallbacks(data.fallbacks || {});
        setRecordsTotal(data.total || 0);
      }
    } catch (error) {
      console.error('fetch records failed:', error);
    } finally {
      setRecordsLoading(false);
    }
  };

  // 手动重发一条失败通知：自动重试是「等外部恢复」，这里是「我已经修好了，
  // 把丢掉的那一条补发出去」。重发失败时明确提示错误，不假装成功。
  const handleRetryRecord = async (record: NotificationRecord) => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
    try {
      const response = await fetch(`${apiBaseUrl}/api/notification-records/${record.id}/retry`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        message.error(data.error || l('重发失败', 'Retry failed'));
        return;
      }
      // 本地执行型渠道没有「服务端重发」：后端返回 local_exec + 说明。
      // 按失败弹红条会让用户以为这条渠道坏了，而它一次都没坏过。
      if (data.local_exec) {
        message.info(data.note || l('本地执行型渠道：服务端不重发，由浏览器本地送达', 'Local-exec channel: delivered in your browser, not by the server'));
      } else if (data.delivered) {
        message.success(l('已重新发送', 'Resent successfully'));
      } else {
        message.error(`${l('重发失败：渠道仍不可用', 'Resend failed: channel still unavailable')} ${data.error || ''}`);
      }
      if (selectedNotificationId) {
        fetchRecords(selectedNotificationId, recordsPage);
      }
    } catch (error) {
      console.error('retry record failed:', error);
      message.error(l('重发失败', 'Retry failed'));
    }
  };

  // 获取通知统计
  const fetchStats = async (notificationId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(
        `${apiBaseUrl}/api/notifications/${notificationId}/stats`,
        {
          headers: { 'Authorization': `Bearer ${token}` },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setStats(data.stats);
      }
    } catch (error) {
      console.error('fetch stats failed:', error);
    }
  };

  // 预览模板
  const handlePreviewTemplate = async () => {
    try {
      setPreviewLoading(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const values = form.getFieldsValue();
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/notifications/test-template`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title_template: values.title_template,
          content_template: values.content_template,
          product_name: product?.name || l('示例产品', 'Sample Product'),
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setTemplatePreview({ title: data.title, content: data.content });
      } else {
        const errorData = await response.json();
        message.error(errorData.error || l('模板预览失败', 'Template preview failed'));
      }
    } catch (error) {
      console.error('template preview failed:', error);
    } finally {
      setPreviewLoading(false);
    }
  };

  const fetchMetrics = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token || !id) return;
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}/metrics`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setMetrics(data.metrics || []);
      }
    } catch (error) {
      console.error('fetch metrics failed:', error);
    }
  };

  useEffect(() => {
    if (id) {
      fetchProduct();
      fetchNotifications();
      fetchMetrics();
    }
  }, [id]);

  // 返回产品详情页
  const handleBack = () => {
    navigate(`/products/${id}`);
  };

  // 打开创建/编辑模态框
  const handleOpenModal = (notification?: ProductNotification) => {
    setEditingNotification(notification || null);
    setTemplatePreview(null);
    if (notification) {
      const config = notificationConfigFromWire(notification.type, parseConfigObject(notification.config));
      form.setFieldsValue({
        name: notification.name,
        type: notification.type,
        enabled: notification.enabled,
        description: notification.description,
        metric_id: notification.metric_id ?? undefined,
        trigger_type: notification.trigger_type || 'any_change',
        trigger_threshold: notification.trigger_threshold || 0,
        cooldown_minutes: notification.cooldown_minutes || 0,
        digest_enabled: notification.digest_enabled ?? false,
        digest_time: notification.digest_time || '09:00',
        quiet_hours_enabled: notification.quiet_hours_enabled ?? false,
        quiet_hours_start: notification.quiet_hours_start || '22:00',
        quiet_hours_end: notification.quiet_hours_end || '08:00',
        fallback_notification_id: notification.fallback_notification_id ?? undefined,
        title_template: notification.title_template || '',
        content_template: notification.content_template || '',
        max_retries: notification.max_retries || 3,
        retry_interval: notification.retry_interval || 30,
        ...config,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        enabled: true,
        metric_id: undefined,
        trigger_type: 'any_change',
        trigger_threshold: 0,
        cooldown_minutes: 0,
        digest_enabled: false,
        digest_time: '09:00',
        quiet_hours_enabled: false,
        quiet_hours_start: '22:00',
        quiet_hours_end: '08:00',
        fallback_notification_id: undefined,
        max_retries: 3,
        retry_interval: 30,
      });
    }
    setModalVisible(true);
  };

  // 关闭模态框
  const handleCloseModal = () => {
    setModalVisible(false);
    setEditingNotification(null);
    setTemplatePreview(null);
    // 不能在这里 resetFields：Modal 的 destroyOnClose 会卸载表单字段，而表单实例
    // 仍是同一个 ref。先重置再设置，setFieldsValue 到尚未挂载的字段上不会生效，
    // 再次打开编辑框会带出上一份配置；先设置再重置，值会被立刻清空。
    // 因此这里只关闭弹窗，字段值由 handleOpenModal 显式设置。
  };

  // 打开记录模态框
  const handleOpenRecordsModal = (notificationId: number) => {
    setSelectedNotificationId(notificationId);
    setRecordsPage(1);
    fetchRecords(notificationId, 1);
    fetchStats(notificationId);
    setRecordsModalVisible(true);
  };

  // 关闭记录模态框
  const handleCloseRecordsModal = () => {
    setRecordsModalVisible(false);
    setSelectedNotificationId(null);
    setRecords([]);
    setRecordFallbacks({});
    setStats(null);
  };

  // 保存通知配置
  const handleSave = async (values: any) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
        return;
      }

      const {
        name, type, enabled, description,
        metric_id,
        trigger_type, trigger_threshold, cooldown_minutes,
        title_template, content_template,
        max_retries, retry_interval,
        // 每日摘要不是渠道配置，必须作为顶层字段提交，不能混进 config。
        digest_enabled, digest_time,
        quiet_hours_enabled, quiet_hours_start, quiet_hours_end,
        fallback_notification_id,
        ...configFields
      } = values;
      // 渠道组件用 camelCase 受控，后端结构体是 snake_case，提交前统一折算，
      // 否则存进去的 webhook_url / bot_token 等字段全是空的。
      //
      // 编辑已有配置时，表单里可能只有被改动过的字段；缺失的键沿用后端已存的
      // snake_case 值，避免保存把没碰过的字段（如 secret）抹成空。
      const wire = notificationConfigToWire(type, configFields);
      const previous = parseConfigObject(editingNotification?.config);
      const config = Object.keys(wire).length > 0 ? { ...previous, ...wire } : previous;

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const url = editingNotification
        ? `${apiBaseUrl}/api/notifications/${editingNotification.id}`
        : `${apiBaseUrl}/api/products/${id}/notifications`;
      
      const method = editingNotification ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          // 注意：显式写 key，不能展开 values。展开会把表单内部字段
          // （如渠道配置对象）和 undefined 一并送出，后端解析不到 config 会直接报错。
          name: name ?? '',
          type: type ?? '',
          enabled: Boolean(enabled),
          config,
          description: description ?? '',
          trigger_type: trigger_type ?? 'any_change',
          trigger_threshold: typeof trigger_threshold === 'number' ? trigger_threshold : 0,
          cooldown_minutes: cooldown_minutes || 0,
          metric_id: typeof metric_id === 'number' && metric_id > 0 ? metric_id : undefined,
          title_template: title_template || '',
          content_template: content_template || '',
          max_retries: max_retries && max_retries > 0 ? max_retries : 3,
          retry_interval: retry_interval && retry_interval > 0 ? retry_interval : 30,
          digest_enabled: Boolean(digest_enabled),
          digest_time: digest_time || '09:00',
          quiet_hours_enabled: Boolean(quiet_hours_enabled),
          quiet_hours_start: quiet_hours_start || '',
          quiet_hours_end: quiet_hours_end || '',
          // 清空选择（allowClear）时后端要收到 null 才能把兜底链拆掉；
          // 传 undefined 会被 JSON 直接丢掉，等于「不改」，用户就再也取消不掉。
          fallback_notification_id: typeof fallback_notification_id === 'number' ? fallback_notification_id : null,
        }),
      });

      if (response.ok) {
        message.success(editingNotification ? l('通知配置更新成功', 'Notification updated successfully') : l('通知配置创建成功', 'Notification created successfully'));
        handleCloseModal();
        fetchNotifications();
      } else {
        const errorData = await response.json();
        message.error(errorData.error || l('操作失败', 'Operation failed'));
      }
    } catch (error) {
      console.error('save notification failed:', error);
      message.error(t('productNotifications.saveFailed'));
    }
  };

  // 删除通知配置
  const handleDelete = async (notificationId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/notifications/${notificationId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        message.success(t('productNotifications.deleteSuccess'));
        fetchNotifications();
      } else {
        const errorData = await response.json();
        message.error(errorData.error || l('删除失败', 'Delete failed'));
      }
    } catch (error) {
      console.error('delete notification failed:', error);
      message.error(t('productNotifications.deleteFailed'));
    }
  };

  // 测试通知。
  // 浏览器推送由前端本地弹窗，服务端无法送达：已保存的配置也要在本地测，
  // 否则点「测试」只会拿到后端错误提示或（修复前）假的成功。
  const handleTest = async (notificationId: number) => {
    const record = notifications.find((n) => n.id === notificationId);
    if (record?.type === 'browser_push') {
      const cfg = parseConfigObject(record.config);
      sendBrowserNotification(
        (cfg.title_template as string) || l('捷音坊测试通知', 'GoodNewsRing test notification'),
        (cfg.body_template as string) || l('这是一条测试通知：指标变化时会在这里出现。', 'This is a test notification.'),
      );
      message.success(l('已发送本地测试通知（需已授权浏览器通知）', 'Local test notification sent (notification permission required)'));
      return;
    }
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/notifications/${notificationId}/test`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (response.ok) {
        message.success(t('productNotifications.testSuccess'));
      } else {
        message.error(data.error || l('测试通知发送失败', 'Test notification failed'));
      }
      // 测试结果已落库，刷新列表以更新可用性标签。
      fetchNotifications();
      return data;
    } catch (error) {
      console.error('test notification failed:', error);
      message.error(t('productNotifications.testFailed'));
    }
  };

  // 批量测试全部渠道：后端并发发送并汇总，用于快速确认「哪些渠道现在可用」。
  const [testingAll, setTestingAll] = useState(false);
  const handleTestAll = async () => {
    try {
      setTestingAll(true);
      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
        return;
      }
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/products/${id}/notifications/test-all`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) {
        message.error(data.error || l('批量测试失败', 'Batch test failed'));
        return;
      }
      const summary = data.summary || {};
      if (summary.failed > 0) {
        message.warning(l(
          `测试完成：成功 ${summary.success}，失败 ${summary.failed}，跳过 ${summary.skipped}`,
          `Done: ${summary.success} ok, ${summary.failed} failed, ${summary.skipped} skipped`,
        ));
      } else {
        message.success(l(
          `全部可用：成功 ${summary.success}，跳过 ${summary.skipped}`,
          `All available: ${summary.success} ok, ${summary.skipped} skipped`,
        ));
      }
      fetchNotifications();
    } catch (error) {
      console.error('test all failed:', error);
      message.error(t('productNotifications.testFailed'));
    } finally {
      setTestingAll(false);
    }
  };

  // 在弹窗内测试通知（无需保存）。
  // 每条渠道都要能在「配置时」真的发一条测试消息：这里只校验「类型 + 该渠道的
  // 必填项」，校验通过后交给后端 test-config 真实发送。
  // 浏览器推送是例外：它由前端本地弹窗，服务端无法送达，直接走本地测试。
  const handleTestInModal = async () => {
    try {
      const formValues = form.getFieldsValue();
      const type: string = formValues.type;
      if (!type) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }

      // 各渠道的必填校验。以前这里只校验了 type + webhook_url，
      // 邮件/Telegram/Slack 等渠道填一半就点测试时，后端拿到空配置才报错。
      const requiredByType: Record<string, Array<[string, string]>> = {
        work_wechat: [['webhook_url', l('请输入企业微信 Webhook 地址', 'Please enter the WeCom webhook URL')]],
        dingtalk: [['webhook_url', l('请输入钉钉 Webhook 地址', 'Please enter the DingTalk webhook URL')]],
        feishu: [['webhook_url', l('请输入飞书 Webhook 地址', 'Please enter the Feishu webhook URL')]],
        serverchan: [['send_key', l('请输入 Server 酱 SendKey', 'Please enter the ServerChan SendKey')]],
        bark: [['bark_config', l('请输入 Bark Device Key', 'Please enter the Bark Device Key')]],
        pushplus: [['pushplus_config', l('请输入 PushPlus Token', 'Please enter the PushPlus Token')]],
        pushdeer: [['pushdeer_config', l('请输入 PushDeer PushKey', 'Please enter the PushDeer PushKey')]],
        webhook: [['webhook_config', l('请填写 WebHook 地址', 'Please fill in the WebHook URL')]],
        email: [['email_config', l('请填写邮件收件人', 'Please fill in email recipients')]],
        telegram: [['telegram_config', l('请填写 Telegram Bot Token 与 Chat ID', 'Please fill in the Telegram Bot Token and Chat ID')]],
        slack: [['slack_config', l('请填写 Slack Webhook 地址', 'Please fill in the Slack webhook URL')]],
        discord: [['discord_config', l('请填写 Discord Webhook 地址', 'Please fill in the Discord webhook URL')]],
        ntfy: [['ntfy_config', l('请填写 ntfy Topic', 'Please fill in the ntfy topic')]],
        pushover: [['pushover_config', l('请填写 Pushover Token 与 User Key', 'Please fill in the Pushover token and user key')]],
        gotify: [['gotify_config', l('请填写 Gotify 服务地址与 Token', 'Please fill in the Gotify server and token')]],
        wxpusher: [['wxpusher_config', l('请填写 WxPusher AppToken 与 UID', 'Please fill in the WxPusher AppToken and UID')]],
        work_wechat_app: [['work_wechat_app_config', l('请填写 CorpID、Secret 与 AgentID', 'Please fill in CorpID, Secret and AgentID')]],
        google_chat: [['google_chat_config', l('请填写 Google Chat Webhook URL', 'Please enter the Google Chat webhook URL')]],
        msteams: [['msteams_config', l('请填写 Teams Webhook URL', 'Please enter the Teams webhook URL')]],
        mattermost: [['mattermost_config', l('请填写 Mattermost Webhook URL', 'Please enter the Mattermost webhook URL')]],
        rocketchat: [['rocketchat_config', l('请填写 Rocket.Chat Webhook URL', 'Please enter the Rocket.Chat webhook URL')]],
        pushbullet: [['pushbullet_config', l('请填写 Pushbullet Access Token', 'Please enter the Pushbullet Access Token')]],
        simplepush: [['simplepush_config', l('请填写 Simplepush Key', 'Please enter the Simplepush Key')]],
        zulip: [['zulip_config', l('请填写 Zulip 服务地址、邮箱、API Key 与频道', 'Please fill in the Zulip server, email, API key and stream')]],
        matrix: [['matrix_config', l('请填写 Matrix Homeserver、Access Token 与 Room ID', 'Please fill in the Matrix homeserver, access token and room ID')]],
        mastodon: [['mastodon_config', l('请填写 Mastodon 实例地址与访问令牌', 'Please fill in the Mastodon instance and access token')]],
        twilio_sms: [['twilio_sms_config', l('请填写 Twilio SID、Token、发送与接收号码', 'Please fill in Twilio SID, token, from and to numbers')]],
        qmsg: [['qmsg_config', l('请填写 Qmsg Key', 'Please enter the Qmsg key')]],
        pushme: [['pushme_config', l('请填写 PushMe PushKey', 'Please enter the PushMe PushKey')]],
        webex: [['webex_config', l('请填写 Webex Access Token 与 Room ID', 'Please fill in the Webex access token and room ID')]],
        pagerduty: [['pagerduty_config', l('请填写 PagerDuty Routing Key', 'Please enter the PagerDuty routing key')]],
        opsgenie: [['opsgenie_config', l('请填写 Opsgenie API Key', 'Please enter the Opsgenie API key')]],
        slack_bot: [['slack_bot_config', l('请填写 Slack Bot Token 与频道', 'Please fill in the Slack Bot token and channel')]],
        pushsafer: [['pushsafer_config', l('请填写 Pushsafer 私钥', 'Please enter the Pushsafer private key')]],
        feishu_app: [['feishu_app_config', l('请填写飞书 AppID、AppSecret 与接收者', 'Please fill in the Feishu AppID, AppSecret and receiver')]],
        dingtalk_app: [['dingtalk_app_config', l('请填写钉钉 AppKey、AppSecret、AgentID 与成员', 'Please fill in the DingTalk AppKey, AppSecret, AgentID and users')]],
        discord_bot: [['discord_bot_config', l('请填写 Discord Bot Token 与频道 ID', 'Please fill in the Discord Bot token and channel ID')]],
      };
      const fields = requiredByType[type] || [];
      if (fields.length > 0) {
        try {
          await form.validateFields(fields.map(([name]) => name));
        } catch {
          message.error(t('productNotifications.fillRequiredFields'));
          return;
        }
      }
      // 嵌套渠道还要确认对象里真的有值（Form.Item 只保证对象存在）。
      const nested = (key: string) => formValues[key] || {};
      const missing = (v: unknown) => !v || (typeof v === 'string' && !v.trim());
      if (type === 'webhook' && missing(nested('webhook_config').url)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'email' && (!Array.isArray(nested('email_config').recipients) || nested('email_config').recipients.length === 0)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'telegram' && (missing(nested('telegram_config').botToken) || missing(nested('telegram_config').chatId))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'slack' && missing(nested('slack_config').webhookUrl)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'discord' && missing(nested('discord_config').webhookUrl)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'bark' && missing(nested('bark_config').deviceKey)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'pushplus' && missing(nested('pushplus_config').token)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'pushdeer' && missing(nested('pushdeer_config').pushKey)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'ntfy' && missing(nested('ntfy_config').topic)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'pushover' && (missing(nested('pushover_config').token) || missing(nested('pushover_config').user))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'gotify' && (missing(nested('gotify_config').server) || missing(nested('gotify_config').token))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'wxpusher' && missing(nested('wxpusher_config').appToken)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'work_wechat_app' && (missing(nested('work_wechat_app_config').corpId) || missing(nested('work_wechat_app_config').secret) || missing(nested('work_wechat_app_config').agentId))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'pushbullet' && missing(nested('pushbullet_config').accessToken)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'zulip' && (missing(nested('zulip_config').server) || missing(nested('zulip_config').email) || missing(nested('zulip_config').apiKey) || missing(nested('zulip_config').stream))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'matrix' && (missing(nested('matrix_config').homeserver) || missing(nested('matrix_config').accessToken) || missing(nested('matrix_config').roomId))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'mastodon' && (missing(nested('mastodon_config').instance) || missing(nested('mastodon_config').accessToken))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'twilio_sms' && (missing(nested('twilio_sms_config').accountSid) || missing(nested('twilio_sms_config').authToken) || missing(nested('twilio_sms_config').from) || missing(nested('twilio_sms_config').to))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'qmsg' && missing(nested('qmsg_config').key)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'pushme' && missing(nested('pushme_config').pushKey)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'webex' && (missing(nested('webex_config').accessToken) || missing(nested('webex_config').roomId))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'pagerduty' && missing(nested('pagerduty_config').routingKey)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'opsgenie' && missing(nested('opsgenie_config').apiKey)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'slack_bot' && (missing(nested('slack_bot_config').botToken) || missing(nested('slack_bot_config').channel))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'pushsafer' && missing(nested('pushsafer_config').privateKey)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'feishu_app' && (missing(nested('feishu_app_config').appId) || missing(nested('feishu_app_config').appSecret) || missing(nested('feishu_app_config').receiveId))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'dingtalk_app' && (missing(nested('dingtalk_app_config').appKey) || missing(nested('dingtalk_app_config').appSecret) || missing(nested('dingtalk_app_config').agentId) || missing(nested('dingtalk_app_config').userIds))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'discord_bot' && (missing(nested('discord_bot_config').botToken) || missing(nested('discord_bot_config').channelId))) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      if (type === 'simplepush' && missing(nested('simplepush_config').key)) {
        message.error(t('productNotifications.fillRequiredFields'));
        return;
      }
      for (const k of ['google_chat', 'msteams', 'mattermost', 'rocketchat']) {
        if (type === k && missing(nested(`${k}_config`).webhookUrl)) {
          message.error(t('productNotifications.fillRequiredFields'));
          return;
        }
      }

      // 浏览器推送：本地新开一条系统通知，不发后端。
      if (type === 'browser_push') {
        const cfg = nested('browser_push_config');
        const title = cfg.titleTemplate || l('捷音坊测试通知', 'GoodNewsRing test notification');
        const body = cfg.bodyTemplate || l('这是一条测试通知：指标变化时会在这里出现。', 'This is a test notification.');
        sendBrowserNotification(title, body);
        message.success(l('已发送本地测试通知（需已授权浏览器通知）', 'Local test notification sent (notification permission required)'));
        return;
      }

      const { type: _t, ...rest } = formValues;
      const config: any = {};
      if (type === 'work_wechat') {
        config.webhook_url = rest.webhook_url;
      } else if (type === 'dingtalk') {
        config.webhook_url = rest.webhook_url;
        if (rest.secret) config.secret = rest.secret;
      } else if (type === 'feishu') {
        config.webhook_url = rest.webhook_url;
        if (rest.secret) config.secret = rest.secret;
      } else if (type === 'serverchan') {
        config.send_key = rest.send_key;
      } else if (type === 'webhook') {
        Object.assign(config, rest.webhook_config || {});
      } else if (type === 'email') {
        Object.assign(config, rest.email_config || {});
      } else if (type === 'telegram') {
        Object.assign(config, rest.telegram_config || {});
      } else if (type === 'slack') {
        Object.assign(config, rest.slack_config || {});
      } else if (type === 'discord') {
        Object.assign(config, rest.discord_config || {});
      } else if (type === 'bark') {
        Object.assign(config, rest.bark_config || {});
      } else if (type === 'pushplus') {
        Object.assign(config, rest.pushplus_config || {});
      } else if (type === 'pushdeer') {
        Object.assign(config, rest.pushdeer_config || {});
      } else if (type === 'ntfy') {
        Object.assign(config, channelConfigToWire(rest.ntfy_config || {}));
      } else if (type === 'pushover') {
        Object.assign(config, channelConfigToWire(rest.pushover_config || {}));
      } else if (type === 'gotify') {
        Object.assign(config, channelConfigToWire(rest.gotify_config || {}));
      } else if (type === 'wxpusher') {
        const wx = { ...channelConfigToWire(rest.wxpusher_config || {}) };
        if (typeof wx.uids === 'string') wx.uids = wx.uids.split(',').map((s: string) => s.trim()).filter(Boolean);
        if (typeof wx.topic_ids === 'string') wx.topic_ids = wx.topic_ids.split(',').map((s: string) => parseInt(s, 10)).filter((n: number) => !Number.isNaN(n));
        Object.assign(config, wx);
      } else if (type === 'work_wechat_app') {
        const wapp = { ...channelConfigToWire(rest.work_wechat_app_config || {}) };
        if (typeof wapp.agentid === 'string') wapp.agentid = parseInt(wapp.agentid, 10) || 0;
        Object.assign(config, wapp);
      } else if (type === 'pushbullet') {
        Object.assign(config, channelConfigToWire(rest.pushbullet_config || {}));
      } else if (type === 'simplepush') {
        Object.assign(config, channelConfigToWire(rest.simplepush_config || {}));
      } else if (type === 'zulip' || type === 'matrix' || type === 'mastodon') {
        Object.assign(config, channelConfigToWire(rest[`${type}_config`] || {}));
      } else if (type === 'pushsafer') {
        Object.assign(config, channelConfigToWire(rest.pushsafer_config || {}));
      } else if (type === 'feishu_app') {
        Object.assign(config, channelConfigToWire(rest.feishu_app_config || {}));
      } else if (type === 'dingtalk_app') {
        const dapp = { ...channelConfigToWire(rest.dingtalk_app_config || {}) };
        if (typeof dapp.user_ids === 'string') dapp.user_ids = dapp.user_ids.split(',').map((s: string) => s.trim()).filter(Boolean);
        if (typeof dapp.agent_id === 'string') dapp.agent_id = parseInt(dapp.agent_id, 10) || 0;
        Object.assign(config, dapp);
      } else if (type === 'discord_bot') {
        Object.assign(config, channelConfigToWire(rest.discord_bot_config || {}));
      } else if (type === 'qmsg' || type === 'pushme' || type === 'webex' || type === 'pagerduty' || type === 'opsgenie' || type === 'slack_bot') {
        Object.assign(config, channelConfigToWire(rest[`${type}_config`] || {}));
      } else if (type === 'twilio_sms') {
        const sms = { ...channelConfigToWire(rest.twilio_sms_config || {}) };
        if (typeof sms.to === 'string') sms.to = sms.to.split(',').map((s: string) => s.trim()).filter(Boolean);
        Object.assign(config, sms);
      } else if (['google_chat', 'msteams', 'mattermost', 'rocketchat'].includes(type)) {
        Object.assign(config, channelConfigToWire(rest[`${type}_config`] || {}));
      }

      // 渠道组件用 camelCase（webhookUrl / botToken …）在表单里受控，
      // 后端配置结构体是 snake_case（webhook_url / bot_token …）；
      // 保存前在这里统一折算，避免测试发送拿到空地址被判失败。
      const wireConfig = notificationConfigToWire(type, config);

      setTestingNotification(true);

      const token = localStorage.getItem('token');
      if (!token) {
        message.error(t('productNotifications.loginRequired'));
        return;
      }

      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
      const response = await fetch(`${apiBaseUrl}/api/notifications/test-config`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type, config: wireConfig }),
      });

      if (response.ok) {
        message.success(t('productNotifications.testSuccessCheck'));
      } else {
        const errorData = await response.json();
        message.error(errorData.error || l('测试通知发送失败', 'Test notification failed'));
      }
    } catch (error: any) {
      if (error.errorFields) {
        message.error(t('productNotifications.fillRequiredFields'));
      } else {
        console.error('test notification failed:', error);
        message.error(t('productNotifications.testFailed'));
      }
    } finally {
      setTestingNotification(false);
    }
  };

  // 渲染配置字段
  const renderConfigFields = (type: string) => {
    switch (type) {
      case 'work_wechat':
        return (
          <Form.Item
            name="webhook_url"
            label="Webhook URL"
            rules={[{ required: true, message: l('请输入企业微信机器人Webhook URL', 'Please enter Work WeChat bot Webhook URL') }]}
          >
            <Input placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..." />
          </Form.Item>
        );
      case 'dingtalk':
        return (
          <>
            <Form.Item
              name="webhook_url"
              label="Webhook URL"
              rules={[{ required: true, message: l('请输入钉钉群机器人Webhook URL', 'Please enter DingTalk bot Webhook URL') }]}
            >
              <Input placeholder="https://oapi.dingtalk.com/robot/send?access_token=..." />
            </Form.Item>
            <Form.Item name="secret" label={l('密钥', 'Secret')} help={l('可选，用于加签验证', 'Optional, used for signature verification')}>
              <Input placeholder="SEC..." />
            </Form.Item>
          </>
        );
      case 'feishu':
        return (
          <>
            <Form.Item
              name="webhook_url"
              label="Webhook URL"
              rules={[{ required: true, message: l('请输入飞书群机器人Webhook URL', 'Please enter Feishu bot Webhook URL') }]}
            >
              <Input placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/..." />
            </Form.Item>
            <Form.Item name="secret" label={l('密钥', 'Secret')} help={l('可选，用于签名验证', 'Optional, used for signature verification')}>
              <Input placeholder={l('密钥', 'Secret')} />
            </Form.Item>
          </>
        );
      case 'serverchan':
        return (
          <Form.Item
            name="send_key"
            label="SendKey"
            extra={l(
              '旧版 SendKey 以 SCT 开头，Server酱³ 以 sctp 开头；两种都会自动选到对应端点。',
              'Legacy keys start with SCT; ServerChan³ keys start with sctp. The endpoint is chosen automatically.',
            )}
            rules={[
              { required: true, message: l('请输入Server酱SendKey', 'Please enter ServerChan SendKey') },
              { min: 8, message: l('SendKey 长度不足，请检查是否复制完整', 'SendKey looks incomplete, please copy the full key') },
            ]}
          >
            <Input placeholder="SCT... / sctp..." />
          </Form.Item>
        );
      case 'bark':
        return (
          <Form.Item name="bark_config" label={l('Bark 配置', 'Bark Configuration')}>
            <BarkConfig />
          </Form.Item>
        );
      case 'ntfy':
        return (
          <Form.Item name="ntfy_config" label={l('ntfy 配置', 'ntfy Configuration')}>
            <NtfyConfig />
          </Form.Item>
        );
      case 'pushover':
        return (
          <Form.Item name="pushover_config" label={l('Pushover 配置', 'Pushover Configuration')}>
            <PushoverConfig />
          </Form.Item>
        );
      case 'gotify':
        return (
          <Form.Item name="gotify_config" label={l('Gotify 配置', 'Gotify Configuration')}>
            <GotifyConfig />
          </Form.Item>
        );
      case 'wxpusher':
        return (
          <Form.Item name="wxpusher_config" label={l('WxPusher 配置', 'WxPusher Configuration')}>
            <WxPusherConfig />
          </Form.Item>
        );
      case 'work_wechat_app':
        return (
          <Form.Item name="work_wechat_app_config" label={l('企业微信应用消息配置', 'WeCom App Message')}>
            <WorkWechatAppConfig />
          </Form.Item>
        );
      case 'google_chat':
        return (
          <Form.Item name="google_chat_config" label={l('Google Chat 配置', 'Google Chat Configuration')}>
            <GoogleChatConfig />
          </Form.Item>
        );
      case 'msteams':
        return (
          <Form.Item name="msteams_config" label={l('Teams 配置', 'Teams Configuration')}>
            <MSTeamsConfig />
          </Form.Item>
        );
      case 'mattermost':
        return (
          <Form.Item name="mattermost_config" label={l('Mattermost 配置', 'Mattermost Configuration')}>
            <MattermostConfig />
          </Form.Item>
        );
      case 'rocketchat':
        return (
          <Form.Item name="rocketchat_config" label={l('Rocket.Chat 配置', 'Rocket.Chat Configuration')}>
            <RocketChatConfig />
          </Form.Item>
        );
      case 'pushbullet':
        return (
          <Form.Item name="pushbullet_config" label={l('Pushbullet 配置', 'Pushbullet Configuration')}>
            <PushbulletConfig />
          </Form.Item>
        );
      case 'simplepush':
        return (
          <Form.Item name="simplepush_config" label={l('Simplepush 配置', 'Simplepush Configuration')}>
            <SimplepushConfig />
          </Form.Item>
        );
      case 'zulip':
        return (
          <Form.Item name="zulip_config" label={l('Zulip 配置', 'Zulip Configuration')}>
            <ZulipConfig />
          </Form.Item>
        );
      case 'matrix':
        return (
          <Form.Item name="matrix_config" label={l('Matrix 配置', 'Matrix Configuration')}>
            <MatrixConfig />
          </Form.Item>
        );
      case 'mastodon':
        return (
          <Form.Item name="mastodon_config" label={l('Mastodon 配置', 'Mastodon Configuration')}>
            <MastodonConfig />
          </Form.Item>
        );
      case 'twilio_sms':
        return (
          <Form.Item name="twilio_sms_config" label={l('Twilio 短信配置', 'Twilio SMS Configuration')}>
            <TwilioSmsConfig />
          </Form.Item>
        );
      case 'qmsg':
        return (
          <Form.Item name="qmsg_config" label={l('Qmsg 配置', 'Qmsg Configuration')}>
            <QmsgConfig />
          </Form.Item>
        );
      case 'pushme':
        return (
          <Form.Item name="pushme_config" label={l('PushMe 配置', 'PushMe Configuration')}>
            <PushMeConfig />
          </Form.Item>
        );
      case 'webex':
        return (
          <Form.Item name="webex_config" label={l('Webex 配置', 'Webex Configuration')}>
            <WebexConfig />
          </Form.Item>
        );
      case 'pagerduty':
        return (
          <Form.Item name="pagerduty_config" label={l('PagerDuty 配置', 'PagerDuty Configuration')}>
            <PagerDutyConfig />
          </Form.Item>
        );
      case 'opsgenie':
        return (
          <Form.Item name="opsgenie_config" label={l('Opsgenie 配置', 'Opsgenie Configuration')}>
            <OpsGenieConfig />
          </Form.Item>
        );
      case 'slack_bot':
        return (
          <Form.Item name="slack_bot_config" label={l('Slack Bot 配置', 'Slack Bot Configuration')}>
            <SlackBotConfig />
          </Form.Item>
        );
      case 'pushsafer':
        return (
          <Form.Item name="pushsafer_config" label={l('Pushsafer 配置', 'Pushsafer Configuration')}>
            <PushsaferConfig />
          </Form.Item>
        );
      case 'feishu_app':
        return (
          <Form.Item name="feishu_app_config" label={l('飞书应用消息配置', 'Feishu App Message')}>
            <FeishuAppConfig />
          </Form.Item>
        );
      case 'dingtalk_app':
        return (
          <Form.Item name="dingtalk_app_config" label={l('钉钉应用消息配置', 'DingTalk App Message')}>
            <DingTalkAppConfig />
          </Form.Item>
        );
      case 'discord_bot':
        return (
          <Form.Item name="discord_bot_config" label={l('Discord Bot 配置', 'Discord Bot Configuration')}>
            <DiscordBotConfig />
          </Form.Item>
        );
      case 'pushplus':
        return (
          <Form.Item name="pushplus_config" label={l('PushPlus 配置', 'PushPlus Configuration')}>
            <PushPlusConfig />
          </Form.Item>
        );
      case 'pushdeer':
        return (
          <Form.Item name="pushdeer_config" label={l('PushDeer 配置', 'PushDeer Configuration')}>
            <PushDeerConfig />
          </Form.Item>
        );
      case 'webhook':
        return (
          <Form.Item name="webhook_config" label={l('WebHook 配置', 'Webhook Configuration')}>
            <WebHookConfig />
          </Form.Item>
        );
      case 'email':
        return (
          <Form.Item name="email_config" label={l('邮件配置', 'Email Configuration')}>
            <EmailConfig />
          </Form.Item>
        );
      case 'telegram':
        return (
          <Form.Item name="telegram_config" label={l('Telegram 配置', 'Telegram Configuration')}>
            <TelegramConfig />
          </Form.Item>
        );
      case 'slack':
        return (
          <Form.Item name="slack_config" label={l('Slack 配置', 'Slack Configuration')}>
            <SlackConfig />
          </Form.Item>
        );
      case 'discord':
        return (
          <Form.Item name="discord_config" label={l('Discord 配置', 'Discord Configuration')}>
            <DiscordConfig />
          </Form.Item>
        );
      case 'browser_push':
        return (
          <Form.Item name="browser_push_config" label={l('浏览器推送配置', 'Browser Push Configuration')}>
            <BrowserPushConfig />
          </Form.Item>
        );
      default:
        return null;
    }
  };

  // 渲染触发条件配置
  const renderTriggerFields = () => (
    <Collapse ghost>
      <Panel header={<><SettingOutlined /> {l('触发条件配置', 'Trigger Configuration')}</>} key="trigger">
        <Form.Item
          name="metric_id"
          label={l('生效指标', 'Scope')}
          tooltip={l('选择只对某个指标生效（例如只推 Star）；留空表示产品全部指标', 'Limit to one metric (e.g. Star only); leave empty for all metrics')}
        >
          <Select allowClear placeholder={l('全部指标', 'All metrics')}>
            {metrics.map(m => (
              <Select.Option key={m.id} value={m.id}>
                {m.name}（{m.type}）
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          name="trigger_type"
          label={l('触发类型', 'Trigger Type')}
          tooltip={l('选择何时触发通知', 'Choose when to trigger notifications')}
        >
          <Select>
            {triggerTypes.map(t => (
              <Select.Option key={t.value} value={t.value}>
                <div>
                  <div>{t.label}</div>
                  <Text type="secondary" style={{ fontSize: 12 }}>{t.description}</Text>
                </div>
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item dependencies={['trigger_type']}>
          {({ getFieldValue }) => {
            const triggerType = getFieldValue('trigger_type');
            if (triggerType === 'absolute') {
              return (
                <Form.Item
                  name="trigger_threshold"
                  label={l('绝对阈值', 'Absolute Threshold')}
                  tooltip={l('变化量超过此值时触发通知', 'Trigger when change exceeds this value')}
                >
                  <InputNumber min={0} style={{ width: '100%' }} placeholder={l('例如: 10', 'e.g. 10')} />
                </Form.Item>
              );
            }
            if (triggerType === 'relative') {
              return (
                <Form.Item
                  name="trigger_threshold"
                  label={l('相对阈值 (%)', 'Relative Threshold (%)')}
                  tooltip={l('变化百分比超过此值时触发通知', 'Trigger when change percentage exceeds this value')}
                >
                  <InputNumber min={0} max={100} style={{ width: '100%' }} placeholder={l('例如: 5', 'e.g. 5')} />
                </Form.Item>
              );
            }
            return null;
          }}
        </Form.Item>

        <Form.Item
          name="cooldown_minutes"
          label={l('静默期 (分钟)', 'Cooldown (minutes)')}
          tooltip={l('同一指标在静默期内不会重复发送通知', 'Do not send repeated notifications during cooldown')}
          extra={l('静默期只防连续刷屏：设 60 分钟也挡不住整夜每小时响一次。要夜里别吵，用下面的「夜间勿扰」。', 'Cooldown only stops rapid repeats; it cannot keep an entire night quiet. Use Quiet hours below for that.')}
        >
          <InputNumber min={0} style={{ width: '100%' }} placeholder={l('0 表示不限制', '0 means no limit')} />
        </Form.Item>

        {/* 夜间勿扰：窗口内命中触发的通知不立即发，攒到窗口结束补发一条。
            「晚上 10 点到早上 8 点别叫醒我」是静默期表达不了的诉求。 */}
        <Form.Item name="quiet_hours_enabled" label={l('夜间勿扰', 'Quiet hours')} valuePropName="checked"
          extra={l('窗口内不推送，改为窗口结束后补发（同一晚的多次变化合并成一条）', 'Hold notifications during this window; send one catch-up when it ends')}>
          <Switch checkedChildren={l('开启', 'On')} unCheckedChildren={l('关闭', 'Off')} />
        </Form.Item>
        <Form.Item noStyle shouldUpdate={(prev, cur) => prev.quiet_hours_enabled !== cur.quiet_hours_enabled}>
          {({ getFieldValue }) => getFieldValue('quiet_hours_enabled') ? (
            <Row gutter={24}>
              <Col span={12}>
                <Form.Item name="quiet_hours_start" label={l('从', 'From')} rules={[{ required: true, message: l('请填写开始时间', 'Start time is required') }]}
                  extra={l('HH:MM，服务器本地时间', 'HH:MM, server local time')}>
                  <Input placeholder="22:00" data-testid="quiet-hours-start" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="quiet_hours_end" label={l('到', 'To')} rules={[{ required: true, message: l('请填写结束时间', 'End time is required') }]}
                  extra={l('可以跨午夜，例如 22:00 → 08:00', 'May cross midnight, e.g. 22:00 to 08:00')}>
                  <Input placeholder="08:00" data-testid="quiet-hours-end" />
                </Form.Item>
              </Col>
            </Row>
          ) : null}
        </Form.Item>
        {/* 兜底链：这条渠道发不出去时改由哪条渠道送达。
            解决的真实痛点是「主渠道 401 了，当天就彻底收不到提醒」——
            站内告警只能事后告诉你坏了，不能把那条消息送到你手上。 */}
        <Form.Item
          name="fallback_notification_id"
          label={l('发不出去时改由谁送达', 'Fallback channel')}
          extra={l(
            '主力失败（可重试类错误）时按这条链继续试，成功即停；留空则保持现状，失败就是失败。被选中的渠道不会自己单独发，只在这里兜底。',
            'If this channel fails with a retryable error, try it next; kept empty means current behavior (failure stays failure). The chosen channel will not fire on its own.',
          )}
        >
          <Select
            data-testid="notification-fallback-select"
            allowClear
            placeholder={l('不配置（失败即失败）', 'Not configured')}
            options={notifications
              .filter(n => n.id !== editingNotification?.id && n.type !== 'browser_push')
              .map(n => ({
                value: n.id,
                label: `${n.name} (${notificationTypes.find(o => o.value === n.type)?.label || n.type})`,
                // 链上应该是「还能发」的渠道；停用的不能被选成兜底。
                disabled: !n.enabled,
              }))}
            notFoundContent={l('还没有别的渠道可选', 'No other channel available')}
          />
        </Form.Item>
      </Panel>
    </Collapse>
  );

  // 渲染模板配置
  const renderTemplateFields = () => (
    <Collapse ghost>
      <Panel header={<><EditOutlined /> {l('自定义模板', 'Custom Templates')}</>} key="template">
        <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
          {l('支持变量', 'Supported variables')}: {'${product_name}'}, {'${metric_name}'}, {'${old_value}'}, {'${new_value}'},
          {'${change_value}'}, {'${change_percent}'}, {'${unit}'}, {'${timestamp}'}, {'${dashboard_url}'}, {'${product_url}'}
        </Text>
        
        <Form.Item name="title_template" label={l('标题模板', 'Title Template')}>
          <Input placeholder={l('留空使用默认模板，例如: 🔔 ${product_name} - 指标变更通知', 'Leave empty to use default template, e.g. 🔔 ${product_name} - Metric Change Notification')} />
        </Form.Item>

        <Form.Item name="content_template" label={l('内容模板', 'Content Template')}>
          <TextArea
            rows={4}
            placeholder={l('留空使用默认模板', 'Leave empty to use default template')}
          />
        </Form.Item>

        <Space>
          <Button onClick={handlePreviewTemplate} loading={previewLoading}>
            {l('预览模板', 'Preview Template')}
          </Button>
        </Space>

        {templatePreview && (
          <Card size="small" style={{ marginTop: 16 }} title={t('productNotifications.templatePreviewTitle')}>
            <Paragraph strong>{templatePreview.title}</Paragraph>
            <Paragraph style={{ whiteSpace: 'pre-wrap' }}>{templatePreview.content}</Paragraph>
          </Card>
        )}
      </Panel>
    </Collapse>
  );

  // 渲染重试配置
  const renderRetryFields = () => (
    <Collapse ghost>
      <Panel header={<><SyncOutlined /> {l('重试配置', 'Retry Settings')}</>} key="retry">
        <Form.Item
          name="max_retries"
          label={l('最大重试次数', 'Max Retry Attempts')}
          tooltip={l('发送失败后的最大重试次数', 'Maximum retries after failure')}
        >
          <InputNumber min={0} max={10} style={{ width: '100%' }} />
        </Form.Item>

        <Form.Item
          name="retry_interval"
          label={l('初始重试间隔 (秒)', 'Initial Retry Interval (seconds)')}
          tooltip={l('首次重试的等待时间，后续重试会指数增长', 'Wait time before first retry; subsequent retries use exponential backoff')}
        >
          <InputNumber min={10} max={3600} style={{ width: '100%' }} />
        </Form.Item>
      </Panel>
    </Collapse>
  );

  const columns = [
    {
      title: l('名称', 'Name'),
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: ProductNotification) => (
        <div>
          <Text strong>{text}</Text>
          {record.metric_id ? (
            <Tag color="blue" style={{ marginLeft: 6 }}>
              {metrics.find(m => m.id === record.metric_id)?.name || `#${record.metric_id}`}
            </Tag>
          ) : (
            <Tag style={{ marginLeft: 6 }}>{l('全部指标', 'All metrics')}</Tag>
          )}
          {record.description && (
            <div>
              <Text type="secondary" style={{ fontSize: '12px' }}>
                {record.description}
              </Text>
            </div>
          )}
        </div>
      ),
    },
    {
      title: l('类型', 'Type'),
      dataIndex: 'type',
      key: 'type',
      render: (type: string, record: ProductNotification) => {
        const typeInfo = notificationTypes.find(t => t.value === type);
        // 「谁是谁的后备」要在这里看得见：只配了主次却不知道生效没有，
        // 用户无法确认「主渠道挂了到底有没有人会接住」。
        const fallbackTo = record.fallback_notification_id
          ? notifications.find(n => n.id === record.fallback_notification_id)
          : undefined;
        const guardedBy = notifications.find(n => n.fallback_notification_id === record.id);
        return (
          <>
            <Tag color={typeInfo?.color}>{typeInfo?.label}</Tag>
            {record.fallback_notification_id ? (
              <Tooltip title={l(
                `这条渠道失败时，改由「${fallbackTo?.name || `#${record.fallback_notification_id}`}」送达`,
                `If this fails, "${fallbackTo?.name || `#${record.fallback_notification_id}`}" delivers instead`,
              )}>
                <Tag color="orange" data-testid="has-fallback-tag">
                  {l(`后备 → ${fallbackTo?.name || `#${record.fallback_notification_id}`}`, `Fallback → ${fallbackTo?.name || `#${record.fallback_notification_id}`}`)}
                </Tag>
              </Tooltip>
            ) : null}
            {guardedBy ? (
              <Tooltip title={l(
                `「${guardedBy.name}」发不出去时由这条兜底`,
                `Delivers when "${guardedBy.name}" fails`,
              )}>
                <Tag color="default" data-testid="is-fallback-tag">
                  {l(`兜底「${guardedBy.name}」`, `Covers "${guardedBy.name}"`)}
                </Tag>
              </Tooltip>
            ) : null}
          </>
        );
      },
    },
    {
      title: l('触发条件', 'Trigger'),
      key: 'trigger',
      render: (_: any, record: ProductNotification) => {
        const triggerInfo = triggerTypes.find(t => t.value === record.trigger_type);
        return (
          <Tooltip title={triggerInfo?.description}>
            <Tag>
              {triggerInfo?.label || l('任意变化', 'Any change')}
              {record.trigger_type !== 'any_change' && ` (${record.trigger_threshold}${record.trigger_type === 'relative' ? '%' : ''})`}
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: l('状态', 'Status'),
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean, record: ProductNotification) => {
        const quiet = quietHours[record.id];
        const inQuiet = enabled && quiet?.enabled && quiet.in_quiet_hours;
        return (
          <Space direction="vertical" size={2}>
            <Tag color={enabled ? 'green' : 'red'}>
              {enabled ? l('启用', 'Enabled') : l('禁用', 'Disabled')}
            </Tag>
            {inQuiet ? (
              // 用户此刻最想知道的是「现在为什么没响、什么时候会响」，
              // 所以直接写补发时刻，而不是只挂一个「勿扰」标签。
              <Tooltip title={l(
                `夜间勿扰 ${quiet.start}–${quiet.end}：这段时间内命中的变化会在 ${quiet.resume_at} 补发一条`,
                `Quiet hours ${quiet.start}-${quiet.end}: changes are delivered at ${quiet.resume_at}`,
              )}>
                <Tag color="blue" data-testid="quiet-hours-tag">
                  {l(`勿扰中（${quiet.resume_at} 后补发）`, `Quiet (delivers at ${quiet.resume_at})`)}
                </Tag>
              </Tooltip>
            ) : null}
          </Space>
        );
      },
    },
    {
      title: l('可用性', 'Availability'),
      key: 'availability',
      render: (_: any, record: ProductNotification) => {
        const summary = availability[record.id];
        const level: Availability = summary?.availability || 'unknown';
        const meta = AVAILABILITY[level];
        const since = summary?.last_manual_at || summary?.last_failure_at || summary?.last_success_at;
        // 浏览器推送这类本地执行型渠道没有服务端送达证据：不显示时间戳、
        // 不显示「成功率」，Tooltip 直接说明它在浏览器里生效，避免用户拿
        // 一条历史的假失败记录去「修渠道」。
        const tip = level === 'local'
          ? l(
              '送达发生在你自己的浏览器里（大屏开着才会弹），服务端不投递，因此不判可用或失败',
              'Delivered inside your own browser while the dashboard is open; the server never sends this channel, so it is neither OK nor broken',
            )
          : [
              summary?.last_manual_at ? `${l('最近测试', 'Last tested')}: ${new Date(summary.last_manual_at).toLocaleString()}` : null,
              summary?.last_error ? `${l('最近错误', 'Last error')}: ${summary.last_error}` : null,
              !summary?.last_manual_at && record.total_sent > 0 ? `${l('成功率', 'Success rate')}: ${record.success_rate.toFixed(1)}%` : null,
            ].filter(Boolean).join('\n');
        return (
          <Tooltip title={tip || l('尚未测试', 'Not tested yet')}>
            <Tag
              color={meta.color}
              icon={level === 'broken' ? <CloseCircleOutlined /> : level === 'unknown' || level === 'local' ? undefined : <CheckCircleOutlined />}
            >
              {l(meta.zh, meta.en)}
            </Tag>
            {since && level !== 'local' && <div><Text type="secondary" style={{ fontSize: 11 }}>{new Date(since).toLocaleString()}</Text></div>}
          </Tooltip>
        );
      },
    },
    {
      title: l('操作', 'Actions'),
      key: 'actions',
      render: (_: any, record: ProductNotification) => (
        <Space>
          <Button type="link" icon={<HistoryOutlined />} onClick={() => handleOpenRecordsModal(record.id)} size="small">
            {l('记录', 'Records')}
          </Button>
          <Button type="link" icon={<ExperimentOutlined />} onClick={() => handleTest(record.id)} size="small">
            {l('测试', 'Test')}
          </Button>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} size="small">
            {l('编辑', 'Edit')}
          </Button>
          <Popconfirm
            title={t('productNotifications.deleteConfirm')}
            onConfirm={() => handleDelete(record.id)}
            okText={t('common.confirm')}
            cancelText={t('common.cancel')}
          >
            <Button type="link" danger icon={<DeleteOutlined />} size="small">
              {l('删除', 'Delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // 兜底结论必须分两档说：主力挂了但后备送到了（消息没丢，不用你做什么）
  // 和全部失败（消息真丢了，要手动补发）。都渲染成「发送失败」会让用户白补发一次。
  const renderFallbackNote = (landing?: FallbackLanding) => {
    if (!landing || !landing.kind) return null;
    const attempts = landing.attempts || [];
    const attemptLines = attempts.length > 0 ? (
      <ul style={{ margin: '4px 0 0', paddingInlineStart: 18 }}>
        {attempts.map((a, i) => (
          <li key={`${a.notification_id}-${i}`}>
            {l('渠道', 'Channel')}「{a.notification_name}」{l('失败原因', 'error')}：{a.error}
            {a.retryable ? l('（可重试）', ' (retryable)') : l('（不可重试）', ' (not retryable)')}
          </li>
        ))}
      </ul>
    ) : null;

    if (landing.kind === 'fallback_delivered') {
      return (
        <Alert
          data-testid="record-fallback-note"
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={l(
            `主力渠道「${landing.primary_name}」没发出去，这条由后备渠道「${landing.delivered_by_name}」送达`,
            `Primary channel "${landing.primary_name}" failed; this one was delivered by fallback channel "${landing.delivered_by_name}"`,
          )}
          description={
            <>
              {l(
                '消息没有丢，不用手动补发。修好主力渠道后，后续通知会自动改回它。',
                'Nothing was lost, no manual resend needed. Once the primary channel is fixed, later notifications go back to it.',
              )}
              {attemptLines}
            </>
          }
        />
      );
    }
    return (
      <Alert
        data-testid="record-fallback-all-failed-note"
        type="error"
        showIcon
        style={{ marginBottom: 12 }}
        message={l(
          `主力渠道「${landing.primary_name}」和后备渠道都没送达，这条消息丢了`,
          `Primary channel "${landing.primary_name}" and its fallback channels all failed — this message was lost`,
        )}
        description={
          <>
            {l(
              '修好渠道后，可以在记录列表里点「重发」把这一条补上。',
              'After fixing the channel, use "Resend" in the record list to deliver this one.',
            )}
            {attemptLines}
          </>
        }
      />
    );
  };

  const recordColumns = [
    {
      title: l('状态', 'Status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string, record: NotificationRecord) => {
        const fb = recordFallbacks[record.id];
        return (
          <>
            <Tag color={statusColors[status]}>{statusLabels[status]}</Tag>
            {/* 列表这一行就要能看出「不是它自己送的」：后备送达的记录状态是成功，
                光看「成功」两个字会以为主渠道好好的。 */}
            {fb?.kind === 'fallback_delivered' && (
              <Tooltip title={l(
                `主力渠道「${fb.primary_name}」没发出去，这条由后备渠道「${fb.delivered_by_name}」送达`,
                `Primary "${fb.primary_name}" failed; delivered by "${fb.delivered_by_name}"`,
              )}>
                <Tag color="orange" data-testid="record-fallback-tag">
                  {l('后备送达', 'Fallback')}
                </Tag>
              </Tooltip>
            )}
            {fb?.kind === 'all_failed' && (
              <Tag color="red" data-testid="record-all-failed-tag">
                {l('全部失败', 'All failed')}
              </Tag>
            )}
          </>
        );
      },
    },
    {
      title: l('发送时间', 'Sent At'),
      dataIndex: 'created_at',
      key: 'created_at',
      render: (time: string) => new Date(time).toLocaleString(),
    },
    {
      // 来源：没有这一列时，一条摘要记录和一条指标提醒长得一模一样，
      // 用户无法回答「昨晚的日报发出去了吗」。
      title: l('来源', 'Source'),
      dataIndex: 'trigger',
      key: 'trigger',
      render: (trigger?: string) => {
        switch (trigger) {
          case 'digest':
            return <Tag color="blue">{l('每日摘要', 'Daily digest')}</Tag>;
          case 'manual':
            return <Tag>{l('手动测试', 'Manual test')}</Tag>;
          default:
            return <Tag color="geekblue">{l('指标触发', 'Metric trigger')}</Tag>;
        }
      },
    },
    {
      title: l('重试次数', 'Retries'),
      dataIndex: 'retry_count',
      key: 'retry_count',
    },
    {
      title: l('错误信息', 'Error'),
      dataIndex: 'error_message',
      key: 'error_message',
      ellipsis: true,
      render: (text: string) => text || '-',
    },
    {
      title: l('操作', 'Actions'),
      key: 'actions',
      render: (_: any, record: NotificationRecord) => (
        <Space size="small">
        {(record.status === 'failed' || record.status === 'retrying') && (
          <Tooltip title={l('手动重发这一条', 'Resend this record')}>
            <Button
              type="link"
              icon={<RedoOutlined />}
              size="small"
              onClick={() => handleRetryRecord(record)}
            >
              {l('重发', 'Resend')}
            </Button>
          </Tooltip>
        )}
        <Tooltip title={t('productNotifications.viewDetail')}>
          <Button
            type="link"
            icon={<EyeOutlined />}
            size="small"
            onClick={() => {
              Modal.info({
                title: t('productNotifications.recordDetailTitle'),
                width: 600,
                content: (
                  <div>
                    <Paragraph><Text strong>{l('状态', 'Status')}:</Text> {statusLabels[record.status]}</Paragraph>
                    {renderFallbackNote(recordFallbacks[record.id])}
                    <Paragraph><Text strong>{l('发送时间', 'Sent At')}:</Text> {new Date(record.created_at).toLocaleString()}</Paragraph>
                    <Paragraph><Text strong>{l('重试次数', 'Retries')}:</Text> {record.retry_count}</Paragraph>
                    {record.error_message && (
                      <Paragraph><Text strong>{l('错误信息', 'Error')}:</Text> {record.error_message}</Paragraph>
                    )}
                    {record.next_retry_at && (
                      <Paragraph>
                        <Text strong>
                          {record.status === 'deferred'
                            ? l('补发时刻', 'Resume At')
                            : l('下次重试', 'Next Retry')}:
                        </Text>{' '}
                        {new Date(record.next_retry_at).toLocaleString()}
                      </Paragraph>
                    )}
                    {/* 本地执行型渠道的说明就在 response_payload 里：不展示等于白写，
                        用户只看到「浏览器内送达」这个标签，却不知道为什么服务端没发。 */}
                    {record.status === 'local_exec' && record.response_payload && (
                      <Paragraph data-testid="record-local-exec-note">
                        <Text strong>{l('说明', 'Note')}:</Text> {record.response_payload}
                      </Paragraph>
                    )}
                    {/* 夜间勿扰推迟的记录如果补发失败了（status=failed），
                        response_payload 里那句「推迟到 08:00 补发」必须留着展示：
                        否则用户看到「发送失败 + 401」，会以为白天也在一直失败，
                        而真实情况是「这条本来就排在今早补发」。 */}
                    {record.status === 'failed' && record.response_payload && (
                      <Paragraph data-testid="record-deferred-note">
                        <Text strong>{l('说明', 'Note')}:</Text> {record.response_payload}
                      </Paragraph>
                    )}
                    {/* 折叠的账不看状态：补发失败后 status 变成 failed，
                        但那「一夜 2 次变化、合计 +50」的事实没变。
                        只在 deferred 时展示，失败的那一刻恰好把这句话弄丢了。 */}
                    {(record.deferred_count ?? 0) >= 2 && (
                      <Paragraph data-testid="record-deferred-folded">
                        <Text strong>
                          {record.status === 'failed'
                            ? l('夜里攒的（补发失败）', 'Folded overnight (resend failed)')
                            : l('夜间折叠', 'Folded Overnight')}:
                        </Text>{' '}
                        {(() => {
                          const count = record.deferred_count ?? 0;
                          const change = record.deferred_change ?? 0;
                          const signed = `${change > 0 ? '+' : ''}${change}`;
                          return l(
                            `共 ${count} 次变化，合计 ${signed}`,
                            `${count} changes overnight, total ${signed}`,
                          );
                        })()}
                      </Paragraph>
                    )}
                  </div>
                ),
              });
            }}
          />
        </Tooltip>
        </Space>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="product-notifications-loading">
        <Spin size="large" />
        <p>{t('common.loading')}</p>
      </div>
    );
  }

  return (
    <div className="product-notifications">
      <Breadcrumb
        items={[
          { title: t('productNotifications.breadcrumbProducts'), path: '/products' },
          { title: product?.name || t('productNotifications.breadcrumbProductDetail'), path: `/products/${id}` },
          { title: t('productNotifications.breadcrumbExternalNotifications') },
        ]}
      />

      <div className="product-notifications-header">
        <div className="header-left">
          <Button icon={<ArrowLeftOutlined />} onClick={handleBack} className="back-button">
            {t('productNotifications.back')}
          </Button>
          <div className="header-info">
            <Title level={2} className="page-title">
              <NotificationOutlined style={{ marginRight: 8 }} />
              {t('productNotifications.pageTitle')}
            </Title>
            <Text type="secondary">
              {t('productNotifications.pageDescription', { productName: product?.name || '-' })}
            </Text>
          </div>
        </div>
        <div className="header-actions">
          <Space>
            <Button icon={<ExperimentOutlined />} onClick={handleTestAll} loading={testingAll}>
              {l('全部测试', 'Test all')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()} size="large">
              {t('productNotifications.addNotification')}
            </Button>
          </Space>
        </div>
      </div>

      {deliveryProof ? (() => {
        const s = proofSentence(deliveryProof, l, i18n.language === 'en-US' ? 'en-US' : 'zh-CN');
        return (
          <Alert
            className="delivery-proof"
            type={s.level}
            showIcon
            data-testid="delivery-proof"
            message={s.text}
            description={s.detail}
          />
        );
      })() : null}

      {quietHoursActiveCount > 0 ? (
        <Alert
          className="quiet-hours-banner"
          type="info"
          showIcon
          banner
          data-testid="quiet-hours-banner"
          message={l(
            `${quietHoursActiveCount} 个渠道正处于夜间勿扰，这段时间的变化会在窗口结束后补发`,
            `${quietHoursActiveCount} channel(s) are in quiet hours; changes will be delivered after the window ends`,
          )}
        />
      ) : null}

      {(() => {
        // 日报与勿扰互相知道：两条事实分别渲染——
        //  （a）某渠道的日报时刻恒定落在自己的勿扰窗口里：这是个配置坑，用户不改就天天推迟；
        //  （b）此刻记录表里躺着 N 条还没发出去的日报：这是当下状态，窗口结束会自动补。
        // 拆成两句而不是合成一句：前者要用户去改配置，后者只要等。
        const conflictList = digestQuiet?.channels || [];
        const pending = digestQuiet?.pending_deferred || 0;
        if (conflictList.length === 0 && pending === 0) return null;
        const conflictText = conflictList.length
          ? l(
            `${conflictList.length} 个渠道的日报时刻落在夜间勿扰窗口内（${conflictList
              .map(c => `${c.name} ${c.digest_time} → ${c.resume_at}`)
              .join('，')}），每天都会推迟到窗口结束才发`,
            `${conflictList.length} channel(s) send their digest inside the quiet-hours window (${conflictList
              .map(c => `${c.name} ${c.digest_time} → ${c.resume_at}`)
              .join(', ')}); each day's digest is pushed to the end of the window`,
          )
          : '';
        const pendingText = pending > 0
          ? l(
            `${pending} 条日报正等待勿扰窗口结束补发`,
            `${pending} digest(s) are waiting for the quiet-hours window to end`,
          )
          : '';
        return (
          <Alert
            className="digest-quiet-banner"
            type={conflictList.length > 0 ? 'warning' : 'info'}
            showIcon
            banner
            data-testid="digest-quiet-banner"
            message={[conflictText, pendingText].filter(Boolean).join('；')}
          />
        );
      })()}

      <Card className="notifications-card">
        <Table
          columns={columns}
          dataSource={notifications}
          rowKey="id"
          pagination={false}
          locale={{ emptyText: t('productNotifications.emptyNotifications') }}
        />
      </Card>

      {/* 创建/编辑模态框 */}
      <Modal
        title={editingNotification ? t('productNotifications.editNotificationTitle') : t('productNotifications.addNotificationTitle')}
        open={modalVisible}
        onCancel={handleCloseModal}
        footer={null}
        width={860}
        destroyOnClose
        className="notification-config-modal"
      >
        <Form 
          form={form} 
          layout="vertical" 
          onFinish={handleSave} 
          initialValues={{ enabled: true, trigger_type: 'any_change', max_retries: 3, retry_interval: 30 }}
          className="notification-config-form"
        >
          <Tabs defaultActiveKey="basic" items={[
            {
              key: 'basic',
              label: l('基本配置', 'Basic Settings'),
              children: (
                <div className="form-section">
                  <Row gutter={24}>
                    <Col span={12}>
                      <Form.Item name="name" label={l('配置名称', 'Configuration Name')} rules={[{ required: true, message: l('请输入配置名称', 'Please enter configuration name') }]}>
                        <Input placeholder={l('例如：开发群通知', 'e.g. Dev group notification')} size="large" />
                      </Form.Item>
                    </Col>
                    <Col span={12}>
                      <Form.Item name="type" label={l('通知类型', 'Notification Type')} rules={[{ required: true, message: l('请选择通知类型', 'Please select notification type') }]}>
                        <Select
                          placeholder={l('选择通知类型', 'Select notification type')}
                          size="large"
                          // 12 个渠道选项不需要虚列表：默认虚拟滚动只渲染前 10 项，
                          // 后面的 Slack/Discord/浏览器推送要么看不到、要么要用键盘找。
                          virtual={false}
                          onChange={() => {
                            const configFields = ['webhook_url', 'secret', 'send_key'];
                            const currentValues = form.getFieldsValue();
                            configFields.forEach(field => { delete currentValues[field]; });
                            form.setFieldsValue(currentValues);
                          }}
                        >
                          {notificationTypes.map(type => (
                            <Select.Option key={type.value} value={type.value}>
                              <Tag color={type.color}>{type.label}</Tag>
                            </Select.Option>
                          ))}
                        </Select>
                      </Form.Item>
                    </Col>
                  </Row>

                  <div className="config-fields-section">
                    <Form.Item dependencies={['type']}>
                      {({ getFieldValue }) => {
                        const type = getFieldValue('type');
                        return type ? renderConfigFields(type) : null;
                      }}
                    </Form.Item>
                  </div>

                  <Row gutter={24}>
                    <Col span={18}>
                      <Form.Item name="description" label={l('描述', 'Description')}>
                        <TextArea placeholder={l('可选，描述这个通知配置的用途', 'Optional, describe the purpose of this configuration')} rows={2} />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item name="enabled" label={l('启用状态', 'Enabled Status')} valuePropName="checked">
                        <Switch checkedChildren={l('启用', 'Enabled')} unCheckedChildren={l('禁用', 'Disabled')} />
                      </Form.Item>
                    </Col>
                  </Row>
                </div>
              ),
            },
            {
              key: 'advanced',
              label: l('高级配置', 'Advanced Settings'),
              children: (
                <div className="form-section advanced-section">
                  {renderTriggerFields()}
                  <Divider style={{ margin: '16px 0' }} />
                  {/* 每日摘要：复用这个渠道，每天固定时间推一条昨日汇总。
                      这是「配完还会回来」的锚点，所以放在高级配置里而不是藏起来。 */}
                  <Row gutter={24} align="middle">
                    <Col span={10}>
                      <Form.Item name="digest_enabled" label={l('每日摘要', 'Daily digest')} valuePropName="checked"
                        extra={l('每天固定时间推一条昨日汇总（指标变化、触发次数、坏渠道）', 'Send a daily summary: metric deltas, trigger count, broken channels')}>
                        <Switch checkedChildren={l('开启', 'On')} unCheckedChildren={l('关闭', 'Off')} />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item name="digest_time" label={l('摘要发送时间', 'Digest time')} extra={l('服务器本地时间 HH:MM', 'Server local time, HH:MM')}>
                        <Input placeholder="09:00" />
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Button
                        onClick={async () => {
                          try {
                            const token = localStorage.getItem('token');
                            const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || `${API_BASE_URL}`;
                            const r = await fetch(`${apiBaseUrl}/api/products/${id}/digest/preview`, {
                              headers: { Authorization: `Bearer ${token}` },
                            });
                            const d = await r.json();
                            if (!r.ok) { message.error(d.error || l('预览失败', 'Preview failed')); return; }
                            Modal.info({
                              title: d.digest.title,
                              width: 520,
                              content: <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{d.digest.content}</pre>,
                            });
                          } catch { message.error(l('预览失败', 'Preview failed')); }
                        }}
                      >
                        {l('预览摘要', 'Preview digest')}
                      </Button>
                    </Col>
                  </Row>
                  <Divider style={{ margin: '16px 0' }} />
                  {renderTemplateFields()}
                  <Divider style={{ margin: '16px 0' }} />
                  {renderRetryFields()}
                </div>
              ),
            },
          ]} />

          <div className="modal-footer">
            <Space size="middle">
              <Button onClick={handleCloseModal}>{t('common.cancel')}</Button>
              <Button icon={<ExperimentOutlined />} onClick={handleTestInModal} loading={testingNotification}>
                {l('测试通知', 'Test Notification')}
              </Button>
              <Button type="primary" htmlType="submit" size="large">
                {editingNotification ? l('更新配置', 'Update Configuration') : l('创建配置', 'Create Configuration')}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* 通知记录模态框 */}
      <Modal
        title={t('productNotifications.recordsTitle')}
        open={recordsModalVisible}
        onCancel={handleCloseRecordsModal}
        footer={null}
        width={900}
        destroyOnClose
      >
        {stats && (
          <Card size="small" style={{ marginBottom: 16 }}>
            <Row gutter={16}>
              <Col span={4}>
                <Statistic title={t('productNotifications.statsTotalSent')} value={stats.total_sent} />
              </Col>
              <Col span={4}>
                <Statistic title={t('productNotifications.statsSuccess')} value={stats.success_count} valueStyle={{ color: '#3f8600' }} prefix={<CheckCircleOutlined />} />
              </Col>
              <Col span={4}>
                <Statistic title={t('productNotifications.statsFailure')} value={stats.failure_count} valueStyle={{ color: '#cf1322' }} prefix={<CloseCircleOutlined />} />
              </Col>
              <Col span={4}>
                <Statistic title={t('productNotifications.statsRetrying')} value={stats.retrying_count} valueStyle={{ color: '#faad14' }} prefix={<SyncOutlined />} />
              </Col>
              <Col span={8}>
                <div style={{ textAlign: 'center' }}>
                  <Text type="secondary">{l('成功率', 'Success Rate')}</Text>
                  <Progress
                    percent={stats.success_rate}
                    status={stats.is_healthy ? 'success' : 'exception'}
                    format={percent => `${percent?.toFixed(1)}%`}
                  />
                </div>
              </Col>
            </Row>
          </Card>
        )}

        <Table
          columns={recordColumns}
          dataSource={records}
          rowKey="id"
          loading={recordsLoading}
          pagination={{
            current: recordsPage,
            total: recordsTotal,
            pageSize: 10,
            onChange: (page) => {
              setRecordsPage(page);
              if (selectedNotificationId) {
                fetchRecords(selectedNotificationId, page);
              }
            },
          }}
          locale={{ emptyText: l('暂无发送记录', 'No delivery records') }}
        />
      </Modal>
    </div>
  );
};

export default ProductNotifications;
