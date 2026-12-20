import { Y_SIZE, YULE_H, YULE_W, type YuletideTileLightsSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { YuleAssets } from './assets';

const CELL = 70;
const GRID_S = Y_SIZE * CELL;
const OX = Math.round((YULE_W - GRID_S) / 2) - 20;
const OY = Math.round((YULE_H - GRID_S) / 2);

function rotateMask(mask: number, steps: number): number {
  let m = mask;
  for (let i = 0; i < (steps & 3); i++) {
    let nm = 0;
    if (m & 1) nm |= 2;
    if (m & 2) nm |= 4;
    if (m & 4) nm |= 8;
    if (m & 8) nm |= 1;
    m = nm;
  }
  return m;
}

export function hitYuleCell(px: number, py: number): number | null {
  const c = Math.floor((px - OX) / CELL);
  const r = Math.floor((py - OY) / CELL);
  if (c < 0 || c >= Y_SIZE || r < 0 || r >= Y_SIZE) return null;
  return r * Y_SIZE + c;
}

export function drawYuleScene(
  g: CanvasRenderingContext2D,
  sim: YuletideTileLightsSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: YuleAssets,
): void {
  drawWorldBackdrop(g, assets.world, YULE_W, YULE_H, 'rgba(30,58,138,0.48)', 'rgba(6,10,24,0.9)', 0, 0);

  drawCutoutSprite(g, assets.hero, 118, YULE_H * 0.56, 128, 140);
  drawCutoutSprite(g, assets.prop, YULE_W - 105, YULE_H * 0.25, 70, 90, Math.sin(nowMs * 0.002) * 0.08);

  // Left Gold Power Bus & Right Holiday Finial
  g.fillStyle = '#facc15';
  g.beginPath(); g.roundRect(OX - 26, OY + 10, 14, GRID_S - 20, 7); g.fill();
  g.fillStyle = '#38bdf8';
  g.beginPath(); g.roundRect(OX + GRID_S + 12, OY + 10, 14, GRID_S - 20, 7); g.fill();
  drawOutlinedText(g, 'IN', OX - 19, OY - 12, 12, '#fde047');
  drawOutlinedText(g, 'OUT', OX + GRID_S + 19, OY - 12, 12, '#7dd3fc');

  // Grid Frame
  g.fillStyle = 'rgba(15, 23, 42, 0.8)';
  g.beginPath(); g.roundRect(OX - 8, OY - 8, GRID_S + 16, GRID_S + 16, 16); g.fill();

  for (let i = 0; i < Y_SIZE * Y_SIZE; i++) {
    const r = Math.floor(i / Y_SIZE), c = i % Y_SIZE;
    const x = OX + c * CELL, y = OY + r * CELL;
    const cx = x + CELL / 2, cy = y + CELL / 2;
    const t = sim.tiles[i]!;
    const mask = rotateMask(t.shape, t.rot);

    g.fillStyle = t.powered ? 'rgba(250, 204, 21, 0.14)' : 'rgba(30, 41, 59, 0.72)';
    g.beginPath(); g.roundRect(x + 3, y + 3, CELL - 6, CELL - 6, 10); g.fill();

    // Copper Wire Segments (1=N, 2=E, 4=S, 8=W)
    g.strokeStyle = t.powered ? '#facc15' : '#64748b';
    g.lineWidth = t.powered ? 8 : 6;
    g.lineCap = 'round';
    g.beginPath();
    if (mask & 1) { g.moveTo(cx, cy); g.lineTo(cx, y + 4); }
    if (mask & 2) { g.moveTo(cx, cy); g.lineTo(x + CELL - 4, cy); }
    if (mask & 4) { g.moveTo(cx, cy); g.lineTo(cx, y + CELL - 4); }
    if (mask & 8) { g.moveTo(cx, cy); g.lineTo(x + 4, cy); }
    g.stroke();

    // Center Festive Light Bulb
    g.fillStyle = t.powered ? '#fef08a' : '#334155';
    g.beginPath(); g.arc(cx, cy, t.powered ? 8 : 6, 0, Math.PI * 2); g.fill();
  }

  // Right Blizzard Frost Gauge (0..100%)
  const fx = OX + GRID_S + 48, fy = OY + 10, fh = GRID_S - 20;
  g.fillStyle = 'rgba(15, 23, 42, 0.85)'; g.beginPath(); g.roundRect(fx, fy, 26, fh, 13); g.fill();
  const frac = Math.max(0, Math.min(1, sim.frost / 100));
  const fillH = Math.max(8, (fh - 8) * frac);
  g.fillStyle = frac > 0.72 ? '#ef4444' : '#38bdf8';
  g.beginPath(); g.roundRect(fx + 4, fy + fh - 4 - fillH, 18, fillH, 9); g.fill();
  drawOutlinedText(g, `${Math.round(sim.frost)}%`, fx + 13, fy - 14, 13, frac > 0.7 ? '#fecaca' : '#bae6fd');
  drawOutlinedText(g, 'FROST', fx + 13, fy + fh + 16, 11, '#cbd5e1');

  drawOutlinedText(g, 'CLICK TILE TO ROTATE 90°  •  LINK LEFT IN TO RIGHT OUT  •  SPACE: MELT SPARK', YULE_W * 0.5, YULE_H - 16, 12, '#fde68a');
}
