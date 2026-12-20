import {
  GRID_COLS,
  GRID_ROWS,
  LEOPARD_H,
  LEOPARD_W,
  type LeopardRelicHuntSim,
} from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawLightShafts,
  drawOutlinedText,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { LeopardAssets } from './assets';

export const CELL_SIZE = 66;
export const CELL_GAP = 6;
export const GRID_PX = GRID_COLS * CELL_SIZE + (GRID_COLS - 1) * CELL_GAP;
export const BOARD_X = Math.round((LEOPARD_W - GRID_PX) / 2) + 46;
export const BOARD_Y = Math.round((LEOPARD_H - GRID_PX) / 2);

const GEM_PALETTE = [
  { fill: '#f59e0b', rim: '#fef08a', icon: 'claw' },
  { fill: '#ef4444', rim: '#fecaca', icon: 'sun' },
  { fill: '#10b981', rim: '#a7f3d0', icon: 'leaf' },
  { fill: '#3b82f6', rim: '#bfdbfe', icon: 'eye' },
  { fill: '#a855f7', rim: '#e9d5ff', icon: 'moon' },
  { fill: '#eab308', rim: '#fef9c3', icon: 'fang' },
] as const;

export interface LeopardUiState {
  selectedIdx: number | null;
  dragStartIdx: number | null;
  dragStartX: number;
  dragStartY: number;
}

export function cellCenter(idx: number): { x: number; y: number } {
  const r = Math.floor(idx / GRID_COLS);
  const c = idx % GRID_COLS;
  const pitch = CELL_SIZE + CELL_GAP;
  return {
    x: BOARD_X + c * pitch + CELL_SIZE / 2,
    y: BOARD_Y + r * pitch + CELL_SIZE / 2,
  };
}

export function hitTestBoard(x: number, y: number): number | null {
  const dx = x - BOARD_X;
  const dy = y - BOARD_Y;
  if (dx < 0 || dy < 0) return null;
  const pitch = CELL_SIZE + CELL_GAP;
  const c = Math.floor(dx / pitch);
  const r = Math.floor(dy / pitch);
  if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return null;
  if (dx % pitch > CELL_SIZE || dy % pitch > CELL_SIZE) return null;
  return r * GRID_COLS + c;
}

function drawRelicShape(g: CanvasRenderingContext2D, kind: number, x: number, y: number, r: number): void {
  const pal = GEM_PALETTE[kind % GEM_PALETTE.length]!;
  g.save();
  g.translate(x, y);

  // Bevelled jewel housing
  const grad = g.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r * 1.1);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, pal.rim);
  grad.addColorStop(0.75, pal.fill);
  grad.addColorStop(1, '#090d16');

  g.fillStyle = grad;
  g.strokeStyle = pal.rim;
  g.lineWidth = 2;

  switch (kind % 6) {
    case 0: // Diamond Claw
      g.beginPath();
      g.moveTo(0, -r);
      g.lineTo(r * 0.9, 0);
      g.lineTo(0, r);
      g.lineTo(-r * 0.9, 0);
      g.closePath();
      g.fill();
      g.stroke();
      break;
    case 1: // Radiant Sun Hexagon
      g.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.stroke();
      break;
    case 2: // Emerald Leaf Drop
      g.beginPath();
      g.moveTo(0, -r);
      g.quadraticCurveTo(r * 1.15, 0, 0, r);
      g.quadraticCurveTo(-r * 1.15, 0, 0, -r);
      g.fill();
      g.stroke();
      break;
    case 3: // Sapphire Eye Orb
      g.beginPath();
      g.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#090d16';
      g.beginPath();
      g.ellipse(0, 0, r * 0.22, r * 0.5, 0, 0, Math.PI * 2);
      g.fill();
      break;
    case 4: // Amethyst Crescent
      g.beginPath();
      g.moveTo(-r * 0.8, -r * 0.6);
      g.lineTo(r * 0.8, -r * 0.6);
      g.lineTo(r * 0.55, r * 0.8);
      g.lineTo(-r * 0.55, r * 0.8);
      g.closePath();
      g.fill();
      g.stroke();
      break;
    default: // Triangle Gold Fang
      g.beginPath();
      g.moveTo(0, -r * 0.95);
      g.lineTo(r * 0.92, r * 0.78);
      g.lineTo(-r * 0.92, r * 0.78);
      g.closePath();
      g.fill();
      g.stroke();
      break;
  }
  g.restore();
}

