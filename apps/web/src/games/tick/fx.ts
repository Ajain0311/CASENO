/**
 * Cosmetic effects shared by tick games: Web Audio synth presets, particles, floating text and
 * canvas drawing helpers. Purely visual/audible — nothing here feeds the simulation.
 */
let audioCtx: AudioContext | null = null;

export type SfxName =
  | 'tap'
  | 'select'
  | 'good'
  | 'great'
  | 'bad'
  | 'drop'
  | 'merge'
  | 'pop'
  | 'level'
  | 'win'
  | 'lose'
  | 'shoot'
  | 'hit'
  | 'boom'
  | 'bounce'
  | 'coin'
  | 'tick'
  | 'whoosh'
  | 'engine';

type Note = [f0: number, f1: number, dur: number, type: OscillatorType, delay?: number, gain?: number];
const PRESETS: Record<SfxName, Note[]> = {
  tap: [[520, 520, 0.04, 'triangle']],
  select: [[660, 760, 0.06, 'triangle']],
  good: [[620, 940, 0.09, 'sine']],
  great: [[660, 990, 0.08, 'sine'], [880, 1320, 0.12, 'sine', 0.07]],
  bad: [[240, 110, 0.22, 'sawtooth', 0, 0.8]],
  drop: [[300, 180, 0.08, 'triangle']],
  merge: [[500, 800, 0.08, 'sine'], [800, 1000, 0.06, 'triangle', 0.05]],
  pop: [[900, 1400, 0.05, 'square', 0, 0.5]],
  level: [[523, 523, 0.1, 'triangle'], [659, 659, 0.1, 'triangle', 0.09], [784, 1046, 0.18, 'triangle', 0.18]],
  win: [[523, 523, 0.12, 'triangle'], [659, 659, 0.12, 'triangle', 0.1], [784, 784, 0.12, 'triangle', 0.2], [1046, 1046, 0.3, 'triangle', 0.3]],
  lose: [[330, 300, 0.16, 'sawtooth', 0, 0.7], [220, 150, 0.3, 'sawtooth', 0.14, 0.7]],
  shoot: [[880, 220, 0.07, 'square', 0, 0.45]],
  hit: [[400, 200, 0.06, 'square', 0, 0.6]],
  boom: [[160, 40, 0.35, 'sawtooth']],
  bounce: [[330, 420, 0.05, 'square', 0, 0.5]],
  coin: [[988, 988, 0.05, 'square', 0, 0.45], [1319, 1319, 0.12, 'square', 0.05, 0.45]],
  tick: [[1200, 1200, 0.02, 'square', 0, 0.3]],
  whoosh: [[700, 200, 0.18, 'sine', 0, 0.6]],
  engine: [[90, 120, 0.12, 'sawtooth', 0, 0.35]],
};

export function playSfx(name: SfxName, volume: number): void {
  if (volume <= 0 || typeof window === 'undefined') return;
  try {
    const Ctor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx = audioCtx ?? new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
    const ctx = audioCtx;
    for (const [f0, f1, dur, type, delay = 0, gain = 1] of PRESETS[name]) {
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(0.07 * volume * gain, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  } catch {
    // audio unavailable until a user gesture
  }
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}
interface Pop {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  size: number;
}

export interface FxApi {
  sfx: (name: SfxName) => void;
  burst: (x: number, y: number, color: string, count?: number, speed?: number) => void;
  pop: (x: number, y: number, text: string, color?: string, size?: number) => void;
  shake: (amount: number) => void;
}

/** Client-side particle layer; uses Math.random freely because it is cosmetic only. */
export class FxLayer {
  particles: Particle[] = [];
  pops: Pop[] = [];
  shakeAmt = 0;
  constructor(private readonly reducedMotion: boolean) {}

  burst(x: number, y: number, color: string, count = 12, speed = 160): void {
    if (this.reducedMotion) count = Math.min(count, 4);
    for (let i = 0; i < count && this.particles.length < 400; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      const max = 0.45 + Math.random() * 0.35;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: max, max, color, size: 2 + Math.random() * 3 });
    }
  }
  pop(x: number, y: number, text: string, color = '#f8fafc', size = 18): void {
    if (this.pops.length < 40) this.pops.push({ x, y, text, color, age: 0, size });
  }
  shake(amount: number): void {
    if (!this.reducedMotion) this.shakeAmt = Math.max(this.shakeAmt, amount);
  }
  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i]!;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.vx *= 0.98;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.pops.length - 1; i >= 0; i -= 1) {
      const p = this.pops[i]!;
      p.age += dt;
      p.y -= 38 * dt;
      if (p.age >= 0.9) this.pops.splice(i, 1);
    }
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 30);
  }
  draw(g: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.color;
      g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    g.globalAlpha = 1;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const p of this.pops) {
      g.globalAlpha = Math.max(0, 1 - p.age / 0.9);
      g.font = `800 ${p.size}px system-ui, sans-serif`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,0.55)';
      g.strokeText(p.text, p.x, p.y);
      g.fillStyle = p.color;
      g.fillText(p.text, p.x, p.y);
    }
    g.globalAlpha = 1;
  }
}

// ---------- drawing helpers ----------

export function rrect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1,
): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lineWidth;
    g.stroke();
  }
}

export function label(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'center',
  weight = 700,
): void {
  g.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, x, y);
}

export function vgrad(g: CanvasRenderingContext2D, w: number, h: number, top: string, bottom: string): void {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
}

export function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill?: string | CanvasGradient, stroke?: string, lineWidth = 1): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lineWidth;
    g.stroke();
  }
}

/** Glossy radial gradient for balls, gems and tiles. */
export function gloss(g: CanvasRenderingContext2D, x: number, y: number, r: number, light: string, dark: string): CanvasGradient {
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  grd.addColorStop(0, light);
  grd.addColorStop(1, dark);
  return grd;
}
