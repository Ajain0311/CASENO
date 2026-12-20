import { PSM_COLS, PSM_H, PSM_ROWS, PSM_W, type PigletSavingsMatchSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { PigletSavingsAssets } from './assets';

export const VAULT_CELL = 40;
export const VAULT_BX = (PSM_W - PSM_COLS * VAULT_CELL) / 2;
export const VAULT_BY = 36;

const TOKEN_STYLES: Record<number, { fill: string; stroke: string; label: string }> = {
  1: { fill: '#f59e0b', stroke: '#fef08a', label: '🪙' },
  2: { fill: '#10b981', stroke: '#a7f3d0', label: '💵' },
  3: { fill: '#e11d48', stroke: '#fecdd3', label: '♦' },
  4: { fill: '#3b82f6', stroke: '#bfdbfe', label: '👑' },
};

function secondOffset(ori: number): [number, number] {
  if (ori === 0) return [0, 1];
  if (ori === 1) return [1, 0];
  if (ori === 2) return [0, -1];
  return [-1, 0];
}

function drawVaultToken(g: CanvasRenderingContext2D, val: number, cx: number, cy: number, radius: number, alpha = 1): void {
  const st = TOKEN_STYLES[val];
  if (!st) return;
  g.save();
  g.globalAlpha = alpha;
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

export function drawPigletSavingsScene(
  g: CanvasRenderingContext2D,
  sim: PigletSavingsMatchSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: PigletSavingsAssets,
): void {
  drawWorldBackdrop(g, assets.world, PSM_W, PSM_H, 'rgba(131,24,67,0.46)', 'rgba(18,5,14,0.9)', 0, 0);

  // Side Piggy Guardian & Jackpot Emblem
  drawCutoutSprite(g, assets.hero, 175, 255 + Math.sin(nowMs * 0.003) * 6, 150, 150);
  drawCutoutSprite(g, assets.prop, 785, 255 + Math.cos(nowMs * 0.003) * 6, 136, 136);
  drawOutlinedText(g, 'LINK 4+ IDENTICAL', 175, 365, 14, '#fde047');
  drawOutlinedText(g, 'GRAVITY CASCADES!', 785, 365, 14, '#f9a8d4');

  // Vault Matrix Frame
  const bw = PSM_COLS * VAULT_CELL, bh = PSM_ROWS * VAULT_CELL;
  g.save();
  g.fillStyle = 'rgba(15,8,20,0.86)';
  g.strokeStyle = '#facc15';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(VAULT_BX - 6, VAULT_BY - 6, bw + 12, bh + 12, 12); g.fill(); g.stroke();

  g.strokeStyle = 'rgba(255,255,255,0.06)';
  g.lineWidth = 1;
  for (let c = 1; c < PSM_COLS; c++) {
    g.beginPath(); g.moveTo(VAULT_BX + c * VAULT_CELL, VAULT_BY); g.lineTo(VAULT_BX + c * VAULT_CELL, VAULT_BY + bh); g.stroke();
  }
  for (let r = 1; r < PSM_ROWS; r++) {
    g.beginPath(); g.moveTo(VAULT_BX, VAULT_BY + r * VAULT_CELL); g.lineTo(VAULT_BX + bw, VAULT_BY + r * VAULT_CELL); g.stroke();
  }
  g.restore();

  // Locked tokens
  for (let r = 0; r < PSM_ROWS; r++) {
    for (let c = 0; c < PSM_COLS; c++) {
      const val = sim.grid[r * PSM_COLS + c]!;
      if (val !== 0) {
        drawVaultToken(g, val, VAULT_BX + (c + 0.5) * VAULT_CELL, VAULT_BY + (r + 0.5) * VAULT_CELL, 16);
      }
    }
  }

  // Active Falling Pair + Connector Bar
  const [dr, dc] = secondOffset(sim.pairOrientation);
  const c1x = VAULT_BX + (sim.pairCol + 0.5) * VAULT_CELL;
  const c1y = VAULT_BY + (sim.pairRow + 0.5) * VAULT_CELL;
  const c2x = VAULT_BX + (sim.pairCol + dc + 0.5) * VAULT_CELL;
  const c2y = VAULT_BY + (sim.pairRow + dr + 0.5) * VAULT_CELL;

  g.save();
  g.strokeStyle = 'rgba(250,204,21,0.55)';
  g.lineWidth = 8;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(c1x, c1y); g.lineTo(c2x, c2y); g.stroke();
  g.restore();

  drawVaultToken(g, sim.pairA, c1x, c1y, 17);
  drawVaultToken(g, sim.pairB, c2x, c2y, 17);

  drawOutlinedText(
    g,
    'A/D MOVE • W/UP ROTATE • SPACE/DOWN SLAM PAIR!',
    PSM_W / 2,
    PSM_H - 14,
    12,
    '#fde047',
  );
}
