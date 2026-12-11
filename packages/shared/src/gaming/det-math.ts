// Cross-engine deterministic math helpers (integer-scaled trig table, IEEE-exact sqrt only).
const TRIG_TABLE_SIZE = 1024;
const TRIG_SCALE = 10000;
const SIN_TABLE = new Int32Array(TRIG_TABLE_SIZE);
for (let i = 0; i < TRIG_TABLE_SIZE; i += 1) {
  SIN_TABLE[i] = Math.round(Math.sin((i * 2 * Math.PI) / TRIG_TABLE_SIZE) * TRIG_SCALE);
}

export function detSin(rad: number): number {
  const norm = ((rad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const idx = Math.floor((norm / (2 * Math.PI)) * TRIG_TABLE_SIZE) % TRIG_TABLE_SIZE;
  return (SIN_TABLE[idx] ?? 0) / TRIG_SCALE;
}

export function detCos(rad: number): number {
  return detSin(rad + Math.PI / 2);
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function clampNum(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** Unit vector from (0,0) toward (dx,dy); falls back to (-1,0). Uses only sqrt (IEEE-exact). */
export function unitVector(dx: number, dy: number): { x: number; y: number } {
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1e-6) return { x: -1, y: 0 };
  return { x: dx / len, y: dy / len };
}
