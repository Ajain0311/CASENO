import { MB_COLS, MB_H, MB_ROWS, MB_W, type MoonlightBingoGridSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { MoonlightAssets } from './assets';

const CELL = 40;
const GW = MB_COLS * CELL;
const GH = MB_ROWS * CELL;
const OX = Math.round((MB_W - GW) / 2);
const OY = Math.round((MB_H - GH) / 2);

const TILE_PALETTE = [
  { fill: '#1e293b', rim: '#334155', sym: '' },
  { fill: '#7c3aed', rim: '#d8b4fe', sym: '☽' },
  { fill: '#0284c7', rim: '#7dd3fc', sym: '✦' },
  { fill: '#d97706', rim: '#fde047', sym: '☀' },
  { fill: '#db2777', rim: '#f9a8d4', sym: '✿' },
];

function drawGemTile(g: CanvasRenderingContext2D, r: number, c: number, val: number, ghost = false): void {
  if (val <= 0 || r < 0 || r >= MB_ROWS || c < 0 || c >= MB_COLS) return;
  const pal = TILE_PALETTE[val] ?? TILE_PALETTE[1]!;
  const x = OX + c * CELL + 2;
  const y = OY + r * CELL + 2;
  const s = CELL - 4;
  g.save();
  g.globalAlpha = ghost ? 0.96 : 1;
  g.fillStyle = pal.fill;
  g.strokeStyle = pal.rim;
  g.lineWidth = ghost ? 2.5 : 1.6;
  g.beginPath(); g.roundRect(x, y, s, s, 8); g.fill(); g.stroke();
  g.font = '800 18px system-ui, sans-serif';
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.fillText(pal.sym, x + s / 2, y + s * 0.68);
  g.restore();
}

export function drawMoonlightScene(
  g: CanvasRenderingContext2D,
  sim: MoonlightBingoGridSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: MoonlightAssets,
): void {
  drawWorldBackdrop(g, assets.world, MB_W, MB_H, 'rgba(30,27,75,0.5)', 'rgba(6,9,24,0.9)', 0, 0);

  drawCutoutSprite(g, assets.hero, 155, MB_H * 0.56 + Math.sin(nowMs * 0.0025) * 6, 170, 170);
  drawCutoutSprite(g, assets.prop, MB_W - 155, MB_H * 0.45, 130, 130, Math.sin(nowMs * 0.0018) * 0.08);

  // Matrix well
  g.fillStyle = 'rgba(15, 23, 42, 0.85)';
  g.strokeStyle = 'rgba(192, 132, 252, 0.55)';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(OX - 6, OY - 6, GW + 12, GH + 12, 12); g.fill(); g.stroke();

  // Danger zone top rows indicator
  g.fillStyle = 'rgba(244, 63, 94, 0.14)';
  g.fillRect(OX, OY, GW, CELL * 2);

  for (let r = 0; r < MB_ROWS; r++) {
    for (let c = 0; c < MB_COLS; c++) {
      g.fillStyle = 'rgba(30, 41, 59, 0.4)';
      g.beginPath(); g.roundRect(OX + c * CELL + 2, OY + r * CELL + 2, CELL - 4, CELL - 4, 6); g.fill();
      const val = sim.grid[r * MB_COLS + c]!;
      if (val > 0) drawGemTile(g, r, c, val);
    }
  }

  // Active falling pair
  const offsets: readonly [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const [dr, dc] = offsets[sim.pairOrientation & 3]!;
  drawGemTile(g, sim.pairRow, sim.pairCol, sim.pairA, true);
  drawGemTile(g, sim.pairRow + dr, sim.pairCol + dc, sim.pairB, true);

  drawOutlinedText(g, 'CASCADE x4+ GEMS', MB_W / 2, OY - 16, 13, '#e9d5ff');
  drawOutlinedText(g, 'ROTATE: W/UP  •  SLAM: SPACE', MB_W / 2, OY + GH + 22, 12, '#fde047');
}

export function hitMoonlightAction(px: number, py: number, sim: MoonlightBingoGridSim): [number, number, number] {
  if (py > OY + GH - 70 || (px > MB_W - 220 && py > MB_H - 130)) return [3, 0, 0];
  const clickCol = Math.floor((px - OX) / CELL);
  if (px < OX || clickCol < sim.pairCol) return [0, 0, 0];
  if (px > OX + GW || clickCol > sim.pairCol) return [1, 0, 0];
  return [2, 0, 0];
}
