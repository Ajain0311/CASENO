/** Tiny Web Audio synth for Nova Raid (no audio assets). */
class NovaAudio {
  private ctx: AudioContext | null = null;

  private ensure(muted: boolean): AudioContext | null {
    if (muted || typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) this.ctx = new Ctor();
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  private tone(muted: boolean, vol: number, f0: number, f1: number, dur: number, type: OscillatorType, gainPeak: number): void {
    const ctx = this.ensure(muted);
    if (!ctx || vol <= 0) return;
    try {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(Math.max(0.001, gainPeak * vol), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + dur);
    } catch {
      // blocked before first gesture
    }
  }

  shoot(m: boolean, v: number): void {
    this.tone(m, v, 880, 420, 0.05, 'square', 0.025);
  }
  explode(m: boolean, v: number, big: boolean): void {
    this.tone(m, v, big ? 160 : 260, 50, big ? 0.35 : 0.14, 'sawtooth', big ? 0.09 : 0.05);
  }
  hurt(m: boolean, v: number): void {
    this.tone(m, v, 220, 70, 0.3, 'sawtooth', 0.09);
  }
  pickup(m: boolean, v: number): void {
    this.tone(m, v, 520, 1040, 0.16, 'triangle', 0.07);
  }
  bomb(m: boolean, v: number): void {
    this.tone(m, v, 120, 30, 0.6, 'sawtooth', 0.12);
  }
  alert(m: boolean, v: number): void {
    this.tone(m, v, 180, 120, 0.3, 'sawtooth', 0.06);
  }
}

export const novaAudio = new NovaAudio();
