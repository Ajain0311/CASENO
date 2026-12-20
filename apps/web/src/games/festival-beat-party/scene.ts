import { FBP_COLS, FBP_H, FBP_ROWS, FBP_W, type FestivalBeatPartySim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { FestivalBeatAssets } from './assets';

export const SAMBA_CELL = 40;
export const SAMBA_BX = (FBP_W - FBP_COLS * SAMBA_CELL) / 2;
export const SAMBA_BY = 36;

const PARTY_STYLES: Record<number, { fill: string; stroke: string; label: string }> = {
  1: { fill: '#f59e0b', stroke: '#fef08a', label: '🎉' },
  2: { fill: '#10b981', stroke: '#a7f3d0', label: '🥁' },
  3: { fill: '#ec4899', stroke: '#fbcfe8', label: '🎭' },
  4: { fill: '#3b82f6', stroke: '#bfdbfe', label: '★' },
};

function secondOffset(ori: number): [number, number] {
  if (ori === 0) return [0, 1];
  if (ori === 1) return [1, 0];
  if (ori === 2) return [0, -1];
  return [-1, 0];
}

function drawPartyToken(g: CanvasRenderingContext2D, val: number, cx: number, cy: number, radius: number): void {
  const st = PARTY_STYLES[val];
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

export function drawFestivalBeatScene(
  g: CanvasRenderingContext2D,
  sim: FestivalBeatPartySim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: FestivalBeatAssets,
): void {
  drawWorldBackdrop(g, assets.world, FBP_W, FBP_H, 'rgba(157,23,77,0.46)', 'rgba(22,4,16,0.9)', 0, 0);

  drawCutoutSprite(g, assets.hero, 175, 255 + Math.sin(nowMs * 0.003) * 6, 150, 150);
  drawCutoutSprite(g, assets.prop, 785, 255 + Math.cos(nowMs * 0.003) * 6, 136, 136);
  drawOutlinedText(g, 'LINK 4+ FIESTA', 175, 365, 14, '#fde047');
  drawOutlinedText(g, 'SAMBA CASCADES!', 785, 365, 14, '#f9a8d4');

  const bw = FBP_COLS * SAMBA_CELL, bh = FBP_ROWS * SAMBA_CELL;
  g.save();
  g.fillStyle = 'rgba(18,5,14,0.86)';
  g.strokeStyle = '#fde047';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(SAMBA_BX - 6, SAMBA_BY - 6, bw + 12, bh + 12, 12); g.fill(); g.stroke();

  g.strokeStyle = 'rgba(255,255,255,0.06)';
  g.lineWidth = 1;
  for (let c = 1; c < FBP_COLS; c++) {
    g.beginPath(); g.moveTo(SAMBA_BX + c * SAMBA_CELL, SAMBA_BY); g.lineTo(SAMBA_BX + c * SAMBA_CELL, SAMBA_BY + bh); g.stroke();
  }
  for (let r = 1; r < FBP_ROWS; r++) {
    g.beginPath(); g.moveTo(SAMBA_BX, SAMBA_BY + r * SAMBA_CELL); g.lineTo(SAMBA_BX + bw, SAMBA_BY + r * SAMBA_CELL); g.stroke();
  }
  g.restore();

  for (let r = 0; r < FBP_ROWS; r++) {
    for (let c = 0; c < FBP_COLS; c++) {
      const val = sim.grid[r * FBP_COLS + c]!;
      if (val !== 0) {
        drawPartyToken(g, val, SAMBA_BX + (c + 0.5) * SAMBA_CELL, SAMBA_BY + (r + 0.5) * SAMBA_CELL, 16);
      }
    }
  }

  const [dr, dc] = secondOffset(sim.pairOrientation);
  const c1x = SAMBA_BX + (sim.pairCol + 0.5) * SAMBA_CELL;
  const c1y = SAMBA_BY + (sim.pairRow + 0.5) * SAMBA_CELL;
  const c2x = SAMBA_BX + (sim.pairCol + dc + 0.5) * SAMBA_CELL;
  const c2y = SAMBA_BY + (sim.pairRow + dr + 0.5) * SAMBA_CELL;

  g.save();
  g.strokeStyle = 'rgba(253,224,71,0.55)';
  g.lineWidth = 8;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(c1x, c1y); g.lineTo(c2x, c2y); g.stroke();
  g.restore();

  drawPartyToken(g, sim.pairA, c1x, c1y, 17);
  drawPartyToken(g, sim.pairB, c2x, c2y, 17);

  drawOutlinedText(g, 'A/D MOVE • W/UP ROTATE • SPACE/DOWN SLAM PAIR!', FBP_W / 2, FBP_H - 14, 12, '#fde047');
}
