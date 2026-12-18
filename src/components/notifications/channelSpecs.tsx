import {
  BellOutlined,
  AlertOutlined,
  SlackOutlined,
  CloudOutlined,
  CloudServerOutlined,
  CommentOutlined,
  MessageOutlined,
  SendOutlined,
  TeamOutlined,
  WechatOutlined,
} from '@ant-design/icons';
import { createChannelConfig, type ChannelSpec } from './createChannelConfig';

/**
 * 2026-12-14 扩展渠道的字段声明。
 *
 * 每个渠道只声明「字段 → 线格式映射 + 测试发送」，表单与测试按钮由
 * createChannelConfig 统一生成。新增渠道时只在这里加一条 spec。
 *
 * wire 字段名必须与后端 `models/*Config` 的 JSON tag 完全一致。
 */

const ntfySpec: ChannelSpec = {
  type: 'ntfy',
  i18n: 'ntfyConfig',
  icon: <BellOutlined />,
  docUrl: 'https://docs.ntfy.sh/publish/',
  fields: [
    { key: 'topic', wire: 'topic', label: 'Topic', placeholder: 'goodnewsring', required: true },
    { key: 'server', wire: 'server', label: 'Server (optional)', placeholder: 'https://ntfy.sh' },
    { key: 'username', wire: 'username', label: 'Username (optional)' },
    { key: 'password', wire: 'password', label: 'Password (optional)', secret: true },
    { key: 'priority', wire: 'priority', label: 'Priority (1-5)' },
  ],
};

const pushoverSpec: ChannelSpec = {
  type: 'pushover',
  i18n: 'pushoverConfig',
  icon: <BellOutlined />,
  docUrl: 'https://pushover.net/api',
  fields: [
    { key: 'token', wire: 'token', label: 'Application Token', required: true, secret: true },
    { key: 'user', wire: 'user', label: 'User / Group Key', required: true },
    { key: 'device', wire: 'device', label: 'Device (optional)' },
    { key: 'sound', wire: 'sound', label: 'Sound (optional)' },
  ],
};

const gotifySpec: ChannelSpec = {
  type: 'gotify',
  i18n: 'gotifyConfig',
  icon: <CloudServerOutlined />,
  docUrl: 'https://gotify.net/docs/pushmsg',
  fields: [
    { key: 'server', wire: 'server', label: 'Server URL', placeholder: 'https://gotify.example.com', required: true },
    { key: 'token', wire: 'token', label: 'App Token', required: true, secret: true },
  ],
};

const wxPusherSpec: ChannelSpec = {
  type: 'wxpusher',
  i18n: 'wxPusherConfig',
  icon: <WechatOutlined />,
  docUrl: 'https://wxpusher.zjiecode.com/docs/',
  fields: [
    { key: 'appToken', wire: 'app_token', label: 'AppToken', placeholder: 'AT_xxxx', required: true, secret: true },
    { key: 'uids', wire: 'uids', label: 'UIDs（逗号分隔）', placeholder: 'UID_xxx,UID_yyy' },
    { key: 'topicIds', wire: 'topic_ids', label: '主题 ID（逗号分隔）', placeholder: '123,456' },
  ],
  transform: (raw) => {
    const out = { ...raw };
    const toList = (v: unknown): string[] =>
      typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : [];
    if (typeof raw.uids === 'string') out.uids = toList(raw.uids);
    if (typeof raw.topic_ids === 'string') {
      out.topic_ids = toList(raw.topic_ids).map((s) => parseInt(s, 10)).filter((n) => !Number.isNaN(n));
    }
    return out;
  },
};

const workWechatAppSpec: ChannelSpec = {
  type: 'work_wechat_app',
  i18n: 'workWechatAppConfig',
  icon: <TeamOutlined />,
  docUrl: 'https://developer.work.weixin.qq.com/document/path/90236',
  fields: [
    { key: 'corpId', wire: 'corpid', label: 'CorpID', required: true },
    { key: 'secret', wire: 'secret', label: 'Secret', required: true, secret: true },
    { key: 'agentId', wire: 'agentid', label: 'AgentID', placeholder: '1000002', required: true },
    { key: 'toUser', wire: 'to_user', label: '接收成员（| 分隔）', placeholder: '@all 或 zhangsan|lisi' },
    { key: 'toParty', wire: 'to_party', label: '部门 ID（可选）' },
  ],
  transform: (raw) => {
    const out = { ...raw };
    if (typeof raw.agentid === 'string') out.agentid = parseInt(raw.agentid, 10) || 0;
    return out;
  },
};

