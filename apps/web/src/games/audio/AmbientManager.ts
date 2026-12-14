import { audioEngine } from './AudioEngine';
import { audioMixer } from './AudioMixer';

export type AmbienceId =
  | 'underwater-deep'
  | 'underwater-dive'
  | 'underwater-tension'
  | 'underwater-arcade'
  | 'underwater-bubbles'
  | 'space-cinematic'
  | 'space-cosmic'
  | 'space-alien'
  | 'space-drone'
  | 'arcade-arena'
  | 'road-highway'
  | 'road-moto'
  | 'road-night'
  | 'water-racing'
  | 'wind-mountain'
  | 'propulsion-space'
  | 'tank-mechanical'
  | 'urban-traffic'
  | 'night-wind'
  | 'suspense-fog'
  | 'ceramic-study'
  | 'quiet-concentration'
  | 'tabletop-felt'
  | 'wooden-workshop'
  | 'crystal-sanctum'
  | 'aquatic-glass'
  | 'labyrinth-portal'
  | 'melodic-synth'
  | 'tournament-room'
  | 'strategy-parlor'
  | 'maritime-breeze'
  | 'tropical-orchard'
  | 'retro-arcade'
  | 'jungle-canopy'
  | 'skyline-heights'
  | 'treasure-cavern'
  | 'travel-highway'
  | 'alpine-breeze'
  | 'open-sky'
  | 'synthwave-city'
  | 'cricket-stadium'
  | 'football-stadium'
  | 'basketball-arena'
  | 'bowling-alley'
  | 'golf-meadow'
  | 'darts-hall'
  | 'archery-field'
  | 'air-hockey-table'
  | 'table-tennis-hall'
  | 'billiards-lounge';

export interface AmbienceParams {
  /** Normalized 0..1 speed/movement factor for engines, water wake, wind. */
  speed?: number;
  /** Normalized 0..1 intensity factor. */
  intensity?: number;
  /** Normalized 0..1 tension/depth factor. */
  tension?: number;
}

interface AmbiencePreset {
  baseFreq: number;
  maxFreq: number;
  wave: OscillatorType;
  subFreq: number;
  noiseFilterType: BiquadFilterType;
  noiseBaseHz: number;
  noiseMaxHz: number;
  noiseQ: number;
  oscGain: number;
  noiseGain: number;
}

