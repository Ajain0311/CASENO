import { F_COLS, F_ROWS, FIESTA_H, FIESTA_W, type FiestaTileParadeSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { FiestaAssets } from './assets';

export interface FiestaUiState {
  selectedIdx: number | null;
  dragIdx: number | null;
  dragX: number;
  dragY: number;
}

const CELL = 62;
const GRID_W = F_COLS * CELL;
const GRID_H = F_ROWS * CELL;
const OX = Math.round((FIESTA_W - GRID_W) / 2) - 40;
const OY = Math.round((FIESTA_H - GRID_H) / 2);

const TOKEN_COLORS = ['#f43f5e', '#facc15', '#38bdf8', '#22c55e', '#a855f7', '#fb923c'] as const;
const TOKEN_MARKS = ['★', '◆', '●', '▲', '✦', '✿'] as const;

export function hitFiestaBoard(px: number, py: number): number | null {
  const c = Math.floor((px - OX) / CELL);
  const r = Math.floor((py - OY) / CELL);
  if (c < 0 || c >= F_COLS || r < 0 || r >= F_ROWS) return null;
  return r * F_COLS + c;
}

export function drawFiestaScene(
  g: CanvasRenderingContext2D,
  sim: FiestaTileParadeSim,
  ui: FiestaUiState,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: FiestaAssets,
): void {
  drawWorldBackdrop(g, assets.world, FIESTA_W, FIESTA_H, 'rgba(136,19,55,0.48)', 'rgba(14,5,12,0.9)', 0, 0);

  // Mascot & Flower Decor
  drawCutoutSprite(g, assets.hero, 128, FIESTA_H * 0.56, 130, 140);
  drawCutoutSprite(g, assets.prop, FIESTA_W - 110, FIESTA_H * 0.25, 84, 84, nowMs * 0.0005);

  // Board Frame
  g.fillStyle = 'rgba(15, 23, 42, 0.78)';
  g.beginPath(); g.roundRect(OX - 12, OY - 12, GRID_W + 24, GRID_H + 24, 18); g.fill();
  g.strokeStyle = 'rgba(251, 113, 133, 0.55)'; g.lineWidth = 3; g.stroke();

  for (let i = 0; i < F_ROWS * F_COLS; i++) {
    const r = Math.floor(i / F_COLS), c = i % F_COLS;
    const x = OX + c * CELL, y = OY + r * CELL;
    const cell = sim.board[i]!;
    const col = TOKEN_COLORS[cell.kind] ?? '#94a3b8';

    g.fillStyle = 'rgba(30, 41, 59, 0.65)';
    g.beginPath(); g.roundRect(x + 3, y + 3, CELL - 6, CELL - 6, 10); g.fill();

    // Token Gem
    const cx = x + CELL / 2, cy = y + CELL / 2;
    g.fillStyle = col;
    g.beginPath(); g.roundRect(cx - 22, cy - 22, 44, 44, 12); g.fill();
    g.strokeStyle = cell.special !== 'none' ? '#fef08a' : 'rgba(255,255,255,0.45)';
    g.lineWidth = cell.special !== 'none' ? 3.5 : 1.5;
    g.stroke();

    const mark = cell.special === 'pinata' ? '💥' : cell.special === 'rocket' ? '🚀' : TOKEN_MARKS[cell.kind] ?? '★';
    drawOutlinedText(g, mark, cx, cy + 1, 20, '#ffffff');

    if (ui.selectedIdx === i) {
      g.strokeStyle = '#fef08a';
      g.lineWidth = 4;
      g.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
    }
  }

  // Right Parade Crowd Pressure Meter (0..100%)
  const mx = OX + GRID_W + 44, my = OY + 10, mh = GRID_H - 20;
  g.fillStyle = 'rgba(15, 23, 42, 0.85)';
  g.beginPath(); g.roundRect(mx, my, 28, mh, 14); g.fill();
  const frac = Math.max(0, Math.min(1, sim.pressure / 100));
  const fillH = Math.max(8, (mh - 8) * frac);
  g.fillStyle = frac > 0.72 ? '#ef4444' : frac > 0.45 ? '#f59e0b' : '#22c55e';
  g.beginPath(); g.roundRect(mx + 4, my + mh - 4 - fillH, 20, fillH, 10); g.fill();
  drawOutlinedText(g, `${Math.round(sim.pressure)}%`, mx + 14, my - 14, 13, frac > 0.7 ? '#fecaca' : '#fef08a');
  drawOutlinedText(g, 'PRESSURE', mx + 14, my + mh + 16, 11, '#cbd5e1');

  drawOutlinedText(g, 'DRAG / CLICK PAIR TO MATCH 3+  •  SPACE: TRIGGER SPECIAL', FIESTA_W * 0.5, FIESTA_H - 16, 12, '#fecdd3');
}
