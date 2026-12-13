/**
 * Deterministic helpers shared by the shooting tick games (not re-exported from the package).
 * Angles are integer indices into a fixed table built from `detSin/detCos`, so every platform
 * computes bit-identical directions. Only + - * / and Math.sqrt are used at runtime.
 */
import { detCos, detSin } from '../../../det-math.js';

/** Number of discrete headings in a full turn. */
export const SHOOT_ANG_N = 256;
export const SHOOT_COS = new Float64Array(SHOOT_ANG_N);
export const SHOOT_SIN = new Float64Array(SHOOT_ANG_N);
for (let k = 0; k < SHOOT_ANG_N; k += 1) {
  // Sample the centre of detSin's 1024-entry bucket so table lookups never hit a boundary.
  const rad = ((k * (1024 / SHOOT_ANG_N) + 0.5) * 2 * Math.PI) / 1024;
  SHOOT_COS[k] = detCos(rad);
  SHOOT_SIN[k] = detSin(rad);
}

/** Wraps any integer into 0..SHOOT_ANG_N-1. */
export function shootAngWrap(k: number): number {
  const n = SHOOT_ANG_N;
  return ((Math.round(k) % n) + n) % n;
}

/** Heading index closest to the vector (dx,dy) (largest dot product). Call on input only. */
export function shootAngleIndex(dx: number, dy: number): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let k = 0; k < SHOOT_ANG_N; k += 1) {
    const d = dx * SHOOT_COS[k]! + dy * SHOOT_SIN[k]!;
    if (d > bestDot) {
      bestDot = d;
      best = k;
    }
  }
  return best;
}

export function shootDist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/** True when two circles overlap. */
export function shootHit(ax: number, ay: number, ar: number, bx: number, by: number, br: number): boolean {
  const r = ar + br;
  return shootDist2(ax, ay, bx, by) <= r * r;
}

export function shootClamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Removes items failing `keep` in place (order preserved). */
export function shootFilter<T>(arr: T[], keep: (t: T) => boolean): void {
  let j = 0;
  for (let i = 0; i < arr.length; i += 1) {
    const t = arr[i]!;
    if (keep(t)) arr[j++] = t;
  }
  arr.length = j;
}

/** Integer in [lo, hi] from a seeded rng. */
export function shootRandInt(rng: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

/** Combo multiplier: 1 + floor(combo / per), capped. */
export function shootComboMult(combo: number, per: number, cap: number): number {
  return Math.min(cap, 1 + Math.floor(combo / per));
}
