import { QILIN_H, QILIN_W, type CelestialQilinDashSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawLightShafts,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { QilinAssets } from './assets';

const HORIZON_Y = 122;
const BRIDGE_BOT_Y = 468;

export function qilinLaneX(lane: number, progress: number): number {
  const topX = 200 + (lane - 1) * 42;
  const botX = 200 + (lane - 1) * 116;
  const ease = Math.pow(Math.max(0, progress), 1.3);
  return topX + (botX - topX) * ease;
}

function qilinY(progress: number): number {
  const ease = Math.pow(Math.max(0, progress), 1.3);
  return HORIZON_Y + (BRIDGE_BOT_Y - HORIZON_Y) * ease;
}

export function hitTestQilin(x: number, y: number): number | null {
  if (y >= 468) return 3; // Sky-Vault button bar
  return Math.max(0, Math.min(2, Math.floor((x - 20) / 120)));
}

export function drawQilinScene(
  g: CanvasRenderingContext2D,
  sim: CelestialQilinDashSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: QilinAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    QILIN_W,
    QILIN_H,
    'rgba(30, 27, 75, 0.50)',
    'rgba(12, 10, 42, 0.90)',
    -(sim.smoothLane - 1) * 18,
    0,
  );

  if (!low) {
    drawLightShafts(g, QILIN_W, QILIN_H, t, 'rgba(253, 224, 71, 0.08)', 3);
  }

  // Three gilded sky-arch rails
  g.save();
  for (let i = 0; i < 3; i += 1) {
    const x0 = qilinLaneX(i, 0);
    const x1 = qilinLaneX(i, 1);
    const active = i === sim.lane;
    g.strokeStyle = active ? 'rgba(253, 224, 71, 0.45)' : 'rgba(199, 210, 254, 0.20)';
    g.lineWidth = active ? 28 : 20;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, HORIZON_Y);
    g.lineTo(x1, BRIDGE_BOT_Y);
    g.stroke();
  }
  g.restore();

  // Bell Harmonic indicator top-center
  g.save();
  g.fillStyle = 'rgba(15, 23, 42, 0.72)';
  g.strokeStyle = 'rgba(253, 224, 71, 0.4)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.roundRect(128, 12, 144, 34, 14);
  g.fill();
  g.stroke();
  for (let i = 0; i < 3; i += 1) {
    const lit = i < sim.bellChain;
    g.fillStyle = lit ? '#fde047' : 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.arc(166 + i * 34, 29, 8, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // Rows back-to-front
  const sorted = [...sim.rows].sort((a, b) => a.progress - b.progress);
  for (const row of sorted) {
    const y = qilinY(row.progress);
    const scale = 0.28 + Math.pow(Math.max(0, row.progress), 1.2) * 0.88;
    const isChasm = row.lanes[0] === 'chasm';

    if (isChasm) {
      g.save();
      g.fillStyle = 'rgba(239, 68, 68, 0.25)';
      g.strokeStyle = '#fb7185';
      g.lineWidth = 2.5 * scale;
      const w = 160 + row.progress * 210;
      g.fillRect(200 - w / 2, y - 14 * scale, w, 28 * scale);
      g.strokeRect(200 - w / 2, y - 14 * scale, w, 28 * scale);
      g.restore();
      if (row.progress > 0.28) {
        drawOutlinedText(g, 'CHASM — VAULT!', 200, y, Math.max(10, Math.round(14 * scale)), '#fecdd3');
      }
    }

    for (let i = 0; i < 3; i += 1) {
      const x = qilinLaneX(i, row.progress);
      const laneKind = row.lanes[i];
      if (laneKind === 'arch') {
        drawCutoutSprite(g, assets.prop, x, y, 86 * scale, 88 * scale);
      } else if (laneKind === 'gap') {
        g.save();
        g.strokeStyle = 'rgba(248, 113, 113, 0.7)';
        g.setLineDash([5, 5]);
        g.lineWidth = 2;
        g.strokeRect(x - 32 * scale, y - 18 * scale, 64 * scale, 36 * scale);
        g.restore();
        if (row.progress > 0.35) {
          drawOutlinedText(g, 'GAP', x, y, Math.max(9, Math.round(12 * scale)), '#fda4af');
        }
      }

      if (row.ribbonLane === i) {
        g.save();
        g.fillStyle = 'rgba(56, 189, 248, 0.35)';
        g.beginPath();
        g.ellipse(x, y - 12 * scale, 26 * scale, 10 * scale, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
        if (row.progress > 0.3) drawOutlinedText(g, 'GLIDE', x, y - 12 * scale, Math.max(9, Math.round(11 * scale)), '#bae6fd');
      }

      if (row.shoesLane === i) {
        g.save();
        g.fillStyle = '#f8fafc';
        g.beginPath();
        g.arc(x, y - 16 * scale, 14 * scale, 0, Math.PI * 2);
        g.fill();
        g.restore();
        if (row.progress > 0.3) drawOutlinedText(g, 'SHOES', x, y - 16 * scale, Math.max(8, Math.round(10 * scale)), '#1e1b4b');
      }

      if (row.bellLane === i) {
        const bellY = y - 48 * scale;
        g.save();
        g.fillStyle = '#fbbf24';
        g.strokeStyle = '#78350f';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, bellY, 16 * scale, Math.PI, 0);
        g.lineTo(x + 20 * scale, bellY + 12 * scale);
        g.lineTo(x - 20 * scale, bellY + 12 * scale);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
        if (row.progress > 0.28) {
          drawOutlinedText(g, String(row.bellNote), x, bellY + 2 * scale, Math.max(9, Math.round(12 * scale)), '#451a03');
        }
      }
    }
  }

  // Aolu the Cloud Qilin
  const qx = qilinLaneX(sim.smoothLane, 0.88);
  const baseY = qilinY(0.88) - 22;
  const qy = baseY - sim.jumpZ * 0.9 - (sim.glideMs > 0 ? 22 : 0) + (reducedMotion ? 0 : Math.sin(t * 9) * 4);
  drawShadowEllipse(g, qx, baseY + 30, 38 * Math.max(0.4, 1 - sim.jumpZ / 130), 11, 0.48);

  if (sim.hasCloudShoes && !low) {
    g.save();
    g.strokeStyle = '#e0f2fe';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(qx, qy, 48, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  drawCutoutSprite(
    g,
    assets.hero,
    qx,
    qy,
    98,
    94,
    (sim.lane - sim.smoothLane) * 0.14,
    1,
    sim.glideMs > 0 ? '#7dd3fc' : '#fde047',
    14,
  );

  // Bottom Sky-Vault Bar
  g.save();
  g.fillStyle = 'rgba(10, 10, 34, 0.88)';
  g.fillRect(0, 468, QILIN_W, 72);
  g.fillStyle = sim.jumpZ > 5 ? 'rgba(250, 204, 21, 0.35)' : 'rgba(251, 191, 36, 0.18)';
  g.strokeStyle = '#fde047';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(24, 476, QILIN_W - 48, 52, 14);
  g.fill();
  g.stroke();
  drawOutlinedText(g, 'SKY-VAULT & RING BELLS (SPACE / UP)', QILIN_W / 2, 502, 13, '#fef08a');
  g.restore();
}

export function drawQilinHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: QilinAssets,
): void {
  g.fillStyle = '#120f38';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    const x = w / 2 + Math.sin(tSec * 2.8) * 44;
    drawCutoutSprite(g, assets.prop, w / 2, h / 2 + 8, 56, 56);
    drawCutoutSprite(g, assets.hero, x, h / 2 - 6, 52, 52);
    drawOutlinedText(g, 'STEER ACROSS 3 SKY ARCHES', w / 2, h - 14, 10, '#fef08a');
  } else if (stepIndex === 1) {
    const z = Math.abs(Math.sin(tSec * 2.8)) * 32;
    g.fillStyle = 'rgba(248, 113, 113, 0.45)';
    g.fillRect(30, h / 2 + 12, w - 60, 14);
    drawCutoutSprite(g, assets.hero, w / 2, h / 2 - z, 48, 48);
    drawOutlinedText(g, 'SKY-VAULT OVER FULL CHASMS', w / 2, h - 14, 10, '#fecdd3');
  } else {
    g.fillStyle = '#fbbf24';
    for (let i = 0; i < 3; i += 1) {
      g.beginPath();
      g.arc(72 + i * 48, h / 2 - 8, 11, 0, Math.PI * 2);
      g.fill();
    }
    drawOutlinedText(g, '3 BELLS = HARMONY +65!', w / 2, h - 14, 10, '#fde047');
  }
}
