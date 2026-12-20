import { BULL_H, BULL_W, type CrimsonBullChargeSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { BullAssets } from './assets';

const HORIZON_Y = 128;
const GROUND_Y = 474;

export function canyonTrackX(track: number, progress: number): number {
  const topX = 200 + (track - 2) * 26;
  const botX = 200 + (track - 2) * 76;
  const ease = Math.pow(Math.max(0, progress), 1.35);
  return topX + (botX - topX) * ease;
}

function canyonY(progress: number): number {
  const ease = Math.pow(Math.max(0, progress), 1.35);
  return HORIZON_Y + (GROUND_Y - HORIZON_Y) * ease;
}

export function drawBullScene(
  g: CanvasRenderingContext2D,
  sim: CrimsonBullChargeSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: BullAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    BULL_W,
    BULL_H,
    'rgba(124, 45, 18, 0.36)',
    'rgba(28, 12, 6, 0.92)',
    -(sim.bullTrack - 2) * 14,
    0,
  );

  // Perspective canyon floor & 5 track dividers
  g.save();
  const floorGrad = g.createLinearGradient(0, HORIZON_Y, 0, BULL_H);
  floorGrad.addColorStop(0, 'rgba(120, 53, 15, 0.52)');
  floorGrad.addColorStop(1, 'rgba(41, 17, 7, 0.88)');
  g.fillStyle = floorGrad;
  g.beginPath();
  g.moveTo(125, HORIZON_Y);
  g.lineTo(275, HORIZON_Y);
  g.lineTo(BULL_W, GROUND_Y);
  g.lineTo(0, GROUND_Y);
  g.closePath();
  g.fill();

  g.strokeStyle = 'rgba(253, 224, 170, 0.35)';
  g.lineWidth = 1.5;
  for (let i = 0; i <= 5; i += 1) {
    const x0 = 200 + (i - 2.5) * 26;
    const x1 = 200 + (i - 2.5) * 76;
    g.beginPath();
    g.moveTo(x0, HORIZON_Y);
    g.lineTo(x1, GROUND_Y);
    g.stroke();
  }
  g.restore();

  // Sort rows back-to-front
  const sortedRows = [...sim.rows].sort((a, b) => a.progress - b.progress);
  for (const row of sortedRows) {
    const y = canyonY(row.progress);
    const scale = 0.28 + Math.pow(Math.max(0, row.progress), 1.2) * 0.85;
    for (let i = 0; i < 5; i += 1) {
      const item = row.lanes[i];
      if (!item) continue;
      const x = canyonTrackX(i, row.progress);
      const size = 78 * scale;

      if (item === 'timber') {
        drawShadowEllipse(g, x, y + size * 0.36, size * 0.44, size * 0.12, 0.45);
        drawCutoutSprite(g, assets.prop, x, y, size, size * 0.85);
      } else if (item === 'granite') {
        drawShadowEllipse(g, x, y + size * 0.36, size * 0.4, size * 0.12, 0.5);
        g.save();
        g.translate(x, y);
        g.fillStyle = '#57534e';
        g.strokeStyle = '#d6d3d1';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-size * 0.36, size * 0.3);
        g.lineTo(-size * 0.28, -size * 0.32);
        g.lineTo(0, -size * 0.42);
        g.lineTo(size * 0.32, -size * 0.22);
        g.lineTo(size * 0.36, size * 0.3);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      } else if (item === 'banner') {
        g.save();
        g.strokeStyle = '#fbbf24';
        g.lineWidth = Math.max(1.5, 3 * scale);
        g.strokeRect(x - size * 0.36, y - size * 0.42, size * 0.72, size * 0.65);
        g.fillStyle = 'rgba(251, 191, 36, 0.22)';
        g.fillRect(x - size * 0.36, y - size * 0.42, size * 0.72, size * 0.65);
        g.restore();
      } else if (item === 'salt') {
        g.save();
        g.fillStyle = '#fef08a';
        g.strokeStyle = '#f59e0b';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, size * 0.28, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.restore();
        if (row.progress > 0.3) {
          drawOutlinedText(g, 'SALT', x, y, Math.max(9, Math.round(13 * scale)), '#78350f');
        }
      }
    }
  }

  // Rojo the Longhorn at player plane
  const bx = canyonTrackX(sim.bullTrack, 0.88);
  const by = canyonY(0.88) + (reducedMotion ? 0 : Math.sin(t * 16) * 3);
  drawShadowEllipse(g, bx, by + 34, 42, 13, 0.55);

  if ((sim.charging || sim.saltLickMs > 0) && !low) {
    g.save();
    g.strokeStyle = sim.saltLickMs > 0 ? '#fde047' : '#fb923c';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(bx, by, 48 + Math.sin(t * 18) * 3, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
    g.restore();
  }

  drawCutoutSprite(
    g,
    assets.hero,
    bx,
    by,
    sim.charging ? 98 : 88,
    sim.charging ? 98 : 88,
    (sim.targetTrack - sim.bullTrack) * 0.09,
    1,
    sim.saltLickMs > 0 ? '#fde047' : sim.charging ? '#f97316' : undefined,
    14,
  );

  // Dust flecks
  if (!low && !reducedMotion) {
    g.save();
    for (let i = 0; i < 18; i += 1) {
      const fx = ((i * 67 + Math.sin(t * 2 + i) * 35) % BULL_W + BULL_W) % BULL_W;
      const fy = ((i * 93 + t * 90) % GROUND_Y);
      g.fillStyle = 'rgba(253, 211, 153, 0.35)';
      g.beginPath();
      g.arc(fx, fy, 2.2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Bottom Control & Charge Bar
  g.save();
  g.fillStyle = 'rgba(12, 6, 4, 0.88)';
  g.fillRect(0, 474, BULL_W, 66);

  // Charge energy meter
  const pct = sim.chargeEnergy / 1000;
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.beginPath();
  g.roundRect(16, 484, 178, 12, 6);
  g.fill();
  g.fillStyle = sim.saltLickMs > 0 ? '#fde047' : '#f97316';
  g.beginPath();
  g.roundRect(16, 484, Math.max(4, 178 * pct), 12, 6);
  g.fill();
  drawOutlinedText(g, 'HORN STAMINA', 105, 514, 11, '#fed7aa');

  // Hold to Charge pedal
  g.fillStyle = sim.charging || sim.saltLickMs > 0 ? '#f97316' : 'rgba(249, 115, 22, 0.22)';
  g.strokeStyle = '#fb923c';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(210, 482, 174, 48, 14);
  g.fill();
  g.stroke();
  drawOutlinedText(
    g,
    sim.saltLickMs > 0 ? 'UNSTOPPABLE!' : sim.charging ? 'CHARGING!' : 'HOLD TO CHARGE',
    297,
    506,
    13,
    sim.charging ? '#0f172a' : '#ffedd5',
  );
  g.restore();
}

export function drawBullHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: BullAssets,
): void {
  g.fillStyle = '#1f0d06';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    const bx = w / 2 + Math.sin(tSec * 3) * 48;
    drawCutoutSprite(g, assets.hero, bx, h / 2 - 4, 54, 54);
    drawOutlinedText(g, 'TAP OR DRAG 5 TRACKS TO STEER', w / 2, h - 14, 10, '#fed7aa');
  } else if (stepIndex === 1) {
    drawCutoutSprite(g, assets.prop, 78, h / 2 - 6, 52, 44);
    drawOutlinedText(g, 'HOLD CHARGE = SMASH WOOD', 165, h / 2 - 10, 10, '#fde047');
    drawOutlinedText(g, 'RELEASE = DODGE STONE', 165, h / 2 + 8, 10, '#d6d3d1');
  } else {
    drawCutoutSprite(g, assets.hero, 74, h / 2 - 4, 56, 56, 0, 1, '#fde047', 14);
    drawOutlinedText(g, 'SALT LICK = SMASH ALL!', 164, h / 2 - 4, 11, '#fef08a');
  }
}
