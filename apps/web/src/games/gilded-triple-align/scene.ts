import { GTA_COLS, GTA_H, GTA_ROWS, GTA_W, type GildedTripleAlignSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { GildedAlignAssets } from './assets';

export const GILDED_CELL = 40;
export const GILDED_BX = (GTA_W - GTA_COLS * GILDED_CELL) / 2;
export const GILDED_BY = 36;

const BULLION_STYLES: Record<number, { fill: string; stroke: string; label: string }> = {
  1: { fill: '#f59e0b', stroke: '#fef08a', label: '7' },
  2: { fill: '#10b981', stroke: '#a7f3d0', label: '♦' },
  3: { fill: '#e11d48', stroke: '#fecdd3', label: '★' },
  4: { fill: '#6366f1', stroke: '#c7d2fe', label: '👑' },
};

function secondOffset(ori: number): [number, number] {
  if (ori === 0) return [0, 1];
  if (ori === 1) return [1, 0];
  if (ori === 2) return [0, -1];
  return [-1, 0];
}

function drawBullionToken(g: CanvasRenderingContext2D, val: number, cx: number, cy: number, radius: number): void {
  const st = BULLION_STYLES[val];
  if (!st) return;
  g.save();
  g.fillStyle = st.fill;
  g.strokeStyle = st.stroke;
  g.lineWidth = 2.6;
  g.beginPath(); g.arc(cx, cy, radius, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath(); g.arc(cx - radius * 0.25, cy - radius * 0.25, radius * 0.35, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.font = 'bold 16px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(st.label, cx, cy + 1);
  g.restore();
}

export function drawGildedAlignScene(
  g: CanvasRenderingContext2D,
  sim: GildedTripleAlignSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: GildedAlignAssets,
): void {
  drawWorldBackdrop(g, assets.world, GTA_W, GTA_H, 'rgba(120,53,15,0.46)', 'rgba(13,9,4,0.9)', 0, 0);

  drawCutoutSprite(g, assets.hero, 175, 255 + Math.sin(nowMs * 0.003) * 6, 150, 150);
  drawCutoutSprite(g, assets.prop, 785, 255 + Math.cos(nowMs * 0.003) * 6, 136, 136);
  drawOutlinedText(g, 'LINK 4+ BULLION', 175, 365, 14, '#fde047');
  drawOutlinedText(g, 'GRAVITY CASCADES!', 785, 365, 14, '#a7f3d0');

  const bw = GTA_COLS * GILDED_CELL, bh = GTA_ROWS * GILDED_CELL;
  g.save();
  g.fillStyle = 'rgba(12,9,4,0.86)';
  g.strokeStyle = '#facc15';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(GILDED_BX - 6, GILDED_BY - 6, bw + 12, bh + 12, 12); g.fill(); g.stroke();

  g.strokeStyle = 'rgba(255,255,255,0.06)';
  g.lineWidth = 1;
  for (let c = 1; c < GTA_COLS; c++) {
    g.beginPath(); g.moveTo(GILDED_BX + c * GILDED_CELL, GILDED_BY); g.lineTo(GILDED_BX + c * GILDED_CELL, GILDED_BY + bh); g.stroke();
  }
  for (let r = 1; r < GTA_ROWS; r++) {
    g.beginPath(); g.moveTo(GILDED_BX, GILDED_BY + r * GILDED_CELL); g.lineTo(GILDED_BX + bw, GILDED_BY + r * GILDED_CELL); g.stroke();
  }
  g.restore();

  for (let r = 0; r < GTA_ROWS; r++) {
    for (let c = 0; c < GTA_COLS; c++) {
      const val = sim.grid[r * GTA_COLS + c]!;
      if (val !== 0) {
        drawBullionToken(g, val, GILDED_BX + (c + 0.5) * GILDED_CELL, GILDED_BY + (r + 0.5) * GILDED_CELL, 16);
      }
    }
  }

  const [dr, dc] = secondOffset(sim.pairOrientation);
  const c1x = GILDED_BX + (sim.pairCol + 0.5) * GILDED_CELL;
  const c1y = GILDED_BY + (sim.pairRow + 0.5) * GILDED_CELL;
  const c2x = GILDED_BX + (sim.pairCol + dc + 0.5) * GILDED_CELL;
  const c2y = GILDED_BY + (sim.pairRow + dr + 0.5) * GILDED_CELL;

  g.save();
  g.strokeStyle = 'rgba(250,204,21,0.55)';
  g.lineWidth = 8;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(c1x, c1y); g.lineTo(c2x, c2y); g.stroke();
  g.restore();

  drawBullionToken(g, sim.pairA, c1x, c1y, 17);
  drawBullionToken(g, sim.pairB, c2x, c2y, 17);

  drawOutlinedText(g, 'A/D MOVE • W/UP ROTATE • SPACE/DOWN SLAM PAIR!', GTA_W / 2, GTA_H - 14, 12, '#fde047');
}
