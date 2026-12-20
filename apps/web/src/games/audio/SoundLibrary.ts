import { audioEngine } from './AudioEngine';
import { audioMixer, type AudioChannel } from './AudioMixer';

export type UiSoundId =
  | 'ui.tap'
  | 'ui.cardSelect'
  | 'ui.modalOpen'
  | 'ui.modalClose'
  | 'ui.coinTier'
  | 'ui.toggle'
  | 'ui.confirm'
  | 'ui.error'
  | 'ui.countdown'
  | 'ui.gameStart';

export type GameplaySoundId =
  | 'game.pickup'
  | 'game.impactSoft'
  | 'game.impactStrong'
  | 'game.bounce'
  | 'game.jump'
  | 'game.land'
  | 'game.match'
  | 'game.incorrect'
  | 'game.combo'
  | 'game.levelUp'
  | 'game.goal'
  | 'game.puzzleSelect'
  | 'game.cardPlace'
  | 'game.tileMove'
  | 'game.timerWarn';

export type ResultSoundId =
  | 'result.victory'
  | 'result.personalBest'
  | 'result.coinReward'
  | 'result.neutral'
  | 'result.unsuccessful';

export type SoundId = UiSoundId | GameplaySoundId | ResultSoundId;

interface ToneSpec {
  f0: number;
  f1?: number;
  dur: number;
  type: OscillatorType;
  delay?: number;
  gain?: number;
  attack?: number;
  jitter?: number;
  pan?: number;
}

interface NoiseSpec {
  dur: number;
  filterFreq: number;
  filterType?: BiquadFilterType;
  q?: number;
  delay?: number;
  gain?: number;
  pan?: number;
}

export interface SoundRecipe {
  channel: AudioChannel;
  cooldownMs?: number;
  duckMs?: number;
  tones?: ToneSpec[];
  noise?: NoiseSpec[];
}