const googleChatSpec: ChannelSpec = {
  type: 'google_chat',
  i18n: 'googleChatConfig',
  icon: <CommentOutlined />,
  docUrl: 'https://developers.google.com/chat/how-tos/webhooks',
  fields: [
    { key: 'webhookUrl', wire: 'webhook_url', label: 'Webhook URL', placeholder: 'https://chat.googleapis.com/v1/spaces/...', required: true, secret: true },
  ],
};

const teamsSpec: ChannelSpec = {
  type: 'msteams',
  i18n: 'msTeamsConfig',
  icon: <MessageOutlined />,
  docUrl: 'https://learn.microsoft.com/microsoftteams/platform/webhooks-and-connectors/how-to/add-incoming-webhook',
  fields: [
    { key: 'webhookUrl', wire: 'webhook_url', label: 'Incoming Webhook URL', required: true, secret: true },
  ],
};

const mattermostSpec: ChannelSpec = {
  type: 'mattermost',
  i18n: 'mattermostConfig',
  icon: <CloudOutlined />,
  docUrl: 'https://developers.mattermost.com/integrate/webhooks/incoming/',
  fields: [
    { key: 'webhookUrl', wire: 'webhook_url', label: 'Webhook URL', required: true, secret: true },
    { key: 'channel', wire: 'channel', label: '频道（可选）', placeholder: 'town-square' },
    { key: 'username', wire: 'username', label: '显示名（可选）' },
  ],
};

const pushsaferSpec: ChannelSpec = {
  type: 'pushsafer',
  i18n: 'pushsaferConfig',
  icon: <BellOutlined />,
  docUrl: 'https://www.pushsafer.com/',
  fields: [
    { key: 'privateKey', wire: 'private_key', label: 'Private Key', required: true, secret: true },
    { key: 'device', wire: 'device', label: '设备 ID（可选）' },
  ],
};

const feishuAppSpec: ChannelSpec = {
  type: 'feishu_app',
  i18n: 'feishuAppConfig',
  icon: <CommentOutlined />,
  docUrl: 'https://open.feishu.cn/document/server-docs/im-v1/message/create',
  fields: [
    { key: 'appId', wire: 'app_id', label: 'App ID', required: true },
    { key: 'appSecret', wire: 'app_secret', label: 'App Secret', required: true, secret: true },
    { key: 'receiveId', wire: 'receive_id', label: '接收者 ID', required: true, placeholder: 'ou_xxx / chat_id' },
    { key: 'idType', wire: 'id_type', label: 'ID 类型', placeholder: 'open_id / user_id / chat_id' },
  ],
};

const dingTalkAppSpec: ChannelSpec = {
  type: 'dingtalk_app',
  i18n: 'dingTalkAppConfig',
  icon: <TeamOutlined />,
  docUrl: 'https://open.dingtalk.com/document/orgapp/robot-overview',
  fields: [
    { key: 'appKey', wire: 'app_key', label: 'AppKey', required: true },
    { key: 'appSecret', wire: 'app_secret', label: 'AppSecret', required: true, secret: true },
    { key: 'agentId', wire: 'agent_id', label: 'AgentID', required: true },
    { key: 'userIds', wire: 'user_ids', label: '接收成员 userid（逗号分隔）', required: true },
  ],
  transform: (raw) => {
    const out = { ...raw };
    if (typeof raw.user_ids === 'string') out.user_ids = raw.user_ids.split(',').map((s) => s.trim()).filter(Boolean);
    if (typeof raw.agent_id === 'string') out.agent_id = parseInt(raw.agent_id, 10) || 0;
    return out;
  },
};

const discordBotSpec: ChannelSpec = {
  type: 'discord_bot',
  i18n: 'discordBotConfig',
  icon: <SendOutlined />,
  docUrl: 'https://discord.com/developers/docs/resources/message',
  fields: [
    { key: 'botToken', wire: 'bot_token', label: 'Bot Token', required: true, secret: true },
    { key: 'channelId', wire: 'channel_id', label: '频道 ID', required: true },
  ],
};

