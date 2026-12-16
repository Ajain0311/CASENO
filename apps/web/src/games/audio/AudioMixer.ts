import { audioEngine } from './AudioEngine';
import { getAudioPreferences, subscribeAudioPreferences, type AudioPreferences } from './AudioPreferences';

export type AudioChannel = 'music' | 'sfx' | 'ambient' | 'ui';

class AudioMixerImpl {
  private channels = new Map<AudioChannel, GainNode>();
  private runtimeMuted = false;
  private duckMultiplier = 1;
  private duckTimer: number | null = null;
  private prefs: AudioPreferences = getAudioPreferences();

  constructor() {
    subscribeAudioPreferences((next) => {
      this.prefs = next;
      this.applyGains();
    });
  }

  setRuntimeMuted(muted: boolean): void {
    this.runtimeMuted = muted;
    this.applyGains();
  }

  isEffectivelyMuted(channel: AudioChannel): boolean {
    if (this.prefs.masterMuted || this.runtimeMuted || this.prefs.masterVolume <= 0) return true;
    if (channel === 'music' && (!this.prefs.musicEnabled || this.prefs.musicVolume <= 0)) return true;
    if ((channel === 'sfx' || channel === 'ambient') && !this.prefs.sfxEnabled) return true;
    if (channel === 'sfx' && this.prefs.sfxVolume <= 0) return true;
    if (channel === 'ambient' && this.prefs.ambientVolume <= 0) return true;
    if (channel === 'ui' && this.prefs.uiVolume <= 0) return true;
    return false;
  }

  private targetGain(channel: AudioChannel): number {
    if (this.isEffectivelyMuted(channel)) return 0;
    const master = this.prefs.masterVolume;
    switch (channel) {
      case 'music':
        return master * this.prefs.musicVolume * this.duckMultiplier;
      case 'sfx':
        return master * this.prefs.sfxVolume;
      case 'ambient':
        return master * this.prefs.ambientVolume * this.duckMultiplier;
      case 'ui':
        return master * this.prefs.uiVolume;
    }
  }

  getChannelNode(channel: AudioChannel): GainNode | null {
    const ctx = audioEngine.ensureContext();
    const out = audioEngine.getOutputNode();
    if (!ctx || !out) return null;

    let node = this.channels.get(channel);
    if (!node || node.context !== ctx) {
      node = ctx.createGain();
      node.gain.setValueAtTime(this.targetGain(channel), ctx.currentTime);
      node.connect(out);
      this.channels.set(channel, node);
    }
    return node;
  }

  applyGains(rampSec = 0.03): void {
    const ctx = audioEngine.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [ch, node] of this.channels.entries()) {
      const target = this.targetGain(ch);
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(target, now, Math.max(0.008, rampSec));
    }
  }

  duckMusic(durationMs = 650, factor = 0.35): void {
    this.duckMultiplier = Math.max(0.1, Math.min(1, factor));
    this.applyGains(0.04);
    if (this.duckTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.duckTimer);
    }
    if (typeof window !== 'undefined') {
      this.duckTimer = window.setTimeout(() => {
        this.duckMultiplier = 1;
        this.applyGains(0.18);
        this.duckTimer = null;
      }, durationMs);
    }
  }
}

export const audioMixer = new AudioMixerImpl();