const RECIPES: Record<SoundId, SoundRecipe> = {
  // UI (10)
  'ui.tap': {
    channel: 'ui',
    cooldownMs: 35,
    tones: [{ f0: 540, f1: 420, dur: 0.045, type: 'triangle', gain: 0.14, attack: 0.004, jitter: 0.03 }],
  },
  'ui.cardSelect': {
    channel: 'ui',
    cooldownMs: 50,
    tones: [
      { f0: 520, f1: 680, dur: 0.055, type: 'sine', gain: 0.14, attack: 0.004 },
      { f0: 780, f1: 920, dur: 0.06, type: 'triangle', delay: 0.025, gain: 0.08, attack: 0.004 },
    ],
  },
  'ui.modalOpen': {
    channel: 'ui',
    cooldownMs: 80,
    tones: [
      { f0: 360, f1: 540, dur: 0.09, type: 'sine', gain: 0.12, attack: 0.01 },
      { f0: 540, f1: 720, dur: 0.11, type: 'triangle', delay: 0.04, gain: 0.09, attack: 0.01 },
    ],
  },
  'ui.modalClose': {
    channel: 'ui',
    cooldownMs: 80,
    tones: [{ f0: 480, f1: 310, dur: 0.08, type: 'sine', gain: 0.11, attack: 0.006 }],
  },
  'ui.coinTier': {
    channel: 'ui',
    cooldownMs: 45,
    tones: [
      { f0: 880, f1: 940, dur: 0.05, type: 'sine', gain: 0.13, attack: 0.003, jitter: 0.02 },
      { f0: 1320, f1: 1360, dur: 0.08, type: 'triangle', delay: 0.03, gain: 0.09, attack: 0.003 },
    ],
  },
  'ui.toggle': {
    channel: 'ui',
    cooldownMs: 40,
    tones: [{ f0: 620, f1: 760, dur: 0.045, type: 'sine', gain: 0.12, attack: 0.003 }],
  },
  'ui.confirm': {
    channel: 'ui',
    cooldownMs: 80,
    tones: [
      { f0: 523.25, dur: 0.07, type: 'triangle', gain: 0.14, attack: 0.005 },
      { f0: 783.99, dur: 0.12, type: 'sine', delay: 0.06, gain: 0.14, attack: 0.005 },
    ],
  },
  'ui.error': {
    channel: 'ui',
    cooldownMs: 120,
    tones: [
      { f0: 260, f1: 180, dur: 0.12, type: 'triangle', gain: 0.15, attack: 0.006 },
      { f0: 190, f1: 130, dur: 0.14, type: 'sine', delay: 0.09, gain: 0.14, attack: 0.006 },
    ],
  },
  'ui.countdown': {
    channel: 'ui',
    cooldownMs: 80,
    tones: [{ f0: 660, dur: 0.07, type: 'sine', gain: 0.15, attack: 0.004 }],
  },
  'ui.gameStart': {
    channel: 'ui',
    cooldownMs: 150,
    duckMs: 400,
    tones: [
      { f0: 440, dur: 0.08, type: 'triangle', gain: 0.14, attack: 0.005 },
      { f0: 554.37, dur: 0.08, type: 'triangle', delay: 0.07, gain: 0.14, attack: 0.005 },
      { f0: 659.25, dur: 0.14, type: 'sine', delay: 0.14, gain: 0.16, attack: 0.005 },
    ],
  },

  // Gameplay (15)
  'game.pickup': {
    channel: 'sfx',
    cooldownMs: 40,
    tones: [
      { f0: 740, f1: 988, dur: 0.06, type: 'sine', gain: 0.14, attack: 0.003, jitter: 0.04 },
      { f0: 1175, f1: 1318, dur: 0.09, type: 'triangle', delay: 0.035, gain: 0.1, attack: 0.003 },
    ],
  },
  'game.impactSoft': {
    channel: 'sfx',
    cooldownMs: 40,
    tones: [{ f0: 240, f1: 120, dur: 0.06, type: 'triangle', gain: 0.13, attack: 0.003, jitter: 0.06 }],
    noise: [{ dur: 0.035, filterFreq: 900, filterType: 'lowpass', gain: 0.05 }],
  },
  'game.impactStrong': {
    channel: 'sfx',
    cooldownMs: 65,
    tones: [{ f0: 140, f1: 42, dur: 0.24, type: 'sawtooth', gain: 0.16, attack: 0.004, jitter: 0.05 }],
    noise: [{ dur: 0.22, filterFreq: 650, filterType: 'lowpass', q: 1.4, gain: 0.16 }],
  },
  'game.bounce': {
    channel: 'sfx',
    cooldownMs: 35,
    tones: [{ f0: 320, f1: 480, dur: 0.06, type: 'sine', gain: 0.13, attack: 0.003, jitter: 0.05 }],
  },
  'game.jump': {
    channel: 'sfx',
    cooldownMs: 50,
    tones: [{ f0: 280, f1: 620, dur: 0.1, type: 'sine', gain: 0.12, attack: 0.005, jitter: 0.04 }],
  },
  'game.land': {
    channel: 'sfx',
    cooldownMs: 45,
    tones: [{ f0: 180, f1: 95, dur: 0.07, type: 'triangle', gain: 0.12, attack: 0.003 }],
    noise: [{ dur: 0.04, filterFreq: 500, filterType: 'lowpass', gain: 0.06 }],
  },
  'game.match': {
    channel: 'sfx',
    cooldownMs: 45,
    tones: [
      { f0: 523.25, f1: 659.25, dur: 0.08, type: 'sine', gain: 0.14, attack: 0.004, jitter: 0.03 },
      { f0: 783.99, f1: 1046.5, dur: 0.11, type: 'triangle', delay: 0.05, gain: 0.11, attack: 0.004 },
    ],
  },
  'game.incorrect': {
    channel: 'sfx',
    cooldownMs: 90,
    tones: [{ f0: 220, f1: 135, dur: 0.16, type: 'sawtooth', gain: 0.11, attack: 0.006 }],
  },
  'game.combo': {
    channel: 'sfx',
    cooldownMs: 60,
    tones: [
      { f0: 659.25, dur: 0.07, type: 'triangle', gain: 0.14, attack: 0.004, pan: -0.2 },
      { f0: 880, dur: 0.08, type: 'triangle', delay: 0.055, gain: 0.14, attack: 0.004, pan: 0.2 },
      { f0: 1174.66, dur: 0.13, type: 'sine', delay: 0.11, gain: 0.15, attack: 0.004 },
    ],
  },
  'game.levelUp': {
    channel: 'sfx',
    cooldownMs: 120,
    duckMs: 450,
    tones: [
      { f0: 523.25, dur: 0.09, type: 'triangle', gain: 0.15, attack: 0.005 },
      { f0: 659.25, dur: 0.09, type: 'triangle', delay: 0.08, gain: 0.15, attack: 0.005 },
      { f0: 783.99, dur: 0.1, type: 'triangle', delay: 0.16, gain: 0.15, attack: 0.005 },
      { f0: 1046.5, dur: 0.22, type: 'sine', delay: 0.24, gain: 0.17, attack: 0.006 },
    ],
  },
  'game.goal': {
    channel: 'sfx',
    cooldownMs: 100,
    duckMs: 450,
    tones: [
      { f0: 587.33, dur: 0.09, type: 'triangle', gain: 0.15, attack: 0.005 },
      { f0: 880, dur: 0.18, type: 'sine', delay: 0.08, gain: 0.16, attack: 0.005 },
    ],
    noise: [{ dur: 0.18, filterFreq: 1800, filterType: 'bandpass', q: 1.5, delay: 0.05, gain: 0.06 }],
  },
  'game.puzzleSelect': {
    channel: 'sfx',
    cooldownMs: 35,
    tones: [{ f0: 640, f1: 740, dur: 0.045, type: 'sine', gain: 0.11, attack: 0.003, jitter: 0.03 }],
  },
  'game.cardPlace': {
    channel: 'sfx',
    cooldownMs: 35,
    tones: [{ f0: 320, f1: 210, dur: 0.05, type: 'triangle', gain: 0.11, attack: 0.002 }],
    noise: [{ dur: 0.03, filterFreq: 1600, filterType: 'bandpass', gain: 0.05 }],
  },
  'game.tileMove': {
    channel: 'sfx',
    cooldownMs: 35,
    tones: [{ f0: 420, f1: 350, dur: 0.04, type: 'sine', gain: 0.1, attack: 0.003, jitter: 0.04 }],
  },
  'game.timerWarn': {
    channel: 'sfx',
    cooldownMs: 400,
    tones: [{ f0: 980, f1: 880, dur: 0.06, type: 'sine', gain: 0.12, attack: 0.003 }],
  },

  // Results (5)
  'result.victory': {
    channel: 'sfx',
    cooldownMs: 300,
    duckMs: 900,
    tones: [
      { f0: 523.25, dur: 0.11, type: 'triangle', gain: 0.16, attack: 0.005, pan: -0.25 },
      { f0: 659.25, dur: 0.11, type: 'triangle', delay: 0.1, gain: 0.16, attack: 0.005, pan: 0.25 },
      { f0: 783.99, dur: 0.12, type: 'triangle', delay: 0.2, gain: 0.17, attack: 0.005 },
      { f0: 1046.5, dur: 0.34, type: 'sine', delay: 0.3, gain: 0.19, attack: 0.008 },
    ],
  },
  'result.personalBest': {
    channel: 'sfx',
    cooldownMs: 300,
    duckMs: 850,
    tones: [
      { f0: 587.33, dur: 0.1, type: 'triangle', gain: 0.15, attack: 0.005 },
      { f0: 783.99, dur: 0.1, type: 'triangle', delay: 0.09, gain: 0.15, attack: 0.005 },
      { f0: 1174.66, dur: 0.28, type: 'sine', delay: 0.18, gain: 0.18, attack: 0.006 },
    ],
  },
  'result.coinReward': {
    channel: 'sfx',
    cooldownMs: 250,
    duckMs: 550,
    tones: [
      { f0: 987.77, dur: 0.07, type: 'sine', gain: 0.15, attack: 0.003 },
      { f0: 1318.51, dur: 0.16, type: 'triangle', delay: 0.06, gain: 0.16, attack: 0.003 },
    ],
  },
  'result.neutral': {
    channel: 'sfx',
    cooldownMs: 250,
    tones: [
      { f0: 440, dur: 0.1, type: 'sine', gain: 0.12, attack: 0.006 },
      { f0: 523.25, dur: 0.16, type: 'sine', delay: 0.09, gain: 0.12, attack: 0.006 },
    ],
  },
  'result.unsuccessful': {
    channel: 'sfx',
    cooldownMs: 250,
    duckMs: 500,
    tones: [
      { f0: 329.63, f1: 293.66, dur: 0.16, type: 'triangle', gain: 0.12, attack: 0.008 },
      { f0: 246.94, f1: 196, dur: 0.26, type: 'sine', delay: 0.15, gain: 0.12, attack: 0.008 },
    ],
  },
};