const qmsgSpec: ChannelSpec = {
  type: 'qmsg',
  i18n: 'qmsgConfig',
  icon: <WechatOutlined />,
  docUrl: 'https://qmsg.zendee.cn/',
  fields: [
    { key: 'key', wire: 'key', label: 'Qmsg Key', required: true, secret: true },
    { key: 'qq', wire: 'qq', label: '目标 QQ（可选）', placeholder: '推给自己可留空' },
  ],
};

const pushMeSpec: ChannelSpec = {
  type: 'pushme',
  i18n: 'pushMeConfig',
  icon: <BellOutlined />,
  docUrl: 'https://push.i-i.me/',
  fields: [
    { key: 'pushKey', wire: 'push_key', label: 'PushKey', required: true, secret: true },
  ],
};

const webexSpec: ChannelSpec = {
  type: 'webex',
  i18n: 'webexConfig',
  icon: <MessageOutlined />,
  docUrl: 'https://developer.webex.com/messaging/docs/basics',
  fields: [
    { key: 'accessToken', wire: 'access_token', label: 'Bot Access Token', required: true, secret: true },
    { key: 'roomId', wire: 'room_id', label: 'Room ID', required: true },
  ],
};

const pagerDutySpec: ChannelSpec = {
  type: 'pagerduty',
  i18n: 'pagerDutyConfig',
  icon: <AlertOutlined />,
  docUrl: 'https://developer.pagerduty.com/docs/events-api-v2/trigger-events/',
  fields: [
    { key: 'routingKey', wire: 'routing_key', label: 'Routing Key', required: true, secret: true },
    { key: 'severity', wire: 'severity', label: '级别 info/warning/error/critical', placeholder: 'info' },
  ],
};

const opsGenieSpec: ChannelSpec = {
  type: 'opsgenie',
  i18n: 'opsGenieConfig',
  icon: <AlertOutlined />,
  docUrl: 'https://docs.opsgenie.com/docs/alert-api',
  fields: [
    { key: 'apiKey', wire: 'api_key', label: 'API Key', required: true, secret: true },
    { key: 'region', wire: 'region', label: '区域（us / eu）', placeholder: 'us' },
  ],
};

const slackBotSpec: ChannelSpec = {
  type: 'slack_bot',
  i18n: 'slackBotConfig',
  icon: <SlackOutlined />,
  docUrl: 'https://api.slack.com/messaging/sending',
  fields: [
    { key: 'botToken', wire: 'bot_token', label: 'Bot Token', placeholder: 'xoxb-...', required: true, secret: true },
    { key: 'channel', wire: 'channel', label: '频道', placeholder: 'C12345 或 #general', required: true },
  ],
};

const zulipSpec: ChannelSpec = {
  type: 'zulip',
  i18n: 'zulipConfig',
  icon: <CommentOutlined />,
  docUrl: 'https://zulip.com/api/send-message',
  fields: [
    { key: 'server', wire: 'server', label: '组织地址', placeholder: 'https://org.zulipchat.com', required: true },
    { key: 'email', wire: 'email', label: '机器人邮箱', required: true },
    { key: 'apiKey', wire: 'api_key', label: 'API Key', required: true, secret: true },
    { key: 'stream', wire: 'stream', label: '频道名', required: true },
    { key: 'topic', wire: 'topic', label: '话题（可选）', placeholder: 'goodnewsring' },
  ],
};

const matrixSpec: ChannelSpec = {
  type: 'matrix',
  i18n: 'matrixConfig',
  icon: <MessageOutlined />,
  docUrl: 'https://spec.matrix.org/v1.6/client-server-api/',
  fields: [
    { key: 'homeserver', wire: 'homeserver', label: 'Homeserver', placeholder: 'https://matrix.example.com', required: true },
    { key: 'accessToken', wire: 'access_token', label: 'Access Token', required: true, secret: true },
    { key: 'roomId', wire: 'room_id', label: 'Room ID', placeholder: '!abc:matrix.org', required: true },
  ],
};

const mastodonSpec: ChannelSpec = {
  type: 'mastodon',
  i18n: 'mastodonConfig',
  icon: <SendOutlined />,
  docUrl: 'https://docs.joinmastodon.org/methods/statuses/',
  fields: [
    { key: 'instance', wire: 'instance', label: '实例地址', placeholder: 'https://mastodon.example.com', required: true },
    { key: 'accessToken', wire: 'access_token', label: '访问令牌', required: true, secret: true },
    { key: 'visibility', wire: 'visibility', label: '可见性（可选）', placeholder: 'public / unlisted / private / direct' },
  ],
};

