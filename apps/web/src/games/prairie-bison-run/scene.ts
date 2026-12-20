import { BISON_H, BISON_W, type PrairieBisonRunSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { PrairieAssets } from './assets';

const HORIZON_Y = 122;
const GROUND_Y = 468;

export function prairieLaneX(lane: number, progress: number): number {
  const topX = 200 + (lane - 1) * 44;
  const botX = 200 + (lane - 1) * 116;
  const ease = Math.pow(Math.max(0, progress), 1.32);
  return topX + (botX - topX) * ease;
}

function prairieY(progress: number): number {
  const ease = Math.pow(Math.max(0, progress), 1.32);
  return HORIZON_Y + (GROUND_Y - HORIZON_Y) * ease;
}

export function hitTestPrairie(x: number, y: number): number | null {
  if (y >= 468) return 3; // Formation toggle bar
  return Math.max(0, Math.min(2, Math.floor((x - 20) / 120)));
}

export function drawPrairieScene(
  g: CanvasRenderingContext2D,
  sim: PrairieBisonRunSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: PrairieAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    BISON_W,
    BISON_H,
    'rgba(146, 64, 14, 0.25)',
    'rgba(32, 16, 6, 0.90)',
    -(sim.smoothLane - 1) * 16,
    0,
  );

  // Perspective prairie trails
  g.save();
  const floorGrad = g.createLinearGradient(0, HORIZON_Y, 0, GROUND_Y);
  floorGrad.addColorStop(0, 'rgba(180, 83, 9, 0.35)');
  floorGrad.addColorStop(1, 'rgba(41, 20, 7, 0.85)');
  g.fillStyle = floorGrad;
  g.beginPath();
  g.moveTo(116, HORIZON_Y);
  g.lineTo(284, HORIZON_Y);
  g.lineTo(BISON_W, GROUND_Y);
  g.lineTo(0, GROUND_Y);
  g.closePath();
  g.fill();

  for (let i = 0; i < 3; i += 1) {
    const x0 = prairieLaneX(i, 0);
    const x1 = prairieLaneX(i, 1);
    const covered =
      sim.rallyMs > 0 ||
      i === sim.lane ||
      (sim.wideFormation && Math.abs(i - sim.lane) <= 1);
    g.strokeStyle = covered ? 'rgba(253, 224, 71, 0.30)' : 'rgba(254, 243, 199, 0.14)';
    g.lineWidth = covered ? 32 : 20;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, HORIZON_Y);
    g.lineTo(x1, GROUND_Y);
    g.stroke();
  }
  g.restore();

  // Waves back-to-front
  const sorted = [...sim.waves].sort((a, b) => a.progress - b.progress);
  for (const wave of sorted) {
    const y = prairieY(wave.progress);
    const scale = 0.28 + Math.pow(Math.max(0, wave.progress), 1.2) * 0.86;
    for (let i = 0; i < 3; i += 1) {
      const x = prairieLaneX(i, wave.progress);
      const obj = wave.lanes[i];

      if (wave.dustLane === i && !low) {
        g.save();
        g.strokeStyle = 'rgba(253, 224, 170, 0.55)';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(x + Math.sin(t * 14) * 6, y - 16 * scale, 26 * scale, 9 * scale, 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      if (!obj) continue;
      if (obj === 'boulder') {
        drawShadowEllipse(g, x, y + 22 * scale, 34 * scale, 10 * scale, 0.5);
        g.save();
        g.translate(x, y);
        g.fillStyle = '#57534e';
        g.strokeStyle = '#d6d3d1';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-30 * scale, 22 * scale);
        g.lineTo(-24 * scale, -22 * scale);
        g.lineTo(4 * scale, -32 * scale);
        g.lineTo(30 * scale, -14 * scale);
        g.lineTo(28 * scale, 22 * scale);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      } else if (obj === 'brush') {
        drawCutoutSprite(g, assets.prop, x, y, 68 * scale, 68 * scale, t * 0.12);
      } else if (obj === 'calf') {
        drawCutoutSprite(g, assets.hero, x, y - 4 * scale, 54 * scale, 50 * scale, 0, 1, '#fde047', 8);
        if (wave.progress > 0.32) {
          drawOutlinedText(g, 'CALF', x, y - 34 * scale, Math.max(9, Math.round(11 * scale)), '#fef08a');
        }
      } else if (obj === 'rally') {
        g.save();
        g.fillStyle = 'rgba(250, 204, 21, 0.32)';
        g.beginPath();
        g.arc(x, y, 22 * scale, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fde047';
        g.lineWidth = 2.5;
        g.stroke();
        g.restore();
        if (wave.progress > 0.28) {
          drawOutlinedText(g, 'RALLY', x, y, Math.max(9, Math.round(11 * scale)), '#fef9c3');
        }
      }
    }
  }

  // Dune & Living Herd Formation (Tight Column vs Wide Stampede!)
  const hx = prairieLaneX(sim.smoothLane, 0.87);
  const hy = prairieY(0.87) - 12;

  const extraCalves = Math.max(0, sim.calves - 1);
  for (let c = extraCalves; c >= 1; c -= 1) {
    const side = c % 2 === 1 ? -1 : 1;
    const tier = Math.ceil(c / 2);
    const wideOffsetX = side * tier * 56;
    const wideOffsetY = tier * 14;
    const tightOffsetX = side * 8;
    const tightOffsetY = c * 22;

    const cx = hx + tightOffsetX + (wideOffsetX - tightOffsetX) * sim.formationBlend;
    const cy = hy + tightOffsetY + (wideOffsetY - tightOffsetY) * sim.formationBlend + (reducedMotion ? 0 : Math.sin(t * 14 + c) * 3);
    drawShadowEllipse(g, cx, cy + 20, 22, 7, 0.45);
    drawCutoutSprite(g, assets.hero, cx, cy, 52, 48, 0, 0.96, sim.rallyMs > 0 ? '#fde047' : undefined, 8);
  }

  drawShadowEllipse(g, hx, hy + 28, 36, 11, 0.52);
  drawCutoutSprite(
    g,
    assets.hero,
    hx,
    hy + (reducedMotion ? 0 : Math.sin(t * 13) * 4),
    84,
    78,
    (sim.lane - sim.smoothLane) * 0.1,
    1,
    sim.rallyMs > 0 ? '#fde047' : undefined,
    14,
  );

  // Bottom Formation Toggle Bar
  g.save();
  g.fillStyle = 'rgba(18, 9, 4, 0.90)';
  g.fillRect(0, 468, BISON_W, 72);
  g.fillStyle = sim.wideFormation ? 'rgba(250, 204, 21, 0.25)' : 'rgba(56, 189, 248, 0.22)';
  g.strokeStyle = sim.wideFormation ? '#fde047' : '#38bdf8';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(24, 476, BISON_W - 48, 52, 14);
  g.fill();
  g.stroke();
  drawOutlinedText(
    g,
    sim.wideFormation ? 'FORMATION: WIDE STAMPEDE (TAP = TIGHT)' : 'FORMATION: TIGHT COLUMN (TAP = WIDE)',
    BISON_W / 2,
    502,
    12,
    sim.wideFormation ? '#fef08a' : '#bae6fd',
  );
  g.restore();
}

export function drawPrairieHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: PrairieAssets,
): void {
  g.fillStyle = '#241106';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    const spread = Math.sin(tSec * 2.4) > 0 ? 44 : 10;
    drawCutoutSprite(g, assets.hero, w / 2 - spread, h / 2, 36, 34);
    drawCutoutSprite(g, assets.hero, w / 2, h / 2 - 8, 46, 42);
    drawCutoutSprite(g, assets.hero, w / 2 + spread, h / 2, 36, 34);
    drawOutlinedText(g, 'FLIP WIDE ↔ TIGHT FORMATION', w / 2, h - 14, 10, '#fef08a');
  } else if (stepIndex === 1) {
    drawCutoutSprite(g, assets.hero, w / 2, h / 2 - 4, 42, 38);
    g.fillStyle = '#57534e';
    g.fillRect(46, h / 2 - 22, 34, 34);
    g.fillRect(w - 80, h / 2 - 22, 34, 34);
    drawOutlinedText(g, 'TIGHT SLIPS BETWEEN BOULDERS', w / 2, h - 14, 10, '#bae6fd');
  } else {
    drawCutoutSprite(g, assets.hero, 78, h / 2 - 4, 42, 38, 0, 1, '#fde047', 10);
    drawOutlinedText(g, 'WIDE SCOOPS CALVES + RALLY!', 164, h / 2 - 4, 10, '#fde047');
  }
}
