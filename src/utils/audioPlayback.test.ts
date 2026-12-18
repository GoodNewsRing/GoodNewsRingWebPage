import { describe, test, expect, vi } from 'vitest';
import {
  normalizeActions,
  resolveAudioUrl,
  runActions,
  pickVoice,
  refFromFormValue,
  type ClientAction,
  type AlertPlan,
} from './audioPlayback';

describe('normalizeAudioPlans', () => {
  test('新版 sound/builtin 动作', () => {
    const actions = normalizeActions({ kind: 'sound', audio: { kind: 'builtin', id: 'builtin:bell' } });
    expect(actions).toEqual([{ kind: 'sound', audio: { kind: 'builtin', id: 'builtin:bell' } }]);
  });

  test('新版 speech 计划', () => {
    const plans = normalizeActions({ kind: 'speech', text: 'hi', voice: 'zh-CN-XiaoxiaoNeural' });
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({ kind: 'speech', text: 'hi', voice: 'zh-CN-XiaoxiaoNeural' });
  });

  test('旧版 audio_file 计划仍兼容', () => {
    const plans = normalizeActions({ type: 'audio_file', file_url: '/uploads/audios/a.mp3' });
    expect(plans[0]).toMatchObject({ kind: 'sound', audio: { kind: 'legacy', url: '/uploads/audios/a.mp3' } });
  });

  test('audio_plans[].actions 展开为有序动作', () => {
    const plans: AlertPlan[] = [
      { actions: [{ kind: 'sound', audio: { kind: 'builtin', id: 'builtin:bell' } }] },
      { actions: [{ kind: 'speech', text: 'hello' }, { kind: 'visual', intensity: 'celebrate' }] },
    ];
    const actions = normalizeActions(undefined, plans);
    expect(actions.map((a) => a.kind)).toEqual(['sound', 'speech', 'visual']);
  });

  test('浏览器通知与 toast 动作会被保留', () => {
    const actions = normalizeActions(undefined, [
      { actions: [{ kind: 'browser_ping', title: 't', body: 'b' }, { kind: 'toast', body: 'x' }] },
    ]);
    expect(actions).toHaveLength(2);
  });

  test('没有 actions 时回落到旧版 audio_config', () => {
    const actions = normalizeActions({ kind: 'sound', audio: { kind: 'builtin', id: 'builtin:bell' } }, []);
    expect(actions).toHaveLength(1);
  });

  test('空引用与空文本被丢弃', () => {
    expect(normalizeActions(undefined)).toEqual([]);
    expect(normalizeActions({ kind: 'sound', audio: { kind: 'builtin' } })).toEqual([]);
    expect(normalizeActions({ kind: 'speech' })).toEqual([]);
  });
});

describe('resolveAudioUrl', () => {
  const base = 'https://api.example.com';

  test('自定义音频补到 API 域', () => {
    // 这是修复前最关键的断链：/uploads/... 若按前端域名解析会 404
    expect(resolveAudioUrl({ kind: 'custom', id: 'abc' }, base)).toBe('https://api.example.com/api/audio-files/abc');
  });

  test('历史路径补到 API 域', () => {
    expect(resolveAudioUrl({ kind: 'legacy', url: '/uploads/audios/a.mp3' }, base)).toBe('https://api.example.com/uploads/audios/a.mp3');
  });

  test('绝对 URL 原样返回', () => {
    expect(resolveAudioUrl({ kind: 'legacy', url: 'https://cdn.example.com/a.mp3' }, base)).toBe('https://cdn.example.com/a.mp3');
  });

  test('内置音效没有文件 URL', () => {
    expect(resolveAudioUrl({ kind: 'builtin', id: 'builtin:bell' }, base)).toBe('');
  });
});

