const METRIC_TEMPLATE_VARIABLES = [
  { token: '{{metric_name}}', label: 'metricName' },
  { token: '{{old_value}}', label: 'oldValue' },
  { token: '{{new_value}}', label: 'newValue' },
  { token: '{{change}}', label: 'change' },
  { token: '{{change_percent}}', label: 'changePercent' },
  { token: '{{timestamp}}', label: 'timestamp' },
  { token: '{{product_name}}', label: 'productName' },
] as const;

export interface NotificationVariablePlaceholder {
  key: string;
  desc: string;
}

/**
 * Build the metric template tags shown on every channel form.
 * `prefix` is the i18n object that holds metricName, oldValue, and the rest.
 * `omitTokens` drops tokens a channel does not list (browser push).
 */
export function notificationVariablePlaceholders(
  translate: (key: string) => string,
  prefix: string,
  omitTokens: readonly string[] = [],
): NotificationVariablePlaceholder[] {
  const omitted = new Set(omitTokens);
  return METRIC_TEMPLATE_VARIABLES
    .filter((item) => !omitted.has(item.token))
    .map((item) => ({
      key: item.token,
      desc: translate(`${prefix}.${item.label}`),
    }));
}

/** Overlay a channel form patch onto the current value. Later fields win. */
export function mergeNotificationForm<T extends object>(current: T, patch: Partial<T>): T {
  return { ...current, ...patch };
}

// 渠道组件在表单里用 camelCase 受控（webhookUrl / botToken / bodyTemplate…），
// 后端配置结构体是 snake_case（webhook_url / bot_token / body_template…）。
// 保存与测试发送前统一折算成线格式，否则后端解析出来是空字段：
// 例如 WebHook 的 body_template 为空会直接发出空 body。
const CHANNEL_KEY_ALIASES: Record<string, string> = {
  webhookUrl: 'webhook_url',
  botToken: 'bot_token',
  privateKey: 'private_key',
  appSecret: 'app_secret',
  receiveId: 'receive_id',
  idType: 'id_type',
  appKey: 'app_key',
  userIds: 'user_ids',
  channelId: 'channel_id',
  chatId: 'chat_id',
  bodyTemplate: 'body_template',
  messageTemplate: 'message_template',
  subjectTemplate: 'subject_template',
  titleTemplate: 'title_template',
  embedTitle: 'embed_title',
  embedColor: 'embed_color',
  deviceKey: 'device_key',
  pushKey: 'push_key',
  corpId: 'corpid',
  agentId: 'agentid',
  toUser: 'to_user',
  toParty: 'to_party',
  appToken: 'app_token',
  topicIds: 'topic_ids',
  accessToken: 'access_token',
  deviceIden: 'device_iden',
  channelTag: 'channel_tag',
  routingKey: 'routing_key',
  homeserver: 'homeserver',
  roomId: 'room_id',
  instance: 'instance',
  accountSid: 'account_sid',
  authToken: 'auth_token',
};

/** 表单里的渠道配置 → 后端 JSON（camelCase → snake_case） */
export function channelConfigToWire(config: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(config)) {
    out[CHANNEL_KEY_ALIASES[key] ?? key] = value;
  }
  return out;
}

/** 后端 JSON → 表单渠道配置（snake_case → camelCase），用于编辑回显 */
export function channelConfigFromWire(config: Record<string, unknown>): Record<string, unknown> {
  const reverse: Record<string, string> = {};
  for (const [formKey, wireKey] of Object.entries(CHANNEL_KEY_ALIASES)) {
    reverse[wireKey] = formKey;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(config)) {
    out[reverse[key] ?? key] = value;
  }
  return out;
}

// 嵌套渠道组件在表单里的字段名；企业微信/钉钉/飞书/Server酱是扁平字段
// （webhook_url / secret / send_key），不需要折算。
const NESTED_CHANNEL_FIELDS: Record<string, string> = {
  webhook: 'webhook_config',
  bark: 'bark_config',
  pushplus: 'pushplus_config',
  pushdeer: 'pushdeer_config',
  ntfy: 'ntfy_config',
  pushover: 'pushover_config',
  gotify: 'gotify_config',
  wxpusher: 'wxpusher_config',
  work_wechat_app: 'work_wechat_app_config',
  google_chat: 'google_chat_config',
  msteams: 'msteams_config',
  mattermost: 'mattermost_config',
  rocketchat: 'rocketchat_config',
  email: 'email_config',
  telegram: 'telegram_config',
  slack: 'slack_config',
  discord: 'discord_config',
  browser_push: 'browser_push_config',
};

/** 表单值 → 后端配置。扁平渠道原样提交，嵌套渠道只折算它自己的对象。 */
export function notificationConfigToWire(
  type: string,
  configFields: Record<string, unknown>,
): Record<string, unknown> {
  const nestedKey = NESTED_CHANNEL_FIELDS[type];
  if (!nestedKey) {
    return configFields;
  }
  const nested = configFields[nestedKey];
  return nested && typeof nested === 'object'
    ? channelConfigToWire(nested as Record<string, unknown>)
    : {};
}

/** 后端配置 → 表单值。扁平渠道原样回显，嵌套渠道包进对应表单字段。 */
export function notificationConfigFromWire(
  type: string,
  wire: Record<string, unknown>,
): Record<string, unknown> {
  const nestedKey = NESTED_CHANNEL_FIELDS[type];
  if (!nestedKey) {
    return wire;
  }
  return { [nestedKey]: channelConfigFromWire(wire) };
}
