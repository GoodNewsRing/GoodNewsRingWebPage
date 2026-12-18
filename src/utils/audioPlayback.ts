/**
 * 事件动作执行器
 *
 * 后端把「指标变化」抽象成一组动作（见 internal/models/alert_plan.go 的 ClientAction）：
 * sound / speech / visual / browser_ping / toast。播放铃声只是其中一种，
 * 这里按动作类型分派，新增响应方式只需在这里加一个 case。
 */

import { API_BASE_URL } from '../config/api';

/** 与后端 models.AudioRef 一致 */
export interface AudioRef {
  kind: 'builtin' | 'custom' | 'legacy' | '';
  id?: string;
  url?: string;
}

export type ActionKind = 'sound' | 'speech' | 'visual' | 'browser_ping' | 'toast';

/** 与后端 models.ClientAction 一致 */
export interface ClientAction {
  kind: ActionKind;
  audio?: AudioRef;
  text?: string;
  voice?: string;
  intensity?: 'subtle' | 'notice' | 'celebrate';
  title?: string;
  body?: string;
}

/** 与后端 models.AlertPlan 一致：一条计划 = 一串按顺序执行的动作 */
export interface AlertPlan {
  id?: number;
  source?: string;
  actions?: ClientAction[];
}

/** 旧版 audio_config 的形态（只做兼容） */
export interface AudioConfigPayload {
  kind?: string;
  text?: string;
  voice?: string;
  audio?: AudioRef;
  type?: 'speech' | 'audio_file';
  voice_type?: string;
  file_url?: string;
}

/**
 * 把后端可能下发的各种载荷统一成动作列表。
 * 契约是 audio_plans[].actions；audio_config 是旧版兜底。
 */
export function normalizeActions(
  config: AudioConfigPayload | ClientAction | undefined | null,
  plans?: Array<AlertPlan | AudioConfigPayload | ClientAction>,
): ClientAction[] {
  const out: ClientAction[] = [];

  if (Array.isArray(plans)) {
    for (const plan of plans) {
      const actions = (plan as AlertPlan)?.actions;
      if (Array.isArray(actions)) {
        for (const a of actions) {
          const normalized = normalizeAction(a);
          if (normalized) out.push(normalized);
        }
      }
    }
  }
  if (out.length > 0) return out;

  // 旧版兜底：audio_config 单条
  const single = normalizeLegacyAudioConfig(config);
  if (single) out.push(single);
  return out;
}

function normalizeAction(a: ClientAction | undefined | null): ClientAction | null {
  if (!a || !a.kind) return null;
  switch (a.kind) {
    case 'sound':
      return a.audio && !isEmptyRef(a.audio) ? { kind: 'sound', audio: a.audio } : null;
    case 'speech':
      return a.text ? { kind: 'speech', text: a.text, voice: a.voice } : null;
    case 'visual':
      return { kind: 'visual', intensity: a.intensity || 'notice' };
    case 'browser_ping':
    case 'toast':
      return a.body || a.title ? { kind: a.kind, title: a.title, body: a.body } : null;
    default:
      return null;
  }
}

function normalizeLegacyAudioConfig(
  item: AudioConfigPayload | ClientAction | undefined | null,
): ClientAction | null {
  if (!item) return null;

  if ('type' in item && item.type) {
    if (item.type === 'speech' && item.text) {
      return { kind: 'speech', text: item.text, voice: item.voice_type };
    }
    if (item.type === 'audio_file' && item.file_url) {
      return { kind: 'sound', audio: { kind: 'legacy', url: item.file_url } };
    }
    return null;
  }
  if ('kind' in item && item.kind) {
    const asAction = normalizeAction(item as ClientAction);
    if (asAction) return asAction;
    const ref = item as unknown as AudioRef;
    if (!isEmptyRef(ref)) return { kind: 'sound', audio: ref };
  }
  return null;
}

/**
 * 把表单里选中的值折成后端 AudioRef：
 *   - builtin:<id>（内置音效合成）→ { kind:'builtin', id }
 *   - 其它路径 → { kind:'legacy', url }
 */
export function refFromFormValue(value: string | undefined | null): AudioRef | null {
  if (!value) return null;
  if (value.startsWith('builtin:')) {
    return { kind: 'builtin', id: value };
  }
  return { kind: 'legacy', url: value };
}

function isEmptyRef(ref: AudioRef): boolean {
  if (ref.kind === 'builtin' || ref.kind === 'custom') return !ref.id;
  if (ref.kind === 'legacy') return !ref.url;
  return true;
}

