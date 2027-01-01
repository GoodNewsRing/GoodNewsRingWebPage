/**
 * 事件解释渲染的契约测试。
 *
 * 重点在夜间勿扰这条：用户早上收到补发的消息后，回到事件页必须看到
 * 「因为夜间勿扰，将于 08:00 补发」，而不是被静默期那句「什么时候才会再报」
 * 混淆——前者会补发，后者不会。这两句话对应同一个「为什么不响」的位置，
 * 一旦串了，用户会以为自己丢了消息。
 */
import { describe, expect, it } from 'vitest';
import { renderExplanation, renderExplainItems } from './eventExplanation';

/** 假的 t：直接返回 key + 插值，便于断言渲染走了哪个分支、带了哪些参数。 */
const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key}:${JSON.stringify(options)}` : key;

describe('renderExplanation', () => {
  it('quiet_hours 说明「会补发」并带补发时刻与渠道数', () => {
    const out = renderExplanation(
      {
        code: 'quiet_hours',
        status: 'quiet_hours',
        params: { channel_count: 2, resume_at: '08:00' },
      },
      t,
    );
    expect(out).toContain('eventList.explanationQuietHours');
    expect(out).toContain('08:00');
    expect(out).toContain('2');
  });

  it('cooldown 仍然说静默期（两件事不能混）', () => {
    const out = renderExplanation(
      { code: 'cooldown', status: 'cooldown', params: { alert_name: '每涨 10', resume_at: '11:20' } },
      t,
    );
    expect(out).toContain('eventList.explanationCooldown');
    expect(out).not.toContain('QuietHours');
  });

  it('未知 code 仍回落到空串（前端隐藏该行）', () => {
    expect(renderExplanation({ code: 'something_new', status: 'x' }, t)).toBe('');
  });
});

describe('renderExplainItems', () => {
  it('quiet_hours 条目单独成句，不套用静默期文案', () => {
    const items = renderExplainItems(
      [{ alert_name: '微信', kind: 'quiet_hours', resume_at: '08:00' }],
      t,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toContain('微信');
    expect(items[0]).toContain('whyNotItemQuietHours');
    expect(items[0]).toContain('08:00');
    expect(items[0]).not.toContain('whyNotItemCooldown');
  });
});