const AMBIENCE_PRESETS: Record<AmbienceId, AmbiencePreset> = {
  'underwater-deep': {
    baseFreq: 68, maxFreq: 84, wave: 'sine', subFreq: 102,
    noiseFilterType: 'lowpass', noiseBaseHz: 260, noiseMaxHz: 420, noiseQ: 1.4,
    oscGain: 0.045, noiseGain: 0.055,
  },
  'underwater-dive': {
    baseFreq: 76, maxFreq: 104, wave: 'sine', subFreq: 114,
    noiseFilterType: 'bandpass', noiseBaseHz: 320, noiseMaxHz: 620, noiseQ: 2.2,
    oscGain: 0.05, noiseGain: 0.05,
  },
  'underwater-tension': {
    baseFreq: 58, maxFreq: 92, wave: 'triangle', subFreq: 87,
    noiseFilterType: 'lowpass', noiseBaseHz: 220, noiseMaxHz: 520, noiseQ: 1.8,
    oscGain: 0.055, noiseGain: 0.05,
  },
  'underwater-arcade': {
    baseFreq: 86, maxFreq: 112, wave: 'triangle', subFreq: 129,
    noiseFilterType: 'bandpass', noiseBaseHz: 420, noiseMaxHz: 700, noiseQ: 2.0,
    oscGain: 0.04, noiseGain: 0.04,
  },
  'underwater-bubbles': {
    baseFreq: 98, maxFreq: 120, wave: 'sine', subFreq: 147,
    noiseFilterType: 'bandpass', noiseBaseHz: 560, noiseMaxHz: 880, noiseQ: 3.0,
    oscGain: 0.032, noiseGain: 0.035,
  },
  'space-cinematic': {
    baseFreq: 62, maxFreq: 86, wave: 'sine', subFreq: 93,
    noiseFilterType: 'lowpass', noiseBaseHz: 280, noiseMaxHz: 520, noiseQ: 1.2,
    oscGain: 0.05, noiseGain: 0.035,
  },
  'space-cosmic': {
    baseFreq: 74, maxFreq: 98, wave: 'triangle', subFreq: 111,
    noiseFilterType: 'bandpass', noiseBaseHz: 480, noiseMaxHz: 860, noiseQ: 2.4,
    oscGain: 0.042, noiseGain: 0.03,
  },
  'space-alien': {
    baseFreq: 82, maxFreq: 116, wave: 'sine', subFreq: 123,
    noiseFilterType: 'bandpass', noiseBaseHz: 390, noiseMaxHz: 780, noiseQ: 3.4,
    oscGain: 0.044, noiseGain: 0.034,
  },
  'space-drone': {
    baseFreq: 55, maxFreq: 78, wave: 'sawtooth', subFreq: 82.5,
    noiseFilterType: 'lowpass', noiseBaseHz: 210, noiseMaxHz: 440, noiseQ: 1.5,
    oscGain: 0.038, noiseGain: 0.04,
  },
  'arcade-arena': {
    baseFreq: 92, maxFreq: 110, wave: 'sine', subFreq: 138,
    noiseFilterType: 'bandpass', noiseBaseHz: 640, noiseMaxHz: 940, noiseQ: 1.6,
    oscGain: 0.025, noiseGain: 0.03,
  },
  'road-highway': {
    baseFreq: 72, maxFreq: 175, wave: 'sawtooth', subFreq: 36,
    noiseFilterType: 'lowpass', noiseBaseHz: 320, noiseMaxHz: 1100, noiseQ: 1.1,
    oscGain: 0.055, noiseGain: 0.06,
  },
  'road-moto': {
    baseFreq: 95, maxFreq: 235, wave: 'sawtooth', subFreq: 47.5,
    noiseFilterType: 'bandpass', noiseBaseHz: 480, noiseMaxHz: 1450, noiseQ: 1.6,
    oscGain: 0.05, noiseGain: 0.055,
  },
  'road-night': {
    baseFreq: 68, maxFreq: 162, wave: 'triangle', subFreq: 102,
    noiseFilterType: 'lowpass', noiseBaseHz: 340, noiseMaxHz: 1050, noiseQ: 1.3,
    oscGain: 0.052, noiseGain: 0.055,
  },
  'water-racing': {
    baseFreq: 84, maxFreq: 184, wave: 'triangle', subFreq: 42,
    noiseFilterType: 'bandpass', noiseBaseHz: 520, noiseMaxHz: 1500, noiseQ: 1.4,
    oscGain: 0.048, noiseGain: 0.068,
  },
  'wind-mountain': {
    baseFreq: 78, maxFreq: 168, wave: 'sawtooth', subFreq: 39,
    noiseFilterType: 'bandpass', noiseBaseHz: 380, noiseMaxHz: 1200, noiseQ: 2.0,
    oscGain: 0.048, noiseGain: 0.058,
  },
  'propulsion-space': {
    baseFreq: 88, maxFreq: 196, wave: 'triangle', subFreq: 132,
    noiseFilterType: 'lowpass', noiseBaseHz: 360, noiseMaxHz: 1150, noiseQ: 1.5,
    oscGain: 0.052, noiseGain: 0.05,
  },
  'tank-mechanical': {
    baseFreq: 52, maxFreq: 108, wave: 'sawtooth', subFreq: 26,
    noiseFilterType: 'lowpass', noiseBaseHz: 220, noiseMaxHz: 560, noiseQ: 1.8,
    oscGain: 0.055, noiseGain: 0.06,
  },
  'urban-traffic': {
    baseFreq: 64, maxFreq: 84, wave: 'sine', subFreq: 96,
    noiseFilterType: 'lowpass', noiseBaseHz: 300, noiseMaxHz: 520, noiseQ: 1.1,
    oscGain: 0.025, noiseGain: 0.042,
  },
  'night-wind': {
    baseFreq: 72, maxFreq: 108, wave: 'sine', subFreq: 108,
    noiseFilterType: 'bandpass', noiseBaseHz: 460, noiseMaxHz: 980, noiseQ: 2.5,
    oscGain: 0.028, noiseGain: 0.045,
  },
  'suspense-fog': {
    baseFreq: 54, maxFreq: 86, wave: 'triangle', subFreq: 81,
    noiseFilterType: 'lowpass', noiseBaseHz: 240, noiseMaxHz: 540, noiseQ: 1.7,
    oscGain: 0.045, noiseGain: 0.048,
  },
  'ceramic-study': {
    baseFreq: 110, maxFreq: 124, wave: 'sine', subFreq: 165,
    noiseFilterType: 'lowpass', noiseBaseHz: 320, noiseMaxHz: 460, noiseQ: 1.0,
    oscGain: 0.018, noiseGain: 0.016,
  },
  'quiet-concentration': {
    baseFreq: 98, maxFreq: 108, wave: 'sine', subFreq: 147,
    noiseFilterType: 'lowpass', noiseBaseHz: 260, noiseMaxHz: 380, noiseQ: 1.1,
    oscGain: 0.015, noiseGain: 0.014,
  },
  'tabletop-felt': {
    baseFreq: 104, maxFreq: 116, wave: 'sine', subFreq: 156,
    noiseFilterType: 'lowpass', noiseBaseHz: 340, noiseMaxHz: 480, noiseQ: 1.2,
    oscGain: 0.018, noiseGain: 0.018,
  },
  'wooden-workshop': {
    baseFreq: 92, maxFreq: 106, wave: 'triangle', subFreq: 138,
    noiseFilterType: 'bandpass', noiseBaseHz: 380, noiseMaxHz: 520, noiseQ: 1.4,
    oscGain: 0.016, noiseGain: 0.016,
  },
  'crystal-sanctum': {
    baseFreq: 130.81, maxFreq: 146.83, wave: 'sine', subFreq: 196,
    noiseFilterType: 'bandpass', noiseBaseHz: 620, noiseMaxHz: 880, noiseQ: 2.4,
    oscGain: 0.022, noiseGain: 0.015,
  },
  'aquatic-glass': {
    baseFreq: 88, maxFreq: 108, wave: 'sine', subFreq: 132,
    noiseFilterType: 'bandpass', noiseBaseHz: 440, noiseMaxHz: 720, noiseQ: 2.2,
    oscGain: 0.024, noiseGain: 0.028,
  },
  'labyrinth-portal': {
    baseFreq: 73.42, maxFreq: 92.5, wave: 'triangle', subFreq: 110.13,
    noiseFilterType: 'lowpass', noiseBaseHz: 280, noiseMaxHz: 520, noiseQ: 1.6,
    oscGain: 0.028, noiseGain: 0.026,
  },
  'melodic-synth': {
    baseFreq: 82.41, maxFreq: 98, wave: 'sine', subFreq: 123.47,
    noiseFilterType: 'bandpass', noiseBaseHz: 480, noiseMaxHz: 740, noiseQ: 1.5,
    oscGain: 0.02, noiseGain: 0.016,
  },
  'tournament-room': {
    baseFreq: 87.31, maxFreq: 96, wave: 'sine', subFreq: 130.96,
    noiseFilterType: 'lowpass', noiseBaseHz: 280, noiseMaxHz: 360, noiseQ: 1.0,
    oscGain: 0.014, noiseGain: 0.018,
  },
  'strategy-parlor': {
    baseFreq: 96, maxFreq: 108, wave: 'sine', subFreq: 144,
    noiseFilterType: 'lowpass', noiseBaseHz: 310, noiseMaxHz: 420, noiseQ: 1.1,
    oscGain: 0.016, noiseGain: 0.016,
  },
  'maritime-breeze': {
    baseFreq: 74, maxFreq: 96, wave: 'sine', subFreq: 111,
    noiseFilterType: 'lowpass', noiseBaseHz: 340, noiseMaxHz: 620, noiseQ: 1.3,
    oscGain: 0.025, noiseGain: 0.042,
  },
  'tropical-orchard': {
    baseFreq: 116.54, maxFreq: 138, wave: 'sine', subFreq: 174.61,
    noiseFilterType: 'bandpass', noiseBaseHz: 520, noiseMaxHz: 840, noiseQ: 2.0,
    oscGain: 0.018, noiseGain: 0.026,
  },
  'retro-arcade': {
    baseFreq: 88, maxFreq: 112, wave: 'triangle', subFreq: 132,
    noiseFilterType: 'bandpass', noiseBaseHz: 580, noiseMaxHz: 920, noiseQ: 1.6,
    oscGain: 0.022, noiseGain: 0.02,
  },
  'jungle-canopy': {
    baseFreq: 92, maxFreq: 110, wave: 'sine', subFreq: 138,
    noiseFilterType: 'bandpass', noiseBaseHz: 460, noiseMaxHz: 780, noiseQ: 2.2,
    oscGain: 0.02, noiseGain: 0.03,
  },
  'skyline-heights': {
    baseFreq: 98, maxFreq: 124, wave: 'sine', subFreq: 147,
    noiseFilterType: 'bandpass', noiseBaseHz: 420, noiseMaxHz: 740, noiseQ: 1.9,
    oscGain: 0.022, noiseGain: 0.022,
  },
  'treasure-cavern': {
    baseFreq: 82.41, maxFreq: 102, wave: 'sine', subFreq: 123.47,
    noiseFilterType: 'lowpass', noiseBaseHz: 310, noiseMaxHz: 520, noiseQ: 1.4,
    oscGain: 0.024, noiseGain: 0.022,
  },
  'travel-highway': {
    baseFreq: 76, maxFreq: 132, wave: 'triangle', subFreq: 38,
    noiseFilterType: 'lowpass', noiseBaseHz: 340, noiseMaxHz: 860, noiseQ: 1.2,
    oscGain: 0.032, noiseGain: 0.044,
  },
  'alpine-breeze': {
    baseFreq: 104, maxFreq: 130, wave: 'sine', subFreq: 156,
    noiseFilterType: 'bandpass', noiseBaseHz: 500, noiseMaxHz: 960, noiseQ: 2.4,
    oscGain: 0.018, noiseGain: 0.032,
  },
  'open-sky': {
    baseFreq: 110, maxFreq: 142, wave: 'sine', subFreq: 165,
    noiseFilterType: 'bandpass', noiseBaseHz: 620, noiseMaxHz: 1120, noiseQ: 2.1,
    oscGain: 0.02, noiseGain: 0.034,
  },
  'synthwave-city': {
    baseFreq: 73.42, maxFreq: 118, wave: 'sawtooth', subFreq: 36.71,
    noiseFilterType: 'lowpass', noiseBaseHz: 360, noiseMaxHz: 880, noiseQ: 1.5,
    oscGain: 0.03, noiseGain: 0.028,
  },
  'cricket-stadium': {
    baseFreq: 98, maxFreq: 126, wave: 'sine', subFreq: 147,
    noiseFilterType: 'bandpass', noiseBaseHz: 540, noiseMaxHz: 980, noiseQ: 1.4,
    oscGain: 0.024, noiseGain: 0.048,
  },
  'football-stadium': {
    baseFreq: 92, maxFreq: 120, wave: 'sine', subFreq: 138,
    noiseFilterType: 'bandpass', noiseBaseHz: 500, noiseMaxHz: 940, noiseQ: 1.3,
    oscGain: 0.024, noiseGain: 0.046,
  },
  'basketball-arena': {
    baseFreq: 104, maxFreq: 128, wave: 'triangle', subFreq: 156,
    noiseFilterType: 'bandpass', noiseBaseHz: 600, noiseMaxHz: 960, noiseQ: 1.5,
    oscGain: 0.02, noiseGain: 0.036,
  },
  'bowling-alley': {
    baseFreq: 86, maxFreq: 108, wave: 'sine', subFreq: 129,
    noiseFilterType: 'lowpass', noiseBaseHz: 320, noiseMaxHz: 560, noiseQ: 1.2,
    oscGain: 0.022, noiseGain: 0.028,
  },
  'golf-meadow': {
    baseFreq: 112, maxFreq: 128, wave: 'sine', subFreq: 168,
    noiseFilterType: 'bandpass', noiseBaseHz: 480, noiseMaxHz: 760, noiseQ: 2.2,
    oscGain: 0.016, noiseGain: 0.024,
  },
  'darts-hall': {
    baseFreq: 90, maxFreq: 106, wave: 'sine', subFreq: 135,
    noiseFilterType: 'lowpass', noiseBaseHz: 360, noiseMaxHz: 540, noiseQ: 1.1,
    oscGain: 0.02, noiseGain: 0.028,
  },
  'archery-field': {
    baseFreq: 108, maxFreq: 124, wave: 'sine', subFreq: 162,
    noiseFilterType: 'bandpass', noiseBaseHz: 520, noiseMaxHz: 840, noiseQ: 2.3,
    oscGain: 0.016, noiseGain: 0.026,
  },
  'air-hockey-table': {
    baseFreq: 120, maxFreq: 148, wave: 'sine', subFreq: 60,
    noiseFilterType: 'highpass', noiseBaseHz: 920, noiseMaxHz: 1450, noiseQ: 1.3,
    oscGain: 0.02, noiseGain: 0.044,
  },
  'table-tennis-hall': {
    baseFreq: 96, maxFreq: 112, wave: 'sine', subFreq: 144,
    noiseFilterType: 'bandpass', noiseBaseHz: 580, noiseMaxHz: 820, noiseQ: 1.5,
    oscGain: 0.018, noiseGain: 0.024,
  },
  'billiards-lounge': {
    baseFreq: 87.31, maxFreq: 98, wave: 'sine', subFreq: 130.96,
    noiseFilterType: 'lowpass', noiseBaseHz: 300, noiseMaxHz: 420, noiseQ: 1.1,
    oscGain: 0.016, noiseGain: 0.018,
  },
};