/** 把音频引用解析成可直接喂给 <audio> 的 URL */
export function resolveAudioUrl(ref: AudioRef, apiBaseUrl: string = API_BASE_URL): string {
  switch (ref.kind) {
    case 'custom':
      if (ref.url) return absolutize(ref.url, apiBaseUrl);
      return ref.id ? `${apiBaseUrl}/api/audio-files/${encodeURIComponent(ref.id)}` : '';
    case 'legacy': {
      if (!ref.url) return '';
      if (/^https?:\/\//.test(ref.url)) return ref.url;
      // 历史数据里的 /uploads/audios/x.mp3 落在后端源上，必须补全到 API 域
      return absolutize(ref.url, apiBaseUrl);
    }
    default:
      return '';
  }
}

function absolutize(path: string, apiBaseUrl: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const base = apiBaseUrl.replace(/\/+$/, '');
  return path.startsWith('/') ? `${base}${path}` : `${base}/${path}`;
}

/** 执行器依赖注入，便于测试 */
export interface ActionExecutorDeps {
  speak?: (text: string, voice?: string) => Promise<void>;
  playSound?: (url: string) => Promise<void>;
  playBuiltin?: (id: string) => number;
  visual?: (intensity: string) => void;
  notify?: (title: string, body: string) => void;
  toast?: (title: string, body: string) => void;
  apiBaseUrl?: string;
}

/**
 * 执行一组动作。
 *
 * 语义：声音类动作（speech / sound）串行执行并等播完，这样「先叮一声再播报」
 * 不会互相盖住；视觉与通知是即时动作，立即执行、不排队。
 *
 * 同一声音动作里只要有一个失败，只影响它自己：单项失败只记日志，
 * 不阻塞后续动作。
 */
export async function runActions(
  actions: ClientAction[],
  deps: ActionExecutorDeps = {},
): Promise<void> {
  // 即时动作先全部触发，视觉/通知不该被前面的长语音拖住。
  for (const action of actions) {
    if (action.kind === 'visual') {
      try {
        deps.visual?.(action.intensity || 'notice');
      } catch (error) {
        console.error('run action visual failed:', error);
      }
    } else if (action.kind === 'browser_ping') {
      try {
        deps.notify?.(action.title || '', action.body || '');
      } catch (error) {
        console.error('run action browser_ping failed:', error);
      }
    } else if (action.kind === 'toast') {
      try {
        deps.toast?.(action.title || '', action.body || '');
      } catch (error) {
        console.error('run action toast failed:', error);
      }
    }
  }

  // 声音类动作保持顺序，逐个播放完毕再继续。
  for (const action of actions) {
    if (action.kind !== 'speech' && action.kind !== 'sound') continue;
    try {
      if (action.kind === 'speech') {
        if (action.text && deps.speak) await deps.speak(action.text, action.voice);
        continue;
      }
      const ref = action.audio;
      if (!ref) continue;
      if (ref.kind === 'builtin' && ref.id) {
        if (deps.playBuiltin) {
          const duration = deps.playBuiltin(ref.id);
          if (duration > 0) await sleep(duration * 1000);
        } else if (deps.speak) {
          await deps.speak(ref.id.replace(/^builtin:/, ''));
        }
        continue;
      }
      const url = resolveAudioUrl(ref, deps.apiBaseUrl ?? API_BASE_URL);
      if (url && deps.playSound) await deps.playSound(url);
    } catch (error) {
      console.error(`run action ${action.kind} failed:`, error);
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

/**
 * 默认的浏览器语音实现：后端下发的音色 ID（如 zh-CN-XiaoxiaoNeural）与浏览器
 * SpeechSynthesisVoice.name（如 "Microsoft Xiaoxiao Online"）对不上，故按语言 +
 * 音色名关键词做近似匹配，而不是精确相等。
 */
export function speakWithBrowser(
  text: string,
  voiceId?: string,
  synth: SpeechSynthesis | null = typeof window !== 'undefined' ? window.speechSynthesis : null,
): Promise<void> {
  return new Promise((resolve) => {
    if (!synth || !text) {
      resolve();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 1;

    const voices = synth.getVoices();
    const selected = pickVoice(voices, voiceId);
    if (selected) utterance.voice = selected;

    const done = () => resolve();
    utterance.onend = done;
    utterance.onerror = done;
    try {
      synth.speak(utterance);
    } catch {
      done();
    }
  });
}

const VOICE_HINTS: Array<{ idPattern: RegExp; namePatterns: RegExp[] }> = [
  { idPattern: /Xiaoxiao/i, namePatterns: [/Xiaoxiao/i, /female|女/i] },
  { idPattern: /Yunxi/i, namePatterns: [/Yunxi/i, /male|男/i] },
  { idPattern: /Xiaoyi/i, namePatterns: [/Xiaoyi/i] },
  { idPattern: /Yunjian|Yunyang|Yunye|Yunfeng/i, namePatterns: [/Yunjian|Yunyang|Yunye|Yunfeng/i, /male|男/i] },
  { idPattern: /Xiaochen|Xiaorui|Xiaomeng/i, namePatterns: [/Xiaochen|Xiaorui|Xiaomeng/i, /female|女/i] },
];

/** 从可用音色里挑一个最接近后端所给 ID 的；挑不到就选第一个中文音色。 */
export function pickVoice(voices: SpeechSynthesisVoice[], voiceId?: string): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  const zhVoices = voices.filter((v) => v.lang?.toLowerCase().includes('zh') || v.name?.includes('Chinese'));
  const pool = zhVoices.length > 0 ? zhVoices : voices;

  if (voiceId) {
    const hint = VOICE_HINTS.find((h) => h.idPattern.test(voiceId));
    if (hint) {
      for (const pattern of hint.namePatterns) {
        const hit = pool.find((v) => pattern.test(v.name));
        if (hit) return hit;
      }
    }
    const exact = pool.find((v) => v.name === voiceId);
    if (exact) return exact;
  }
  return pool[0] ?? null;
}

/** 浏览器系统通知：需要用户已授权，未授权时静默跳过。 */
export function sendBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title || '捷音坊', { body });
  } catch {
    // 某些嵌入环境不允许 new Notification，忽略即可
  }
}
