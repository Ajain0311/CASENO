/**
 * Drawing + input helpers shared by the racing & action tick games. Cosmetic only — nothing here
 * feeds a simulation except through the integer inputs the game modules emit.
 */
import { circle, label, rrect } from '../fx';

export const RACING_CAR_COLORS: [string, string][] = [
  ['#ef4444', '#7f1d1d'],
  ['#f59e0b', '#78350f'],
  ['#a855f7', '#4c1d95'],
  ['#22c55e', '#14532d'],
  ['#e2e8f0', '#475569'],
  ['#3b82f6', '#1e3a8a'],
];

/** Top-down car centred on (x, y), nose pointing up. */
export function drawTopCar(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  body: string,
  dark: string,
  opts: { truck?: boolean; blinkL?: boolean; blinkR?: boolean; brake?: boolean; stripe?: string; alpha?: number } = {},
): void {
  const l = x - w / 2;
  const t = y - h / 2;
  g.save();
  if (opts.alpha !== undefined) g.globalAlpha = opts.alpha;
  rrect(g, l + 3, t + 5, w, h, 9, 'rgba(0,0,0,0.35)');
  // wheels
  g.fillStyle = '#0b0f17';
  const wy = opts.truck ? [t + 12, t + h - 26, t + h * 0.45] : [t + 10, t + h - 22];
  for (const yy of wy) {
    g.fillRect(l - 3, yy, 5, 13);
    g.fillRect(l + w - 2, yy, 5, 13);
  }
  if (opts.truck) {
    rrect(g, l, t, w, 30, 7, body, dark, 1.5);
    rrect(g, l + 1, t + 33, w - 2, h - 34, 4, '#e5e7eb', '#94a3b8', 1.5);
    g.fillStyle = 'rgba(15,23,42,0.18)';
    for (let i = 1; i < 4; i += 1) g.fillRect(l + 3, t + 33 + ((h - 34) * i) / 4, w - 6, 2);
    rrect(g, l + 5, t + 6, w - 10, 10, 3, '#0f172a');
  } else {
    const grd = g.createLinearGradient(l, 0, l + w, 0);
    grd.addColorStop(0, dark);
    grd.addColorStop(0.5, body);
    grd.addColorStop(1, dark);
    rrect(g, l, t, w, h, 10, grd, 'rgba(0,0,0,0.4)', 1.2);
    if (opts.stripe) {
      g.fillStyle = opts.stripe;
      g.fillRect(x - 4, t + 2, 8, h - 4);
    }
    rrect(g, l + 5, t + h * 0.2, w - 10, h * 0.2, 5, '#0f172a');
    rrect(g, l + 6, t + h * 0.42, w - 12, h * 0.26, 5, body, 'rgba(255,255,255,0.25)', 1);
    rrect(g, l + 6, t + h * 0.7, w - 12, h * 0.14, 4, '#1e293b');
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(l + 8, t + h * 0.21, 4, h * 0.16);
  }
  // lights
  g.fillStyle = '#fef9c3';
  g.fillRect(l + 4, t + 1, 7, 3);
  g.fillRect(l + w - 11, t + 1, 7, 3);
  g.fillStyle = opts.brake ? '#ff3b3b' : '#b91c1c';
  g.fillRect(l + 4, t + h - 4, 8, 3);
  g.fillRect(l + w - 12, t + h - 4, 8, 3);
  if (opts.blinkL) circle(g, l + 2, t + h - 6, 4, '#fbbf24');
  if (opts.blinkR) circle(g, l + w - 2, t + h - 6, 4, '#fbbf24');
  g.restore();
}

export function drawStar(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, rot = 0): void {
  g.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = 'rgba(120,53,15,0.8)';
  g.lineWidth = 1.5;
  g.stroke();
}

export function drawFuelCan(g: CanvasRenderingContext2D, x: number, y: number, s = 1): void {
  rrect(g, x - 11 * s, y - 13 * s, 22 * s, 26 * s, 4 * s, '#dc2626', '#7f1d1d', 2);
  rrect(g, x + 2 * s, y - 18 * s, 8 * s, 6 * s, 2, '#991b1b');
  label(g, 'F', x, y + 1, 14 * s, '#fee2e2', 'center', 900);
}

export function drawNitroBottle(g: CanvasRenderingContext2D, x: number, y: number, s = 1): void {
  rrect(g, x - 9 * s, y - 14 * s, 18 * s, 28 * s, 7 * s, '#2563eb', '#1e3a8a', 2);
  rrect(g, x - 4 * s, y - 19 * s, 8 * s, 6 * s, 2, '#94a3b8');
  label(g, 'N', x, y + 1, 13 * s, '#dbeafe', 'center', 900);
}

export interface RacingButton {
  x: number;
  y: number;
  r: number;
}

export const inButton = (b: RacingButton, px: number, py: number): boolean => {
  const dx = px - b.x;
  const dy = py - b.y;
  return dx * dx + dy * dy <= (b.r + 6) * (b.r + 6);
};

/** Round on-canvas touch button. */
export function drawButton(
  g: CanvasRenderingContext2D,
  b: RacingButton,
  text: string,
  color: string,
  active: boolean,
  enabled = true,
  sub?: string,
): void {
  g.save();
  g.globalAlpha = enabled ? 1 : 0.45;
  circle(g, b.x, b.y, b.r + 3, 'rgba(0,0,0,0.35)');
  const grd = g.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 2, b.x, b.y, b.r);
  grd.addColorStop(0, active ? '#ffffff' : color);
  grd.addColorStop(1, active ? color : 'rgba(15,23,42,0.85)');
  circle(g, b.x, b.y, b.r, grd, color, 2.5);
  label(g, text, b.x, b.y - (sub ? 5 : 0), b.r * 0.55, '#f8fafc', 'center', 900);
  if (sub) label(g, sub, b.x, b.y + b.r * 0.42, b.r * 0.32, '#e2e8f0', 'center', 800);
  g.restore();
}

/** Combine held keys and held touch buttons into a steer value -1 / 0 / 1. */
export function steerFrom(keys: ReadonlySet<string>, touchLeft: boolean, touchRight: boolean): number {
  const l = touchLeft || keys.has('ArrowLeft') || keys.has('a') || keys.has('A');
  const r = touchRight || keys.has('ArrowRight') || keys.has('d') || keys.has('D');
  return l === r ? 0 : l ? -1 : 1;
}

export function heartRow(g: CanvasRenderingContext2D, x: number, y: number, lives: number, max: number): void {
  for (let i = 0; i < max; i += 1) label(g, '♥', x + i * 18, y, 17, i < lives ? '#f43f5e' : 'rgba(148,163,184,0.35)', 'left', 900);
}

export function meter(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, frac: number, color: string, text: string): void {
  rrect(g, x, y, w, h, h / 2, 'rgba(2,6,23,0.65)', 'rgba(255,255,255,0.18)', 1);
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0) rrect(g, x + 2, y + 2, Math.max(h - 4, (w - 4) * f), h - 4, (h - 4) / 2, color);
  label(g, text, x + w / 2, y + h / 2 + 0.5, h * 0.62, '#f8fafc', 'center', 800);
}

/**
 * Client-side input rate guard: allow at most `max` emitted inputs per rolling second of sim time
 * (the server rejects more than 12). Call only when about to emit; it records the emit if allowed.
 */
export function rateOk(times: number[], simMs: number, max = 10): boolean {
  while (times.length > 0 && times[0]! <= simMs - 1000) times.shift();
  if (times.length >= max) return false;
  times.push(simMs);
  return true;
}