class AmbientManagerImpl {
  private activeId: AmbienceId | null = null;
  private masterGain: GainNode | null = null;
  private mainOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private noiseSrc: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private oscGainNode: GainNode | null = null;
  private noiseGainNode: GainNode | null = null;
  private paused = false;

  private teardownNodes(): void {
    const nodes: Array<AudioScheduledSourceNode | AudioNode | null> = [
      this.mainOsc,
      this.subOsc,
      this.noiseSrc,
      this.noiseFilter,
      this.oscGainNode,
      this.noiseGainNode,
      this.masterGain,
    ];
    for (const n of nodes) {
      if (!n) continue;
      try {
        if ('stop' in n && typeof (n as AudioScheduledSourceNode).stop === 'function') {
          (n as AudioScheduledSourceNode).stop();
        }
        n.disconnect();
      } catch {
        // Ignore already stopped/disconnected nodes
      }
    }
    this.mainOsc = null;
    this.subOsc = null;
    this.noiseSrc = null;
    this.noiseFilter = null;
    this.oscGainNode = null;
    this.noiseGainNode = null;
    this.masterGain = null;
  }

  start(id: AmbienceId, fadeInMs = 380): void {
    if (typeof window === 'undefined') return;
    if (this.activeId === id && this.masterGain) {
      this.paused = false;
      return;
    }
    this.stop(0);
    this.activeId = id;
    this.paused = false;

    const ctx = audioEngine.ensureContext();
    const bus = audioMixer.getChannelNode('ambient');
    const noiseBuf = audioEngine.getNoiseBuffer();
    if (!ctx || !bus) return;

    const preset = AMBIENCE_PRESETS[id];
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(1, now + Math.max(0.05, fadeInMs / 1000));
    master.connect(bus);
    this.masterGain = master;

    // Continuous pitched layer (engine/drone/sub)
    if (audioEngine.canSpawnSource()) {
      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(preset.oscGain, now);
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(Math.max(260, preset.maxFreq * 3.2), now);
      oscGain.connect(lowpass);
      lowpass.connect(master);
      this.oscGainNode = oscGain;

      const osc = ctx.createOscillator();
      osc.type = preset.wave;
      osc.frequency.setValueAtTime(preset.baseFreq, now);
      osc.connect(oscGain);
      audioEngine.trackSource(osc, [oscGain, lowpass]);
      osc.start(now);
      this.mainOsc = osc;

      if (audioEngine.canSpawnSource()) {
        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(preset.subFreq, now);
        const subGain = ctx.createGain();
        subGain.gain.setValueAtTime(0.45, now);
        sub.connect(subGain);
        subGain.connect(oscGain);
        audioEngine.trackSource(sub, [subGain]);
        sub.start(now);
        this.subOsc = sub;
      }
    }

    // Continuous filtered noise bed (water/wind/road/space)
    if (noiseBuf && audioEngine.canSpawnSource()) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuf;
      nSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = preset.noiseFilterType;
      filter.frequency.setValueAtTime(preset.noiseBaseHz, now);
      filter.Q.setValueAtTime(preset.noiseQ, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(preset.noiseGain, now);

      nSrc.connect(filter);
      filter.connect(nGain);
      nGain.connect(master);
      audioEngine.trackSource(nSrc, [filter, nGain]);
      nSrc.start(now);

      this.noiseSrc = nSrc;
      this.noiseFilter = filter;
      this.noiseGainNode = nGain;
    }
  }