export function drawLeopardScene(
  g: CanvasRenderingContext2D,
  sim: LeopardRelicHuntSim,
  ui: LeopardUiState,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: LeopardAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    LEOPARD_W,
    LEOPARD_H,
    'rgba(18, 28, 18, 0.58)',
    'rgba(6, 14, 10, 0.90)',
    Math.sin(t * 0.3) * 14,
    0,
  );
  if (!low) drawLightShafts(g, LEOPARD_W, LEOPARD_H, t, 'rgba(251, 191, 36, 0.08)', 3);

  // Left temple guardian pedestal + Flood Basin Gauge
  g.save();
  g.fillStyle = 'rgba(10, 18, 14, 0.82)';
  g.strokeStyle = 'rgba(251, 191, 36, 0.32)';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(24, 34, 210, LEOPARD_H - 68, 22);
  g.fill();
  g.stroke();

  drawCutoutSprite(g, assets.hero, 129, 156 + Math.sin(t * 2.2) * 5, 165, 165, 0);

  // Rising Flood Basin column!
  const meterX = 56;
  const meterY = 278;
  const meterW = 146;
  const meterH = 210;
  g.fillStyle = '#090d16';
  g.beginPath();
  g.roundRect(meterX, meterY, meterW, meterH, 14);
  g.fill();
  const fillH = Math.max(0, Math.min(meterH - 8, ((sim.floodLevel / 100) * (meterH - 8))));
  const waterGrad = g.createLinearGradient(0, meterY + meterH - fillH, 0, meterY + meterH);
  waterGrad.addColorStop(0, sim.floodLevel > 75 ? '#fb7185' : '#2dd4bf');
  waterGrad.addColorStop(1, sim.floodLevel > 75 ? '#9f1239' : '#0f766e');
  g.fillStyle = waterGrad;
  g.beginPath();
  g.roundRect(meterX + 4, meterY + meterH - 4 - fillH, meterW - 8, fillH, 10);
  g.fill();
  g.strokeStyle = sim.floodLevel > 75 ? '#fb7185' : '#34d399';
  g.strokeRect(meterX, meterY, meterW, meterH);
  drawOutlinedText(g, `FLOOD ${Math.round(sim.floodLevel)}%`, 129, meterY - 14, 13, sim.floodLevel > 75 ? '#fecdd3' : '#a7f3d0');
  drawOutlinedText(g, sim.feverMs > 0 ? 'JUNGLE FEVER x1.5!' : `CASCADES: ${sim.cascades}`, 129, meterY + meterH + 18, 12, sim.feverMs > 0 ? '#fde047' : '#fcd34d');
  g.restore();

  // 7x7 Temple Slate Frame
  g.save();
  g.fillStyle = 'rgba(12, 16, 26, 0.88)';
  g.strokeStyle = sim.feverMs > 0 ? '#fde047' : 'rgba(251, 191, 36, 0.45)';
  g.lineWidth = sim.feverMs > 0 ? 4 : 2.5;
  g.beginPath();
  g.roundRect(BOARD_X - 16, BOARD_Y - 16, GRID_PX + 32, GRID_PX + 32, 20);
  g.fill();
  g.stroke();
  g.restore();

  // Draw all 49 Gem Cells
  for (let i = 0; i < sim.board.length; i += 1) {
    const cell = sim.board[i]!;
    const { x, y } = cellCenter(i);
    const selected = ui.selectedIdx === i;

    g.save();
    g.fillStyle = selected ? 'rgba(251, 191, 36, 0.28)' : 'rgba(30, 41, 59, 0.68)';
    g.strokeStyle = selected ? '#fde047' : 'rgba(148, 163, 184, 0.16)';
    g.lineWidth = selected ? 3 : 1;
    g.beginPath();
    g.roundRect(x - CELL_SIZE / 2, y - CELL_SIZE / 2, CELL_SIZE, CELL_SIZE, 12);
    g.fill();
    g.stroke();
    g.restore();

    if (cell.special === 'bomb') {
      g.save();
      g.strokeStyle = '#fde047';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, CELL_SIZE * 0.41, t * 2, t * 2 + Math.PI * 1.6);
      g.stroke();
      g.restore();
    } else if (cell.special === 'idol') {
      g.save();
      const pulse = 1 + Math.sin(t * 7) * 0.12;
      g.fillStyle = 'rgba(253, 224, 71, 0.35)';
      g.beginPath();
      g.arc(x, y, CELL_SIZE * 0.44 * pulse, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    drawRelicShape(g, cell.kind, x, y, selected ? 23 : 20);
    if (cell.special === 'idol') {
      drawOutlinedText(g, 'IDOL', x, y, 10, '#ffffff');
    } else if (cell.special === 'bomb') {
      drawOutlinedText(g, '+', x, y, 18, '#ffffff');
    }
  }
}