export const ALL_SOUND_IDS = Object.keys(RECIPES) as SoundId[];

const lastPlayedAt = new Map<string, number>();

export function playSound(id: SoundId, volumeScale = 1): void {
  if (volumeScale <= 0 || typeof window === 'undefined') return;
  playRecipe(id, RECIPES[id], volumeScale);
}

/** Play a lazy scene's cue through the same mix, limiter and voice budget. */
export function playRecipe(id:string, recipe:SoundRecipe, volumeScale:number):void {
  if (volumeScale <= 0 || typeof window === 'undefined') return;
  if (!recipe || audioMixer.isEffectivelyMuted(recipe.channel)) return;

  const nowMs = performance.now();
  const cd = recipe.cooldownMs ?? 30;
  const prev = lastPlayedAt.get(id) ?? -1e9;
  if (nowMs - prev < cd) return;
  lastPlayedAt.set(id, nowMs);

  const ctx = audioEngine.ensureContext();
  const bus = audioMixer.getChannelNode(recipe.channel);
  if (!ctx || !bus) return;

  if (recipe.duckMs) {
    audioMixer.duckMusic(recipe.duckMs, 0.35);
  }

  const baseTime = ctx.currentTime;

  for (const t of recipe.tones ?? []) {
    if (!audioEngine.canSpawnSource()) break;
    try {
      const start = baseTime + (t.delay ?? 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const jitter = t.jitter ? 1 + (Math.random() * 2 - 1) * t.jitter : 1;
      const f0 = Math.max(25, t.f0 * jitter);
      const f1 = Math.max(25, (t.f1 ?? t.f0) * jitter);
      const attack = Math.min(t.attack ?? 0.004, t.dur * 0.4);
      const peak = Math.max(0.001, (t.gain ?? 0.12) * volumeScale);

      osc.type = t.type;
      osc.frequency.setValueAtTime(f0, start);
      if (f1 !== f0) {
        osc.frequency.exponentialRampToValueAtTime(f1, start + t.dur);
      }

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0005, start + t.dur);

      const extras: AudioNode[] = [gain];
      if (t.pan !== undefined && typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-1, Math.min(1, t.pan)), start);
        osc.connect(gain);
        gain.connect(panner);
        panner.connect(bus);
        extras.push(panner);
      } else {
        osc.connect(gain);
        gain.connect(bus);
      }

      audioEngine.trackSource(osc, extras);
      osc.start(start);
      osc.stop(start + t.dur + 0.02);
    } catch {
      // Graceful fallback
    }
  }

  for (const n of recipe.noise ?? []) {
    if (!audioEngine.canSpawnSource()) break;
    const buf = audioEngine.getNoiseBuffer();
    if (!buf) break;
    try {
      const start = baseTime + (n.delay ?? 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = n.filterType ?? 'lowpass';
      filter.frequency.setValueAtTime(n.filterFreq, start);
      if (n.q) filter.Q.setValueAtTime(n.q, start);
      const gain = ctx.createGain();
      const peak = Math.max(0.001, (n.gain ?? 0.08) * volumeScale);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0005, start + n.dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      audioEngine.trackSource(src, [filter, gain]);
      src.start(start);
      src.stop(start + n.dur + 0.02);
    } catch {
      // Graceful fallback
    }
  }
}
