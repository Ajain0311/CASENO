import { PIGGY_H, PIGGY_W, type PiggyVaultPuzzleSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { PiggyAssets } from './assets';

const GRID_X = 24;
const GRID_Y = 148;
const CELL = 96;
const GAP = 12;

export function piggySlotCenter(index: number): { x: number; y: number } {
  const col = index % 3;
  const row = Math.floor(index / 3);
  const pitch = CELL + GAP;
  return {
    x: GRID_X + col * pitch + CELL / 2,
    y: GRID_Y + row * pitch + CELL / 2,
  };
}

export function hitTestPiggy(x: number, y: number): number | null {
  if (x >= 286 && x <= 346 && y >= 22 && y <= 84) {
    return 9; // Master Key Gear button
  }
  const dx = x - GRID_X;
  const dy = y - GRID_Y;
  if (dx < 0 || dy < 0) return null;
  const pitch = CELL + GAP;
  const col = Math.floor(dx / pitch);
  const row = Math.floor(dy / pitch);
  if (col >= 3 || row >= 3) return null;
  if (dx % pitch >= CELL || dy % pitch >= CELL) return null;
  return row * 3 + col;
}

export function drawPiggyScene(
  g: CanvasRenderingContext2D,
  sim: PiggyVaultPuzzleSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: PiggyAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    PIGGY_W,
    PIGGY_H,
    'rgba(48, 19, 10, 0.56)',
    'rgba(16, 10, 8, 0.92)',
    Math.sin(t * 0.25) * 10,
    0,
  );

  // Top Brass Scale Gauge Panel
  const rush = sim.bullionRushMs > 0;
  g.save();
  g.fillStyle = rush ? 'rgba(69, 39, 6, 0.88)' : 'rgba(22, 13, 10, 0.84)';
  g.strokeStyle = rush ? '#fde047' : 'rgba(245, 158, 11, 0.45)';
  g.lineWidth = rush ? 2.2 : 1.5;
  g.beginPath();
  g.roundRect(14, 12, PIGGY_W - 28, 122, 18);
  g.fill();
  g.stroke();
  g.restore();

  drawShadowEllipse(g, 74, 118, 46, 11, 0.5);
  drawCutoutSprite(
    g,
    assets.hero,
    74,
    78 + (reducedMotion ? 0 : Math.sin(t * 3.1) * 2.5),
    114,
    102,
    0,
    1,
    rush ? '#fde047' : '#f59e0b',
    rush ? 18 : 8,
  );

  if (rush) {
    drawOutlinedText(g, 'INNER SAFE RUSH!', 230, 44, 17, '#fde047');
    drawOutlinedText(g, 'TAP GOLD BULLION FAST!', 230, 74, 13, '#fef3c7');
    drawOutlinedText(g, `${(sim.bullionRushMs / 1000).toFixed(1)}s`, 230, 104, 20, '#fde047');
  } else {
    // Brass Dial Gauge showing currentWeight / targetWeight
    const ratio = Math.min(1.15, sim.currentWeight / Math.max(1, sim.targetWeight));
    const cx = 212;
    const cy = 94;
    const r = 46;

    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, r, Math.PI, Math.PI * 2);
    g.stroke();

    // Target notch at end of arc
    g.strokeStyle = sim.currentWeight === sim.targetWeight ? '#34d399' : '#fbbf24';
    g.beginPath();
    g.arc(cx, cy, r, Math.PI, Math.PI + Math.PI * Math.min(1, ratio));
    g.stroke();

    // Rotating needle
    const needleA = Math.PI + Math.PI * Math.min(1.06, ratio);
    g.strokeStyle = '#fef08a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(needleA) * (r - 6), cy + Math.sin(needleA) * (r - 6));
    g.stroke();
    g.restore();

    drawOutlinedText(g, 'TARGET WEIGHT', 212, 26, 11, '#fcd34d');
    drawOutlinedText(g, `${sim.currentWeight} / ${sim.targetWeight}`, 212, 112, 20, '#fff7db');

    // Master Key Gear button
    g.save();
    g.fillStyle = sim.keyReady ? 'rgba(250, 204, 21, 0.28)' : 'rgba(255, 255, 255, 0.05)';
    g.strokeStyle = sim.keyReady ? '#fde047' : 'rgba(255,255,255,0.16)';
    g.lineWidth = sim.keyReady ? 2 : 1;
    g.beginPath();
    g.roundRect(286, 22, 60, 62, 12);
    g.fill();
    g.stroke();
    g.restore();
    drawOutlinedText(g, 'KEY', 316, 42, 12, sim.keyReady ? '#fde047' : '#94a3b8');
    drawOutlinedText(g, sim.keyReady ? 'USE!' : `${Math.min(3, sim.streak)}/3`, 316, 64, 12, sim.keyReady ? '#fef9c3' : '#64748b');
  }

  // 3x3 Brass Workbench Slots
  for (let i = 0; i < 9; i += 1) {
    const slot = sim.slots[i];
    if (!slot) continue;
    const { x, y } = piggySlotCenter(i);
    const used = slot.used;

    g.save();
    g.fillStyle = used ? 'rgba(15, 10, 8, 0.45)' : 'rgba(38, 22, 14, 0.72)';
    g.strokeStyle = used
      ? 'rgba(255,255,255,0.08)'
      : slot.kind === 'double'
        ? '#38bdf8'
        : slot.kind === 'lead'
          ? '#fb7185'
          : '#f59e0b';
    g.lineWidth = used ? 1 : 1.8;
    g.beginPath();
    g.roundRect(x - CELL / 2, y - CELL / 2, CELL, CELL, 14);
    g.fill();
    g.stroke();
    g.restore();

    if (used) {
      drawOutlinedText(g, 'USED', x, y, 11, 'rgba(255,255,255,0.28)');
      continue;
    }

    if (slot.kind === 'coin' || slot.kind === 'bullion') {
      drawCutoutSprite(
        g,
        assets.prop,
        x,
        y,
        82,
        82,
        reducedMotion ? 0 : t * 0.15 + i * 0.3,
        1,
        slot.kind === 'bullion' && !low ? '#fde047' : undefined,
        10,
      );
      drawOutlinedText(
        g,
        slot.kind === 'bullion' ? `+${slot.value}` : String(slot.value),
        x,
        y,
        slot.kind === 'bullion' ? 24 : 30,
        '#fff7d6',
        '#451a03',
        'center',
        'Georgia, serif',
      );
    } else if (slot.kind === 'double') {
      g.save();
      g.fillStyle = 'rgba(14, 116, 144, 0.35)';
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(x, y, 32, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
      drawOutlinedText(g, 'x2', x, y - 4, 28, '#7dd3fc');
      drawOutlinedText(g, 'GEAR', x, y + 20, 9, '#bae6fd');
    } else {
      g.save();
      g.fillStyle = 'rgba(136, 19, 55, 0.35)';
      g.strokeStyle = '#fb7185';
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect(x - 28, y - 24, 56, 48, 10);
      g.fill();
      g.stroke();
      g.restore();
      drawOutlinedText(g, '-2', x, y - 4, 26, '#fda4af');
      drawOutlinedText(g, 'LEAD', x, y + 19, 9, '#fecdd3');
    }

    drawOutlinedText(g, String(i + 1), x + 32, y + 34, 10, 'rgba(255,255,255,0.65)');
  }
}

