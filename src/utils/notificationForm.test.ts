import { mergeNotificationForm, notificationVariablePlaceholders } from './notificationForm';

describe('notificationVariablePlaceholders', () => {
  const translate = (key: string) => `tr:${key}`;

  test('keeps the shared token order and translates with the channel prefix', () => {
    const got = notificationVariablePlaceholders(translate, 'slackConfig.variables');

    expect(got.map((item) => item.key)).toEqual([
      '{{metric_name}}',
      '{{old_value}}',
      '{{new_value}}',
      '{{change}}',
      '{{change_percent}}',
      '{{timestamp}}',
      '{{product_name}}',
    ]);
    expect(got[0]).toEqual({
      key: '{{metric_name}}',
      desc: 'tr:slackConfig.variables.metricName',
    });
    expect(got.find((item) => item.key === '{{change_percent}}')).toEqual({
      key: '{{change_percent}}',
      desc: 'tr:slackConfig.variables.changePercent',
    });
    expect(got.find((item) => item.key === '{{product_name}}')?.desc).toBe(
      'tr:slackConfig.variables.productName',
    );
  });

  test('browser push drops change percent and timestamp and keeps the other labels', () => {
    const got = notificationVariablePlaceholders(
      translate,
      'notifications.browserPush.variables',
      ['{{change_percent}}', '{{timestamp}}'],
    );

    expect(got.map((item) => item.key)).toEqual([
      '{{metric_name}}',
      '{{old_value}}',
      '{{new_value}}',
      '{{change}}',
      '{{product_name}}',
    ]);
    expect(got.map((item) => item.desc)).toEqual([
      'tr:notifications.browserPush.variables.metricName',
      'tr:notifications.browserPush.variables.oldValue',
      'tr:notifications.browserPush.variables.newValue',
      'tr:notifications.browserPush.variables.change',
      'tr:notifications.browserPush.variables.productName',
    ]);
  });
});

describe('mergeNotificationForm', () => {
  test('patch overwrites named fields and leaves the rest', () => {
    const current = {
      webhookUrl: 'https://hooks.example/old',
      messageTemplate: 'keep me',
      embedColor: '#5865F2',
    };

    const got = mergeNotificationForm(current, {
      webhookUrl: 'https://hooks.example/new',
    });

    expect(got).toEqual({
      webhookUrl: 'https://hooks.example/new',
      messageTemplate: 'keep me',
      embedColor: '#5865F2',
    });
    expect(current.webhookUrl).toBe('https://hooks.example/old');
  });

  test('an empty patch returns the same fields', () => {
    const current = { botToken: '123:abc', chatId: '42' };
    expect(mergeNotificationForm(current, {})).toEqual(current);
  });
});
