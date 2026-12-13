/**
 * Client-only drawing helpers shared by the strategy tick games (boards, banners, buttons,
 * easing). Purely cosmetic: nothing here feeds the simulation.
 */
import { label, rrect } from '../fx';

export const easeOutCubic = (t: number): number => 1 - (1 - t) * (1 - t) * (1 - t);
export const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) * (-2 * t + 2)) / 2);
export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Bounce easing for dropped pieces. */
export function easeOutBounce(t: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
  if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
  return n1 * (t -= 2.625 / d1) * t + 0.984375;
}

/** Full-canvas backdrop: vertical gradient plus a soft radial glow. */
export function backdrop(g: CanvasRenderingContext2D, w: number, h: number, top: string, bottom: string, glow: string): void {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  const rg = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, Math.max(w, h) * 0.7);
  rg.addColorStop(0, glow);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, w, h);
}

/** Warm wood panel with subtle grain lines (deterministic, no randomness). */
export function woodPanel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, light = '#b77a45', dark = '#6b3f1f'): void {
  const grd = g.createLinearGradient(x, y, x + w, y + h);
  grd.addColorStop(0, light);
  grd.addColorStop(1, dark);
  rrect(g, x, y, w, h, r, grd, 'rgba(0,0,0,0.45)', 2);
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.clip();
  g.strokeStyle = 'rgba(60,30,10,0.18)';
  g.lineWidth = 1.2;
  for (let i = 0; i < 14; i += 1) {
    const yy = y + ((i + 0.5) * h) / 14;
    g.beginPath();
    g.moveTo(x, yy);
    for (let k = 0; k <= 8; k += 1) {
      const xx = x + (k * w) / 8;
      g.lineTo(xx, yy + Math.sin(i * 1.7 + k * 0.9) * 3);
    }
    g.stroke();
  }
  g.restore();
}

/** Green baize / felt panel. */
export function feltPanel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, light = '#1f7a4d', dark = '#0b3d27'): void {
  const grd = g.createRadialGradient(x + w / 2, y + h * 0.4, 20, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
  grd.addColorStop(0, light);
  grd.addColorStop(1, dark);
  rrect(g, x, y, w, h, r, grd);
}

/** Pill-shaped status banner with glow. */
export function banner(g: CanvasRenderingContext2D, cx: number, cy: number, text: string, sub: string | null, color: string, alpha = 1, w = 300): void {
  g.save();
  g.globalAlpha = alpha;
  g.shadowColor = color;
  g.shadowBlur = 24;
  const h = sub ? 78 : 56;
  rrect(g, cx - w / 2, cy - h / 2, w, h, 18, 'rgba(8,10,24,0.92)', color, 2.5);
  g.shadowBlur = 0;
  label(g, text, cx, sub ? cy - 13 : cy, 26, color, 'center', 900);
  if (sub) label(g, sub, cx, cy + 20, 16, '#e2e8f0', 'center', 700);
  g.restore();
}

export interface Btn {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const hit = (b: Btn, px: number, py: number): boolean => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;

/** Rounded button with gradient fill; `active` lights it up, `disabled` greys it out. */
export function button(g: CanvasRenderingContext2D, b: Btn, text: string, color: string, opts: { active?: boolean; disabled?: boolean; size?: number } = {}): void {
  const { active = false, disabled = false, size = 15 } = opts;
  const grd = g.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  if (disabled) {
    grd.addColorStop(0, '#334155');
    grd.addColorStop(1, '#1e293b');
  } else {
    grd.addColorStop(0, active ? color : 'rgba(30,41,59,0.95)');
    grd.addColorStop(1, active ? 'rgba(15,23,42,0.9)' : 'rgba(15,23,42,0.95)');
  }
  g.save();
  if (active && !disabled) {
    g.shadowColor = color;
    g.shadowBlur = 14;
  }
  rrect(g, b.x, b.y, b.w, b.h, Math.min(14, b.h / 2), grd, disabled ? '#475569' : color, 2);
  g.restore();
  label(g, text, b.x + b.w / 2, b.y + b.h / 2 + 1, size, disabled ? '#64748b' : active ? '#ffffff' : color, 'center', 800);
}

/** Small "W-D-L" style stat chip drawn on canvas. */
export function statChip(g: CanvasRenderingContext2D, x: number, y: number, title: string, value: string, color: string): void {
  rrect(g, x, y, 92, 40, 10, 'rgba(15,23,42,0.75)', 'rgba(148,163,184,0.25)', 1);
  label(g, title, x + 46, y + 12, 10, '#94a3b8', 'center', 700);
  label(g, value, x + 46, y + 28, 16, color, 'center', 900);
}

/** Animated "thinking" dots. */
export function thinkingDots(g: CanvasRenderingContext2D, cx: number, cy: number, now: number, color: string): void {
  for (let i = 0; i < 3; i += 1) {
    const a = 0.3 + 0.7 * Math.max(0, Math.sin(now / 180 - i * 0.9));
    g.globalAlpha = a;
    g.fillStyle = color;
    g.beginPath();
    g.arc(cx + (i - 1) * 12, cy, 4, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}
