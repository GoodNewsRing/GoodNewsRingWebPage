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
