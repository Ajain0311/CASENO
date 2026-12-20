import { JCG_COLS, JCG_H, JCG_ROWS, JCG_W, type JewelClusterGallerySim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { JewelGalleryAssets } from './assets';

const CELL = 40;
const GW = JCG_COLS * CELL;
const GH = JCG_ROWS * CELL;
const OX = Math.round((JCG_W - GW) / 2);
const OY = Math.round((JCG_H - GH) / 2);

const GEM_PALETTE = [
  { fill: '#1e293b', rim: '#334155', sym: '' },
  { fill: '#0284c7', rim: '#7dd3fc', sym: '♦' },
  { fill: '#e11d48', rim: '#fda4af', sym: '♥' },
  { fill: '#059669', rim: '#6ee7b7', sym: '❖' },
  { fill: '#d97706', rim: '#fde047', sym: '♛' },
];

function drawGem(g: CanvasRenderingContext2D, r: number, c: number, val: number, active = false): void {
  if (val <= 0 || r < 0 || r >= JCG_ROWS || c < 0 || c >= JCG_COLS) return;
  const pal = GEM_PALETTE[val] ?? GEM_PALETTE[1]!;
  const x = OX + c * CELL + 2;
  const y = OY + r * CELL + 2;
  const s = CELL - 4;
  g.save();
  g.fillStyle = pal.fill;
  g.strokeStyle = pal.rim;
  g.lineWidth = active ? 2.5 : 1.6;
  g.beginPath(); g.roundRect(x, y, s, s, 8); g.fill(); g.stroke();
  g.font = '800 18px system-ui, sans-serif';
  g.fillStyle = '#ffffff'; g.textAlign = 'center';
  g.fillText(pal.sym, x + s / 2, y + s * 0.68);
  g.restore();
}

export function drawJewelGalleryScene(
  g: CanvasRenderingContext2D,
  sim: JewelClusterGallerySim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: JewelGalleryAssets,
): void {
  drawWorldBackdrop(g, assets.world, JCG_W, JCG_H, 'rgba(49,46,129,0.5)', 'rgba(9,7,26,0.9)', 0, 0);

  drawCutoutSprite(g, assets.hero, 155, JCG_H * 0.56 + Math.sin(nowMs * 0.0025) * 6, 170, 170);
  drawCutoutSprite(g, assets.prop, JCG_W - 155, JCG_H * 0.45, 130, 130, Math.sin(nowMs * 0.0018) * 0.08);

  g.fillStyle = 'rgba(15, 23, 42, 0.85)';
  g.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(OX - 6, OY - 6, GW + 12, GH + 12, 12); g.fill(); g.stroke();

  g.fillStyle = 'rgba(244, 63, 94, 0.14)';
  g.fillRect(OX, OY, GW, CELL * 2);

  for (let r = 0; r < JCG_ROWS; r++) {
    for (let c = 0; c < JCG_COLS; c++) {
      g.fillStyle = 'rgba(30, 41, 59, 0.4)';
      g.beginPath(); g.roundRect(OX + c * CELL + 2, OY + r * CELL + 2, CELL - 4, CELL - 4, 6); g.fill();
      const val = sim.grid[r * JCG_COLS + c]!;
      if (val > 0) drawGem(g, r, c, val);
    }
  }

  const offsets: readonly [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const [dr, dc] = offsets[sim.pairOrientation & 3]!;
  drawGem(g, sim.pairRow, sim.pairCol, sim.pairA, true);
  drawGem(g, sim.pairRow + dr, sim.pairCol + dc, sim.pairB, true);

  drawOutlinedText(g, 'CONNECT 4+ ROYAL JEWELS', JCG_W / 2, OY - 16, 13, '#7dd3fc');
  drawOutlinedText(g, 'ROTATE: W/UP  •  SLAM: SPACE', JCG_W / 2, OY + GH + 22, 12, '#fde047');
}

export function hitJewelGalleryAction(px: number, py: number, sim: JewelClusterGallerySim): [number, number, number] {
  if (py > OY + GH - 70 || (px > JCG_W - 220 && py > JCG_H - 130)) return [3, 0, 0];
  const clickCol = Math.floor((px - OX) / CELL);
  if (px < OX || clickCol < sim.pairCol) return [0, 0, 0];
  if (px > OX + GW || clickCol > sim.pairCol) return [1, 0, 0];
  return [2, 0, 0];
}
