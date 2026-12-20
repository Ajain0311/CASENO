import { WING_H, WING_W, type EmberwingFlightSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { EmberwingAssets } from './assets';

const BIRD_X = 92;

export function drawEmberwingScene(
  g: CanvasRenderingContext2D,
  sim: EmberwingFlightSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: EmberwingAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    WING_W,
    WING_H,
    'rgba(100, 22, 6, 0.34)',
    'rgba(24, 6, 10, 0.88)',
    -((t * 32) % 48),
    0,
  );

  // Molten lava river at bottom
  g.save();
  const lavaGrad = g.createLinearGradient(0, 466, 0, WING_H);
  lavaGrad.addColorStop(0, '#f97316');
  lavaGrad.addColorStop(0.45, '#dc2626');
  lavaGrad.addColorStop(1, '#450a0a');
  g.fillStyle = lavaGrad;
  g.fillRect(0, 474, WING_W, WING_H - 474);
  g.restore();

  // Columns: Copper forge stacks, Sky Rings, Cooling Mist, Exhaust Plumes
  for (const col of sim.columns) {
    const stackH = 478 - col.pipeTopY;
    drawCutoutSprite(
      g,
      assets.prop,
      col.x,
      col.pipeTopY + stackH / 2,
      78,
      Math.max(90, stackH + 26),
    );

    // Sky Ring
    if (!col.ringTaken) {
      g.save();
      g.strokeStyle = '#fde047';
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(col.x, col.ringY, 13, 28, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = 'rgba(254, 240, 138, 0.45)';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(col.x, col.ringY, 18, 33, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    // Frost Feather or Cooling Mist
    if (col.frostFeather && !col.frostTaken) {
      g.save();
      g.fillStyle = 'rgba(56, 189, 248, 0.30)';
      g.beginPath();
      g.arc(col.x + 64, col.mistY, 19, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#67e8f9';
      g.lineWidth = 2;
      g.stroke();
      g.restore();
      drawOutlinedText(g, 'FROST', col.x + 64, col.mistY, 9, '#cffafe');
    } else if (!col.mistTaken) {
      g.save();
      g.fillStyle = 'rgba(103, 232, 249, 0.25)';
      g.strokeStyle = '#67e8f9';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(col.x + 58, col.mistY, 22, 12, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
      drawOutlinedText(g, 'MIST', col.x + 58, col.mistY, 9, '#a5f3fc');
    }

    // Hot exhaust plume hazard
    if (col.plumeY > 0) {
      g.save();
      g.fillStyle = 'rgba(249, 115, 22, 0.35)';
      g.strokeStyle = '#fb923c';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(col.x - 42, col.plumeY, 18 + Math.sin(t * 14) * 2.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
      drawOutlinedText(g, 'HOT', col.x - 42, col.plumeY, 9, '#fed7aa');
    }
  }

  // Speed streaks when diving fast
  if (!low && !reducedMotion && sim.airspeed > 270) {
    g.save();
    g.strokeStyle = 'rgba(255, 247, 219, 0.32)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 6; i += 1) {
      const ly = 90 + i * 64;
      const lx = ((420 - t * sim.airspeed + i * 80) % 420 + 420) % 420;
      g.beginPath();
      g.moveTo(lx, ly);
      g.lineTo(lx + 26, ly);
      g.stroke();
    }
    g.restore();
  }

  // Kest the Emberwing Kestrel
  if (sim.frostMs > 0) {
    g.save();
    g.strokeStyle = '#67e8f9';
    g.fillStyle = 'rgba(103, 232, 249, 0.14)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(BIRD_X, sim.birdY, 40, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  const pitch = Math.max(-0.42, Math.min(0.45, sim.birdVy / 520));
  drawCutoutSprite(
    g,
    assets.hero,
    BIRD_X,
    sim.birdY,
    78,
    74,
    pitch,
    1,
    sim.frostMs > 0 ? '#67e8f9' : sim.wingHeat > 750 ? '#ef4444' : '#f97316',
    12,
  );

  // Top-left Airspeed & Wing Heat gauges + Bottom touch split zones
  g.save();
  g.fillStyle = 'rgba(15, 6, 8, 0.78)';
  g.beginPath();
  g.roundRect(12, 12, 174, 48, 12);
  g.fill();
  drawOutlinedText(g, 'AIRSPEED', 52, 24, 9, '#fde68a');
  g.fillStyle = 'rgba(255,255,255,0.14)';
  g.fillRect(92, 20, 82, 8);
  g.fillStyle = '#fde047';
  g.fillRect(92, 20, Math.max(4, 82 * ((sim.airspeed - 150) / 240)), 8);

  drawOutlinedText(g, 'HEAT', 52, 44, 9, sim.wingHeat > 750 ? '#fda4af' : '#fed7aa');
  g.fillStyle = 'rgba(255,255,255,0.14)';
  g.fillRect(92, 40, 82, 8);
  g.fillStyle = sim.frostMs > 0 ? '#67e8f9' : sim.wingHeat > 750 ? '#ef4444' : '#fb923c';
  g.fillRect(92, 40, Math.max(2, 82 * (sim.wingHeat / 1000)), 8);

  // Bottom touch controls
  g.fillStyle = 'rgba(12, 5, 7, 0.88)';
  g.fillRect(0, 480, WING_W, 60);
  g.fillStyle = sim.control === 1 ? 'rgba(253, 224, 71, 0.35)' : 'rgba(253, 224, 71, 0.14)';
  g.strokeStyle = '#fde047';
  g.lineWidth = 1.8;
  g.beginPath();
  g.roundRect(14, 488, 180, 44, 12);
  g.fill();
  g.stroke();
  drawOutlinedText(g, 'SWOOP UP (W / UP)', 104, 510, 12, '#fef08a');

  g.fillStyle = sim.control === 2 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.14)';
  g.strokeStyle = '#38bdf8';
  g.beginPath();
  g.roundRect(206, 488, 180, 44, 12);
  g.fill();
  g.stroke();
  drawOutlinedText(g, 'DIVE SPEED (S / DOWN)', 296, 510, 12, '#bae6fd');
  g.restore();
}

export function drawEmberwingHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: EmberwingAssets,
): void {
  g.fillStyle = '#1f080a';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    const by = h / 2 + Math.sin(tSec * 3.5) * 20;
    drawCutoutSprite(g, assets.hero, 78, by, 54, 50, Math.cos(tSec * 3.5) * 0.25);
    drawOutlinedText(g, 'DIVE FOR SPEED → SWOOP UP', 158, h / 2 - 4, 10, '#fde047');
  } else if (stepIndex === 1) {
    g.strokeStyle = '#fde047';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(84, h / 2 - 6, 10, 22, 0, 0, Math.PI * 2);
    g.stroke();
    drawOutlinedText(g, 'THREAD RINGS + SKIM PIPES', 162, h / 2 - 6, 10, '#fef08a');
  } else {
    g.fillStyle = 'rgba(103, 232, 249, 0.3)';
    g.beginPath();
    g.ellipse(76, h / 2 - 6, 22, 12, 0, 0, Math.PI * 2);
    g.fill();
    drawOutlinedText(g, 'CYAN MIST COOLS WINGS', 164, h / 2 - 6, 10, '#a5f3fc');
  }
}
