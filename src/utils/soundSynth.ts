/**
 * 内置音效合成器
 *
 * 后端内置了 110 条音效，但仓库里没有对应的 mp3（历史数据指向 /audios/*.mp3，
 * 既无文件也无路由）。与其塞 110 个二进制进仓库，不如按 ID 用 Web Audio 现场合成：
 * 零外部请求、离线可用、体积为零。音色由 ID 里的关键词决定，前端只认 ID。
 */

/** 音效家族：决定波形与旋律轮廓 */
export type SoundFamily =
  | 'bell'
  | 'gong'
  | 'cheer'
  | 'firework'
  | 'horn'
  | 'drum'
  | 'animal'
  | 'nature'
  | 'instrument'
  | 'electronic'
  | 'game'
  | 'speech';

const KEYWORDS: Array<{ match: RegExp; family: SoundFamily }> = [
  { match: /bell|chime|church|wind_chime|dinner/, family: 'bell' },
  { match: /gong|drum|chinese_drum|orchestra/, family: 'gong' },
  { match: /cheer|hooray|yahoo|woohoo|yay|hurrah|applause|clap|ovation/, family: 'cheer' },
  { match: /firework|firecracker|sparkler/, family: 'firework' },
  { match: /fanfare|trumpet|horn/, family: 'horn' },
  { match: /drum|beat|heart_beat|touchdown|slam/, family: 'drum' },
  { match: /rooster|bird|dolphin|elephant|lion|animal/, family: 'animal' },
  { match: /thunder|rain|wind|ocean|waterfall|wave/, family: 'nature' },
  { match: /piano|violin|guitar|flute|sax|guzheng|erhu|pipa|dizi|music|song|melody/, family: 'instrument' },
  { match: /synth|electronic|digital|tech|cyber|robot|ai|satellite|innovation/, family: 'electronic' },
  { match: /game|coin|power_up|bonus|high_score|level_up|achievement|victory|win|champion/, family: 'game' },
];

/** 由音效 ID 推出音效家族；未知 ID 落到通用铃音。 */
export function familyForSoundId(id: string): SoundFamily {
  const clean = id.replace(/^builtin:/, '');
  for (const { match, family } of KEYWORDS) {
    if (match.test(clean)) return family;
  }
  return 'bell';
}

/** 每个家族一组音符（频率与相对时长），让同类音效听起来是一家人。 */
const PATTERNS: Record<SoundFamily, Array<{ freq: number; dur: number; delay: number }>> = {
  bell: [
    { freq: 880, dur: 0.9, delay: 0 },
    { freq: 1320, dur: 0.7, delay: 0.12 },
  ],
  gong: [
    { freq: 196, dur: 1.6, delay: 0 },
    { freq: 294, dur: 1.2, delay: 0.05 },
  ],
  cheer: [
    { freq: 523, dur: 0.18, delay: 0 },
    { freq: 659, dur: 0.18, delay: 0.1 },
    { freq: 784, dur: 0.3, delay: 0.2 },
  ],
  firework: [
    { freq: 1200, dur: 0.08, delay: 0 },
    { freq: 700, dur: 0.5, delay: 0.15 },
  ],
  horn: [
    { freq: 392, dur: 0.25, delay: 0 },
    { freq: 523, dur: 0.25, delay: 0.2 },
    { freq: 659, dur: 0.45, delay: 0.4 },
  ],
  drum: [
    { freq: 110, dur: 0.25, delay: 0 },
    { freq: 90, dur: 0.25, delay: 0.15 },
  ],
  animal: [
    { freq: 640, dur: 0.3, delay: 0 },
    { freq: 480, dur: 0.4, delay: 0.2 },
  ],
  nature: [
    { freq: 320, dur: 1.2, delay: 0 },
  ],
  instrument: [
    { freq: 523, dur: 0.4, delay: 0 },
    { freq: 622, dur: 0.4, delay: 0.25 },
    { freq: 784, dur: 0.6, delay: 0.5 },
  ],
  electronic: [
    { freq: 1046, dur: 0.12, delay: 0 },
    { freq: 1318, dur: 0.12, delay: 0.1 },
    { freq: 1568, dur: 0.2, delay: 0.2 },
  ],
  game: [
    { freq: 659, dur: 0.12, delay: 0 },
    { freq: 880, dur: 0.12, delay: 0.1 },
    { freq: 1046, dur: 0.24, delay: 0.2 },
  ],
  speech: [],
};

const WAVEFORMS: Record<SoundFamily, OscillatorType> = {
  bell: 'sine',
  gong: 'triangle',
  cheer: 'square',
  firework: 'sawtooth',
  horn: 'sawtooth',
  drum: 'triangle',
  animal: 'square',
  nature: 'sine',
  instrument: 'triangle',
  electronic: 'square',
  game: 'square',
  speech: 'sine',
};

let sharedContext: AudioContext | null = null;

/** 复用同一个 AudioContext：浏览器通常会限制并发上下文数量。 */
export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedContext) {
    try {
      sharedContext = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedContext.state === 'suspended') {
    void sharedContext.resume().catch(() => undefined);
  }
  return sharedContext;
}

/**
 * 播放一个内置音效。返回总时长（秒），用于串行播报排队；音频不可用时返回 0。
 */
export function playBuiltinSound(id: string, volume = 0.6): number {
  const ctx = getAudioContext();
  if (!ctx) return 0;

  const family = familyForSoundId(id);
  const pattern = PATTERNS[family];
  if (pattern.length === 0) return 0;

  const t0 = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = Math.max(0, Math.min(1, volume));
  master.connect(ctx.destination);

  let end = 0;
  for (const note of pattern) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = WAVEFORMS[family];
    osc.frequency.setValueAtTime(note.freq, t0 + note.delay);

    const start = t0 + note.delay;
    const stop = start + note.dur;
    // 短促的起音 + 指数衰减，避免方波边缘的爆音
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.9, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, stop);

    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(stop + 0.02);
    end = Math.max(end, note.delay + note.dur);
  }
  return end;
}

/** 供测试/调用方清理 */
export function resetAudioContextForTest(): void {
  sharedContext = null;
}