export function drawPiggyHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: PiggyAssets,
): void {
  g.fillStyle = '#180d09';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    drawCutoutSprite(g, assets.prop, 74, h / 2 - 4, 48, 48);
    drawOutlinedText(g, '6', 74, h / 2 - 4, 18, '#fff7d6');
    drawOutlinedText(g, '+', 112, h / 2 - 4, 18, '#fcd34d');
    drawCutoutSprite(g, assets.prop, 150, h / 2 - 4, 48, 48);
    drawOutlinedText(g, '8', 150, h / 2 - 4, 18, '#fff7d6');
    drawOutlinedText(g, '= 14', 198, h / 2 - 4, 16, '#34d399');
    drawOutlinedText(g, 'MATCH EXACT VAULT WEIGHT', w / 2, h - 14, 10, '#fde68a');
  } else if (stepIndex === 1) {
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(84, h / 2 - 6, 22, 0, Math.PI * 2);
    g.stroke();
    drawOutlinedText(g, 'x2', 84, h / 2 - 6, 18, '#7dd3fc');
    g.strokeStyle = '#fb7185';
    g.strokeRect(136, h / 2 - 24, 44, 36);
    drawOutlinedText(g, '-2', 158, h / 2 - 6, 18, '#fda4af');
    drawOutlinedText(g, 'USE GEARS & SLUGS TO COMBO', w / 2, h - 14, 10, '#bae6fd');
  } else {
    drawCutoutSprite(g, assets.hero, 74, h / 2 - 6, 68, 60, Math.sin(tSec * 4) * 0.04, 1, '#fde047', 12);
    drawOutlinedText(g, '4 CRACKS = BULLION RUSH!', 166, h / 2 - 6, 11, '#fde047');
    drawOutlinedText(g, '3+ SLOTS = MASTER BONUS', w / 2, h - 14, 10, '#fef3c7');
  }
}
