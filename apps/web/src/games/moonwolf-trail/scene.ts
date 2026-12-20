import { WOLF_H, WOLF_W, type MoonwolfTrailSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { MoonwolfAssets } from './assets';

const GRID_X = 24;
const GRID_Y = 148;
const CELL = 72;
const GAP = 8;

export function wolfTileCenter(index: number): { x: number; y: number } {
  const col = index % 4;
  const row = Math.floor(index / 4);
  const pitch = CELL + GAP;
  return {
    x: GRID_X + col * pitch + CELL / 2,
    y: GRID_Y + row * pitch + CELL / 2,
  };
}

export function hitTestMoonwolf(x: number, y: number): number | null {
  const dx = x - GRID_X;
  const dy = y - GRID_Y;
  if (dx < 0 || dy < 0) return null;
  const pitch = CELL + GAP;
  const col = Math.floor(dx / pitch);
  const row = Math.floor(dy / pitch);
  if (col >= 4 || row >= 4) return null;
  if (dx % pitch >= CELL || dy % pitch >= CELL) return null;
  return row * 4 + col;
}

function drawMoonPhase(g: CanvasRenderingContext2D, phase: number, x: number, y: number, r: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = color;
  g.strokeStyle = '#071426';
  g.lineWidth = 2;
  if (phase === 1) {
    // Thin crescent
    g.beginPath();
    g.arc(0, 0, r, Math.PI * 0.3, Math.PI * 1.7);
    g.quadraticCurveTo(-r * 0.15, 0, Math.cos(Math.PI * 0.3) * r, Math.sin(Math.PI * 0.3) * r);
    g.fill();
    g.stroke();
  } else if (phase === 2) {
    // Half moon
    g.beginPath();
    g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (phase === 3) {
    // Gibbous
    g.beginPath();
    g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(-r * 0.6, 0, 0, -r);
    g.fill();
    g.stroke();
  } else {
    // Full Alpha Moon + star gleam
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  g.restore();
}

export function drawMoonwolfScene(
  g: CanvasRenderingContext2D,
  sim: MoonwolfTrailSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: MoonwolfAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    WOLF_W,
    WOLF_H,
    'rgba(8, 28, 58, 0.56)',
    'rgba(4, 13, 28, 0.90)',
    Math.sin(t * 0.25) * 14,
    0,
  );

  // Aurora Borealis Ribbon
  if (!low) {
    g.save();
    const aurGrad = g.createLinearGradient(0, 0, WOLF_W, 130);
    aurGrad.addColorStop(0, 'rgba(45, 212, 191, 0.14)');
    aurGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
    aurGrad.addColorStop(1, 'rgba(129, 140, 248, 0.12)');
    g.fillStyle = aurGrad;
    g.beginPath();
    g.moveTo(0, 70 + Math.sin(t) * 10);
    g.bezierCurveTo(120, 20 + Math.cos(t * 0.8) * 16, 240, 95 + Math.sin(t * 0.9) * 14, WOLF_W, 42);
    g.lineTo(WOLF_W, 0);
    g.lineTo(0, 0);
    g.closePath();
    g.fill();
    g.restore();
  }

  // Top Header Panel
  g.save();
  g.fillStyle = 'rgba(6, 17, 36, 0.78)';
  g.strokeStyle = sim.beaconActiveMs > 0 ? 'rgba(94, 234, 212, 0.6)' : 'rgba(125, 211, 252, 0.35)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(14, 12, WOLF_W - 28, 122, 18);
  g.fill();
  g.stroke();
  g.restore();

  drawCutoutSprite(
    g,
    assets.hero,
    292,
    76 + (reducedMotion ? 0 : Math.sin(t * 2.1) * 2),
    108,
    108,
    0,
    1,
    sim.beaconActiveMs > 0 ? '#5eead4' : '#38bdf8',
    12,
  );

  drawOutlinedText(
    g,
    sim.beaconActiveMs > 0 ? 'AURORA ACTIVE' : sim.gustActiveMs > 0 ? 'WHITEOUT GUST!' : 'LUNAR SCENT SEQUENCE',
    125,
    30,
    12,
    sim.gustActiveMs > 0 ? '#fde68a' : '#a5f3fc',
  );

  for (let i = 0; i < sim.path.length; i += 1) {
    const px = 44 + i * 48;
    const py = 74;
    const done = i < sim.stepIndex;
    const current = i === sim.stepIndex;
    g.save();
    g.fillStyle = done ? 'rgba(52, 211, 153, 0.25)' : current ? 'rgba(56, 189, 248, 0.28)' : 'rgba(255,255,255,0.06)';
    g.strokeStyle = done ? '#34d399' : current ? '#7dd3fc' : 'rgba(255,255,255,0.18)';
    g.lineWidth = current ? 2.2 : 1.2;
    g.beginPath();
    g.arc(px, py, 19, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
    drawMoonPhase(g, i + 1, px, py, 11, done ? '#6ee7b7' : current ? '#e0f2fe' : '#94a3b8');
    drawOutlinedText(g, String(i + 1), px, 108, 11, done ? '#6ee7b7' : current ? '#fff' : '#94a3b8');
  }

  // Scent ribbon connecting completed path steps
  if (sim.stepIndex > 0) {
    g.save();
    g.strokeStyle = '#5eead4';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i < sim.stepIndex; i += 1) {
      const c = wolfTileCenter(sim.path[i]!);
      if (i === 0) g.moveTo(c.x, c.y);
      else g.lineTo(c.x, c.y);
    }
    g.stroke();
    g.restore();
  }

  const wr = Math.floor(sim.wolfPos / 4);
  const wc = sim.wolfPos % 4;
  const gustHide = sim.gustActiveMs > 0 && sim.beaconActiveMs <= 0;

  for (let i = 0; i < 16; i += 1) {
    const { x, y } = wolfTileCenter(i);
    const r = Math.floor(i / 4);
    const c = i % 4;
    const adj = (Math.abs(r - wr) <= 1 && Math.abs(c - wc) <= 1) && i !== sim.wolfPos;
    const iceState = sim.ice[i] ?? 0;
    const phase = sim.phases[i] ?? 0;
    const isWolf = i === sim.wolfPos;
    const isBeacon = i === sim.beaconPos;

    if (iceState === 2) {
      // Broken chasm
      g.save();
      g.fillStyle = 'rgba(2, 6, 18, 0.88)';
      g.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      g.beginPath();
      g.roundRect(x - 32, y - 32, 64, 64, 12);
      g.fill();
      g.stroke();
      g.restore();
      continue;
    }

    g.save();
    g.fillStyle = isWolf
      ? 'rgba(56, 189, 248, 0.26)'
      : adj
        ? 'rgba(125, 211, 252, 0.14)'
        : 'rgba(12, 24, 48, 0.65)';
    g.strokeStyle = isWolf
      ? '#7dd3fc'
      : adj
        ? 'rgba(125, 211, 252, 0.55)'
        : 'rgba(148, 163, 184, 0.22)';
    g.lineWidth = isWolf ? 2.5 : adj ? 1.8 : 1;
    g.beginPath();
    g.roundRect(x - CELL / 2, y - CELL / 2, CELL, CELL, 13);
    g.fill();
    g.stroke();
    g.restore();

    if (iceState === 1) {
      // Thin ice crack visual
      g.save();
      g.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x - 22, y - 16);
      g.lineTo(x + 4, y);
      g.lineTo(x - 8, y + 20);
      g.stroke();
      g.restore();
    }

    if (isBeacon) {
      g.save();
      g.fillStyle = 'rgba(45, 212, 191, 0.35)';
      g.beginPath();
      g.arc(x, y, 22, 0, Math.PI * 2);
      g.fill();
      g.restore();
      drawOutlinedText(g, 'AURORA', x, y, 11, '#5eead4');
    } else if (phase > 0 && (!gustHide || phase <= sim.stepIndex)) {
      const walked = phase <= sim.stepIndex;
      drawCutoutSprite(g, assets.prop, x, y, 56, 56, 0, walked ? 0.42 : 0.95);
      drawMoonPhase(g, phase, x - 14, y - 14, 9, walked ? '#6ee7b7' : '#e0f2fe');
      drawOutlinedText(g, String(phase), x + 10, y + 12, 20, walked ? '#6ee7b7' : '#ffffff');
    }

    if (isWolf) {
      drawShadowEllipse(g, x, y + 20, 22, 7, 0.55);
      drawCutoutSprite(g, assets.hero, x, y - 4, 56, 56, 0, 1, '#38bdf8', 12);
    }
  }

  // Snowstorm gust particles
  if (!low && !reducedMotion) {
    g.save();
    const count = sim.gustActiveMs > 0 ? 75 : 28;
    const speedX = sim.gustActiveMs > 0 ? 220 : 28;
    for (let i = 0; i < count; i += 1) {
      const sx = ((i * 97 + t * speedX) % WOLF_W + WOLF_W) % WOLF_W;
      const sy = ((i * 71 + t * 42) % WOLF_H + WOLF_H) % WOLF_H;
      g.fillStyle = sim.gustActiveMs > 0 ? 'rgba(224, 242, 254, 0.72)' : 'rgba(224, 242, 254, 0.42)';
      g.beginPath();
      g.arc(sx, sy, sim.gustActiveMs > 0 ? 2.4 : 1.6, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
}

export function drawMoonwolfHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: MoonwolfAssets,
): void {
  g.fillStyle = '#061224';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    for (let i = 0; i < 3; i += 1) {
      const tx = 58 + i * 62;
      g.strokeStyle = i === 1 ? '#7dd3fc' : 'rgba(148,163,184,0.35)';
      g.strokeRect(tx - 24, h / 2 - 28, 48, 48);
      drawMoonPhase(g, i + 1, tx, h / 2 - 4, 10, '#e0f2fe');
    }
    const wx = 58 + ((tSec * 0.9) % 2) * 62;
    drawCutoutSprite(g, assets.hero, wx, h / 2 - 4, 38, 38);
    drawOutlinedText(g, 'STEP ADJACENT IN ORDER 1 → 2 → 3', w / 2, h - 14, 10, '#bae6fd');
  } else if (stepIndex === 1) {
    const gust = Math.sin(tSec * 3) > 0;
    g.fillStyle = gust ? 'rgba(224, 242, 254, 0.3)' : 'rgba(56, 189, 248, 0.15)';
    g.fillRect(18, 12, w - 36, h - 34);
    drawOutlinedText(g, gust ? 'WHITEOUT! USE MEMORY' : 'READ THE PATH EARLY', w / 2, h / 2 - 4, 12, '#e0f2fe');
    drawOutlinedText(g, 'AVOID CRACKED THIN ICE', w / 2, h - 14, 10, '#fca5a5');
  } else {
    drawCutoutSprite(g, assets.prop, w / 2 - 44, h / 2 - 6, 52, 52, 0, 1, '#5eead4', 12);
    drawOutlinedText(g, 'AURORA BEACON', w / 2 + 34, h / 2 - 12, 11, '#5eead4');
    drawOutlinedText(g, 'CLEARS GUSTS +40', w / 2 + 34, h / 2 + 6, 10, '#ccfbf1');
  }
}