describe('runActions', () => {
  const plans: ClientAction[] = [
    { kind: 'speech', text: '第一条' },
    { kind: 'sound', audio: { kind: 'builtin', id: 'builtin:bell' } },
    { kind: 'sound', audio: { kind: 'custom', id: 'x', url: '/api/audio-files/x' } },
  ];

  test('按顺序串行执行语音、音效、文件', async () => {
    const order: string[] = [];
    const speak = vi.fn(async (text: string) => { order.push(`speak:${text}`); });
    const playBuiltin = vi.fn((id: string) => { order.push(`builtin:${id}`); return 0; });
    const playSound = vi.fn(async (url: string) => { order.push(`sound:${url}`); });

    await runActions(plans, { speak, playBuiltin, playSound, apiBaseUrl: 'https://api.example.com' });

    expect(order).toEqual(['speak:第一条', 'builtin:builtin:bell', 'sound:https://api.example.com/api/audio-files/x']);
  });

  test('单项失败不阻塞后续', async () => {
    const played: string[] = [];
    const speak = vi.fn(async () => { throw new Error('tts failed'); });
    const playBuiltin = vi.fn((id: string) => { played.push(id); return 0; });
    await runActions([{ kind: 'speech', text: 'x' }, { kind: 'sound', audio: { kind: 'builtin', id: 'builtin:gong' } }], { speak, playBuiltin });
    expect(played).toEqual(['builtin:gong']);
  });

  test('没有合成器时内置音效退化成语音读名', async () => {
    const speak = vi.fn(async () => undefined);
    await runActions([{ kind: 'sound', audio: { kind: 'builtin', id: 'builtin:gong' } }], { speak });
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toBe('gong');
  });

  test('视觉与通知是即时动作，不被长语音拖住', async () => {
    const order: string[] = [];
    let releaseSpeech: () => void = () => undefined;
    const speak = vi.fn(async () => {
      order.push('speak:start');
      await new Promise<void>((resolve) => { releaseSpeech = resolve; });
      order.push('speak:end');
    });
    const running = runActions(
      [
        { kind: 'speech', text: 'long' },
        { kind: 'visual', intensity: 'celebrate' },
        { kind: 'browser_ping', title: 'T', body: 'B' },
        { kind: 'toast', body: 'toast-text' },
      ],
      {
        speak,
        visual: (i) => order.push(`visual:${i}`),
        notify: (t, b) => order.push(`notify:${t}:${b}`),
        toast: (t, b) => order.push(`toast:${t}:${b}`),
      },
    );
    // runActions 的即时动作段同步执行完，语音随后才开始；它一旦开始就阻塞在这里。
    expect(order).toEqual(['visual:celebrate', 'notify:T:B', 'toast::toast-text', 'speak:start']);
    expect(order).not.toContain('speak:end');

    releaseSpeech();
    await running;
    expect(order[order.length - 1]).toBe('speak:end');
  });

  test('语音开关关闭时只跑非声音动作（依赖为 undefined）', async () => {
    const seen: string[] = [];
    await runActions(
      [
        { kind: 'speech', text: 'x' },
        { kind: 'sound', audio: { kind: 'builtin', id: 'builtin:bell' } },
        { kind: 'visual', intensity: 'notice' },
      ],
      { visual: (i) => seen.push(i) },
    );
    expect(seen).toEqual(['notice']);
  });
});

describe('pickVoice', () => {
  const voice = (name: string, lang: string): SpeechSynthesisVoice =>
    ({ name, lang, default: false, localService: true, voiceURI: name } as SpeechSynthesisVoice);

  test('按音色名近似匹配后端 ID', () => {
    const voices = [voice('Microsoft Yunxi Online', 'zh-CN'), voice('Microsoft Xiaoxiao Online', 'zh-CN')];
    expect(pickVoice(voices, 'zh-CN-XiaoxiaoNeural')?.name).toBe('Microsoft Xiaoxiao Online');
  });

  test('匹配不到时回落到第一个中文音色', () => {
    const voices = [voice('English Voice', 'en-US'), voice('中文音色', 'zh-CN')];
    expect(pickVoice(voices, 'zh-CN-Unknown')?.name).toBe('中文音色');
  });

  test('空列表返回 null', () => {
    expect(pickVoice([], 'zh-CN-XiaoxiaoNeural')).toBeNull();
  });
});

describe('refFromFormValue', () => {
  test('内置音效转 builtin 引用', () => {
    expect(refFromFormValue('builtin:bell')).toEqual({ kind: 'builtin', id: 'builtin:bell' });
  });
  test('普通路径转 legacy 引用', () => {
    expect(refFromFormValue('/api/audio-files/x')).toEqual({ kind: 'legacy', url: '/api/audio-files/x' });
  });
  test('空值返回 null', () => {
    expect(refFromFormValue('')).toBeNull();
  });
});