  /** Smoothly updates continuous oscillator/filter AudioParams without creating new nodes. */
  updateParams(params: AmbienceParams): void {
    if (this.paused || !this.activeId) return;
    const ctx = audioEngine.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const preset = AMBIENCE_PRESETS[this.activeId];
    const speed = Math.max(0, Math.min(1, params.speed ?? 0.3));
    const intensity = Math.max(0, Math.min(1, params.intensity ?? 0.5));
    const tension = Math.max(0, Math.min(1, params.tension ?? 0.2));
    const mod = Math.min(1, speed * 0.75 + tension * 0.25);
    const now = ctx.currentTime;

    if (this.mainOsc) {
      const f = preset.baseFreq + (preset.maxFreq - preset.baseFreq) * mod;
      this.mainOsc.frequency.setTargetAtTime(f, now, 0.08);
    }
    if (this.subOsc) {
      const sf = preset.subFreq * (1 + mod * 0.35);
      this.subOsc.frequency.setTargetAtTime(sf, now, 0.08);
    }
    if (this.noiseFilter) {
      const nf = preset.noiseBaseHz + (preset.noiseMaxHz - preset.noiseBaseHz) * mod;
      this.noiseFilter.frequency.setTargetAtTime(nf, now, 0.09);
    }
    if (this.oscGainNode) {
      this.oscGainNode.gain.setTargetAtTime(preset.oscGain * (0.65 + intensity * 0.55), now, 0.09);
    }
    if (this.noiseGainNode) {
      this.noiseGainNode.gain.setTargetAtTime(preset.noiseGain * (0.65 + intensity * 0.55), now, 0.09);
    }
  }

  pause(): void {
    this.paused = true;
    const ctx = audioEngine.ensureContext();
    if (ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
    }
  }

  resume(): void {
    this.paused = false;
    const ctx = audioEngine.ensureContext();
    if (ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(1, ctx.currentTime, 0.08);
    }
  }

  stop(fadeOutMs = 200): void {
    this.activeId = null;
    this.paused = false;
    const ctx = audioEngine.ensureContext();
    if (ctx && this.masterGain && fadeOutMs > 0) {
      const now = ctx.currentTime;
      const gain = this.masterGain;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.linearRampToValueAtTime(0.0001, now + fadeOutMs / 1000);
      } catch {
        // Ignore
      }
      window.setTimeout(() => {
        if (!this.activeId) this.teardownNodes();
      }, fadeOutMs + 40);
    } else {
      this.teardownNodes();
    }
  }

  getActiveAmbience(): AmbienceId | null {
    return this.activeId;
  }
}

export const ambientManager = new AmbientManagerImpl();