const twilioSmsSpec: ChannelSpec = {
  type: 'twilio_sms',
  i18n: 'twilioSmsConfig',
  icon: <BellOutlined />,
  docUrl: 'https://www.twilio.com/docs/messaging/api/message-resource',
  fields: [
    { key: 'accountSid', wire: 'account_sid', label: 'Account SID', placeholder: 'ACxxxx', required: true },
    { key: 'authToken', wire: 'auth_token', label: 'Auth Token', required: true, secret: true },
    { key: 'from', wire: 'from', label: '发送号码', placeholder: '+15005550001', required: true },
    { key: 'to', wire: 'to', label: '接收号码（逗号分隔）', placeholder: '+8613800000000', required: true },
  ],
  transform: (raw) => {
    const out = { ...raw };
    if (typeof raw.to === 'string') {
      out.to = raw.to.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return out;
  },
};

const pushbulletSpec: ChannelSpec = {
  type: 'pushbullet',
  i18n: 'pushbulletConfig',
  icon: <BellOutlined />,
  docUrl: 'https://docs.pushbullet.com/',
  fields: [
    { key: 'accessToken', wire: 'access_token', label: 'Access Token', placeholder: 'o.xxxx', required: true, secret: true },
    { key: 'deviceIden', wire: 'device_iden', label: '设备 ID（可选）' },
    { key: 'channelTag', wire: 'channel_tag', label: '频道 Tag（可选）' },
  ],
};

const simplepushSpec: ChannelSpec = {
  type: 'simplepush',
  i18n: 'simplepushConfig',
  icon: <BellOutlined />,
  docUrl: 'https://simplepush.io/',
  fields: [
    { key: 'key', wire: 'key', label: 'Simplepush Key', required: true, secret: true },
    { key: 'event', wire: 'event', label: '事件通道（可选）', placeholder: 'goodnewsring' },
  ],
};

const rocketChatSpec: ChannelSpec = {
  type: 'rocketchat',
  i18n: 'rocketChatConfig',
  icon: <SendOutlined />,
  docUrl: 'https://docs.rocket.chat/use-rocket.chat/workspace-administration/integrations',
  fields: [
    { key: 'webhookUrl', wire: 'webhook_url', label: 'Webhook URL', required: true, secret: true },
    { key: 'channel', wire: 'channel', label: '频道（可选）', placeholder: '#general' },
  ],
};

export const NtfyConfig = createChannelConfig(ntfySpec);
export const PushoverConfig = createChannelConfig(pushoverSpec);
export const GotifyConfig = createChannelConfig(gotifySpec);
export const WxPusherConfig = createChannelConfig(wxPusherSpec);
export const WorkWechatAppConfig = createChannelConfig(workWechatAppSpec);
export const GoogleChatConfig = createChannelConfig(googleChatSpec);
export const MSTeamsConfig = createChannelConfig(teamsSpec);
export const MattermostConfig = createChannelConfig(mattermostSpec);
export const RocketChatConfig = createChannelConfig(rocketChatSpec);
export const PushbulletConfig = createChannelConfig(pushbulletSpec);
export const SimplepushConfig = createChannelConfig(simplepushSpec);
export const ZulipConfig = createChannelConfig(zulipSpec);
export const QmsgConfig = createChannelConfig(qmsgSpec);
export const PushsaferConfig = createChannelConfig(pushsaferSpec);
export const FeishuAppConfig = createChannelConfig(feishuAppSpec);
export const DingTalkAppConfig = createChannelConfig(dingTalkAppSpec);
export const DiscordBotConfig = createChannelConfig(discordBotSpec);
export const PushMeConfig = createChannelConfig(pushMeSpec);
export const WebexConfig = createChannelConfig(webexSpec);
export const PagerDutyConfig = createChannelConfig(pagerDutySpec);
export const OpsGenieConfig = createChannelConfig(opsGenieSpec);
export const SlackBotConfig = createChannelConfig(slackBotSpec);
export const MatrixConfig = createChannelConfig(matrixSpec);
export const MastodonConfig = createChannelConfig(mastodonSpec);
export const TwilioSmsConfig = createChannelConfig(twilioSmsSpec);
