/**
 * Web Audio synthesizer for Ocean Hunter sound effects and ambient underwater music.
 * Zero external audio assets required; honors mute, pause, and Super Admin volume settings.
 */
class OceanAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private stepIndex = 0;

  private ensureContext(muted: boolean): AudioContext | null {
    if (muted || typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    muted: boolean,
    volume: number,
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    peakGain: number,
  ): void {
    const ctx = this.ensureContext(muted);
    if (!ctx || volume <= 0) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
      }
      const scaled = Math.max(0.001, peakGain * volume);
      gain.gain.setValueAtTime(scaled, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec);
    } catch {
      // Ignore blocked audio contexts before user gesture
    }
  }

  fireCannon(muted: boolean, volume: number, power: number): void {
    const base = 360 + power * 45;
    this.playTone(muted, volume, base, 140, 0.11, 'triangle', 0.08);
  }

  hitFish(muted: boolean, volume: number): void {
    this.playTone(muted, volume, 680, 480, 0.06, 'sine', 0.05);
  }

  captureFish(muted: boolean, volume: number, tier: 'small' | 'medium' | 'large' | 'rare'): void {
    const base = tier === 'rare' ? 660 : tier === 'large' ? 587 : tier === 'medium' ? 523 : 440;
    this.playTone(muted, volume, base, base * 1.25, 0.09, 'sine', 0.07);
    setTimeout(() => {
      this.playTone(muted, volume, base * 1.5, base * 1.75, 0.12, 'triangle', 0.06);
    }, 65);
  }

  bossAlert(muted: boolean, volume: number): void {
    this.playTone(muted, volume, 160, 110, 0.28, 'sawtooth', 0.06);
    setTimeout(() => {
      this.playTone(muted, volume, 180, 115, 0.32, 'sawtooth', 0.06);
    }, 260);
  }

  bossDefeat(muted: boolean, volume: number): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => {
        this.playTone(muted, volume, n, n * 1.03, 0.18, 'triangle', 0.08);
      }, idx * 95);
    });
  }

  inkSquirt(muted: boolean, volume: number): void {
    this.playTone(muted, volume, 220, 70, 0.22, 'sawtooth', 0.05);
  }

  zap(muted: boolean, volume: number): void {
    this.playTone(muted, volume, 900, 160, 0.2, 'square', 0.06);
  }

  levelUp(muted: boolean, volume: number): void {
    this.playTone(muted, volume, 440, 880, 0.2, 'sine', 0.06);
  }

  startAmbientMusic(muted: boolean, enabled: boolean, volume: number): void {
    this.stopAmbientMusic();
    if (muted || !enabled || volume <= 0 || typeof window === 'undefined') return;
    const scale = [220, 261.63, 293.66, 329.63, 392.0, 440];
    this.musicTimer = window.setInterval(() => {
      const freq = scale[this.stepIndex % scale.length] ?? 261.63;
      this.stepIndex += 1;
      this.playTone(false, volume * 0.45, freq, freq * 0.99, 0.55, 'sine', 0.025);
    }, 900);
  }

  stopAmbientMusic(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const oceanAudio = new OceanAudioEngine();
