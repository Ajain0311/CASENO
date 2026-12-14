import { audioEngine } from './AudioEngine';
import { audioMixer } from './AudioMixer';
import { resolveGameMusicProfile, resolveGameMusicSpec, type GameMusicSpec, type MusicProfileId } from './GameAudioProfiles';

class MusicManagerImpl {
  private activeKey: string | null = null;
  private activeSpec: GameMusicSpec | null = null;
  private timer: number | null = null;
  private step = 0;
  private paused = false;
  private profileGain: GainNode | null = null;

  private clearTimer(): void {
    if (this.timer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private ensureProfileGain(): GainNode | null {
    const ctx = audioEngine.ensureContext();
    const bus = audioMixer.getChannelNode('music');
    if (!ctx || !bus) return null;
    if (!this.profileGain || this.profileGain.context !== ctx) {
      this.profileGain = ctx.createGain();
      this.profileGain.gain.setValueAtTime(0, ctx.currentTime);
      this.profileGain.connect(bus);
    }
    return this.profileGain;
  }

  private tick(): void {
    if (this.paused || !this.activeSpec || audioMixer.isEffectivelyMuted('music')) return;
    const ctx = audioEngine.ensureContext();
    const out = this.ensureProfileGain();
    if (!ctx || !out || ctx.state !== 'running') return;

    const spec = this.activeSpec;
    const semitoneFactor = spec.transposeSemitones ? Math.pow(2, spec.transposeSemitones / 12) : 1;
    const chordIdx = Math.floor(this.step / 4) % spec.chords.length;
    const chord = spec.chords[chordIdx]!;
    const note = chord[this.step % chord.length]! * semitoneFactor;
    const beatDur = (spec.tempoMs / 1000) * 1.35;
    const now = ctx.currentTime;

    // Lead arpeggio voice
    if (audioEngine.canSpawnSource()) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.leadWave;
      osc.frequency.setValueAtTime(note, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.072, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + beatDur);
      osc.connect(gain);
      gain.connect(out);
      audioEngine.trackSource(osc, [gain]);
      osc.start(now);
      osc.stop(now + beatDur + 0.02);
    }

    // Bass root on downbeats (every 4 steps)
    if (this.step % 4 === 0 && audioEngine.canSpawnSource()) {
      const bassFreq = (spec.bass[chordIdx] ?? chord[0]! * 0.5) * semitoneFactor;
      const bassDur = (spec.tempoMs / 1000) * 3.6;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.bassWave;
      osc.frequency.setValueAtTime(bassFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.082, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + bassDur);
      osc.connect(gain);
      gain.connect(out);
      audioEngine.trackSource(osc, [gain]);
      osc.start(now);
      osc.stop(now + bassDur + 0.02);
    }

    this.step += 1;
  }

  start(engineKeyOrProfileId: string, fadeInMs = 350): void {
    if (typeof window === 'undefined') return;
    if (this.activeKey === engineKeyOrProfileId && this.timer !== null) {
      this.paused = false;
      return;
    }
    this.stop(0);
    const spec = resolveGameMusicSpec(engineKeyOrProfileId);
    this.activeKey = engineKeyOrProfileId;
    this.activeSpec = spec;
    this.paused = false;
    this.step = 0;

    const ctx = audioEngine.ensureContext();
    const out = this.ensureProfileGain();
    if (ctx && out) {
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(0.0001, now);
      out.gain.linearRampToValueAtTime(1, now + Math.max(0.02, fadeInMs / 1000));
    }

    this.tick();
    this.timer = window.setInterval(() => this.tick(), spec.tempoMs);
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  stop(fadeOutMs = 220): void {
    this.clearTimer();
    this.activeKey = null;
    this.activeSpec = null;
    this.paused = false;
    if (this.profileGain && fadeOutMs > 0) {
      const ctx = audioEngine.ensureContext();
      if (ctx) {
        const now = ctx.currentTime;
        this.profileGain.gain.cancelScheduledValues(now);
        this.profileGain.gain.setTargetAtTime(0, now, Math.max(0.01, fadeOutMs / 3000));
      }
    }
  }

  getActiveProfile(): MusicProfileId | null {
    return this.activeKey ? resolveGameMusicProfile(this.activeKey) : null;
  }

  getActiveKey(): string | null {
    return this.activeKey;
  }
}

export const musicManager = new MusicManagerImpl();
