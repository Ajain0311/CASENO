/**
 * Cosmetic effects shared by tick games: Web Audio synth presets, particles, floating text and
 * canvas drawing helpers. Purely visual/audible — nothing here feeds the simulation.
 */
import { playSound, type SoundId } from '../audio/SoundLibrary';
import type { AmbienceParams } from '../audio/AmbientManager';
import type { GameSoundOptions } from '../audio/GameSoundBank';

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

const SFX_TO_CENTRAL: Record<SfxName, SoundId> = {
  tap: 'game.tileMove',
  select: 'game.puzzleSelect',
  good: 'game.match',
  great: 'game.combo',
  bad: 'game.incorrect',
  drop: 'game.land',
  merge: 'game.match',
  pop: 'game.pickup',
  level: 'game.levelUp',
  win: 'result.victory',
  lose: 'result.unsuccessful',
  shoot: 'game.jump',
  hit: 'game.impactSoft',
  boom: 'game.impactStrong',
  bounce: 'game.bounce',
  coin: 'game.pickup',
  tick: 'game.timerWarn',
  whoosh: 'game.jump',
  engine: 'game.impactSoft',
};

export function playSfx(name: SfxName, volume: number): void {
  if (volume <= 0 || typeof window === 'undefined') return;
  playSound(SFX_TO_CENTRAL[name], volume);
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

interface Ring {
  x: number;
  y: number;
  r: number;
  maxR: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface FxApi {
  sfx: (name: SfxName) => void;
  gameSfx?: (eventId: string, opts?: GameSoundOptions) => void;
  ambient?: (params: AmbienceParams) => void;
  burst: (x: number, y: number, color: string, count?: number, speed?: number) => void;
  ring: (x: number, y: number, color: string, maxR?: number) => void;
  pop: (x: number, y: number, text: string, color?: string, size?: number) => void;
  shake: (amount: number) => void;
}

/** Client-side particle layer; uses Math.random freely because it is cosmetic only. */
export class FxLayer {
  particles: Particle[] = [];
  pops: Pop[] = [];
  rings: Ring[] = [];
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
    if (!this.reducedMotion && count >= 10) {
      this.ring(x, y, color, 26 + Math.min(24, count));
    }
  }
  ring(x: number, y: number, color: string, maxR = 36): void {
    if (this.reducedMotion || this.rings.length >= 24) return;
    this.rings.push({ x, y, r: 4, maxR, age: 0, maxAge: 0.38, color });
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
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i]!;
      r.age += dt;
      const t = Math.min(1, r.age / r.maxAge);
      r.r = 4 + (r.maxR - 4) * (1 - (1 - t) * (1 - t));
      if (r.age >= r.maxAge) this.rings.splice(i, 1);
    }
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 30);
  }
  draw(g: CanvasRenderingContext2D): void {
    for (const r of this.rings) {
      g.globalAlpha = Math.max(0, 1 - r.age / r.maxAge) * 0.65;
      g.strokeStyle = r.color;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      g.stroke();
    }
    for (const p of this.particles) {
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
      g.fill();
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

const vgradCache = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasGradient>>();

export function vgrad(g: CanvasRenderingContext2D, w: number, h: number, top: string, bottom: string): void {
  let map = vgradCache.get(g);
  if (!map) {
    map = new Map();
    vgradCache.set(g, map);
  }
  const key = `${h}:${top}:${bottom}`;
  let grd = map.get(key);
  if (!grd) {
    grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, top);
    grd.addColorStop(1, bottom);
    if (map.size > 32) map.clear();
    map.set(key, grd);
  }
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
}

/** Rounded rectangle with soft contact shadow and top specular highlight. */
export function bevelRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1,
): void {
  g.fillStyle = 'rgba(0,0,0,0.26)';
  g.beginPath();
  g.roundRect(x, y + 2, w, h, r);
  g.fill();
  rrect(g, x, y, w, h, r, fill, stroke, lineWidth);
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x + r, y + 1);
  g.lineTo(x + w - r, y + 1);
  g.stroke();
}

/** Circle with soft offset drop shadow. */
export function shadowCircle(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1,
): void {
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.beginPath();
  g.arc(x, y + Math.max(2, r * 0.14), r, 0, Math.PI * 2);
  g.fill();
  circle(g, x, y, r, fill, stroke, lineWidth);
}

/** Subtle animated diagonal light rays (underwater, space, stadium). */
export function drawLightRays(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  color = 'rgba(255,255,255,0.045)',
  count = 4,
): void {
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    const sway = Math.sin(nowMs * 0.0005 + i * 1.4) * 18;
    const x0 = ((i + 0.5) / count) * w + sway;
    const spread = w * 0.09;
    g.beginPath();
    g.moveTo(x0 - spread * 0.4, 0);
    g.lineTo(x0 + spread * 0.4, 0);
    g.lineTo(x0 + spread * 1.6, h);
    g.lineTo(x0 - spread * 0.8, h);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** Lightweight rising ambient bubbles/sparkles. */
export function drawAmbientParticles(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  count = 14,
  color = 'rgba(186,230,253,0.25)',
): void {
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    const x = ((i * 97 + 31) % w) + Math.sin(nowMs * 0.0014 + i) * 6;
    const speed = 18 + (i % 5) * 6;
    const y = h - (((nowMs * 0.001 * speed + i * 47) % (h + 20)) - 10);
    const r = 1.5 + (i % 3) * 0.9;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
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
