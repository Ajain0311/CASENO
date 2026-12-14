/**
 * Small deterministic 2D physics helpers shared by the sports tick games.
 * Only + - * / and Math.sqrt are used so every JS engine replays bit-for-bit.
 */
export interface SportsBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

/**
 * Pushes a moving circle out of a static circle (centre px,py radius pr) and reflects its
 * velocity with restitution `e`, keeping `friction` of the tangential speed. Returns the
 * impact speed along the normal (0 when there was no contact).
 */
export function sportsBounceOffPoint(b: SportsBody, px: number, py: number, pr: number, e: number, friction = 1): number {
  const dx = b.x - px;
  const dy = b.y - py;
  const min = b.r + pr;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return 0;
  const d = Math.sqrt(d2);
  const nx = d > 1e-6 ? dx / d : 0;
  const ny = d > 1e-6 ? dy / d : -1;
  b.x = px + nx * min;
  b.y = py + ny * min;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  const tx = b.vx - vn * nx;
  const ty = b.vy - vn * ny;
  b.vx = tx * friction - e * vn * nx;
  b.vy = ty * friction - e * vn * ny;
  return -vn;
}

/** Circle vs a static segment (a capsule of radius `sr`). Returns impact speed or 0. */
export function sportsBounceOffSegment(
  b: SportsBody,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  sr: number,
  e: number,
  friction = 1,
): number {
  const sx = bx - ax;
  const sy = by - ay;
  const len2 = sx * sx + sy * sy;
  let t = len2 > 0 ? ((b.x - ax) * sx + (b.y - ay) * sy) / len2 : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return sportsBounceOffPoint(b, ax + sx * t, ay + sy * t, sr, e, friction);
}

/**
 * Collision between two moving circles with masses. Separates them along the centre line
 * and exchanges the normal impulse. Returns the closing speed (0 if no contact).
 */
export function sportsCollideCircles(a: SportsBody, b: SportsBody, ma: number, mb: number, e: number): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const min = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return 0;
  const d = Math.sqrt(d2);
  const nx = d > 1e-6 ? dx / d : 1;
  const ny = d > 1e-6 ? dy / d : 0;
  const overlap = min - d;
  const inv = 1 / (ma + mb);
  a.x -= nx * overlap * mb * inv;
  a.y -= ny * overlap * mb * inv;
  b.x += nx * overlap * ma * inv;
  b.y += ny * overlap * ma * inv;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel >= 0) return 0;
  const j = (-(1 + e) * rel) / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx;
  a.vy -= (j / ma) * ny;
  b.vx += (j / mb) * nx;
  b.vy += (j / mb) * ny;
  return -rel;
}

export function sportsClamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Roughly bell-shaped deviate from a uniform rng (sum of three uniforms): mean 0, range ±1.5. */
export function sportsNoise(rng: () => number): number {
  return rng() + rng() + rng() - 1.5;
}
