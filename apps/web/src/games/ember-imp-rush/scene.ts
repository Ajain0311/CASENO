import { IMP_H, IMP_W, type EmberImpRushSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawLightShafts,
  drawOutlinedText,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { EmberImpAssets } from './assets';

const IMP_X = 86;

export function drawEmberImpScene(
  g: CanvasRenderingContext2D,
  sim: EmberImpRushSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: EmberImpAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    IMP_W,
    IMP_H,
    'rgba(78, 22, 4, 0.56)',
    'rgba(18, 6, 4, 0.90)',
    -((t * 36) % 45),
    0,
  );

  if (!low) {
    drawLightShafts(g, IMP_W, IMP_H, t, 'rgba(255, 165, 55, 0.08)', 2);
  }

  // Scrolling glowing brick arches along top & bottom kiln bounds
  g.save();
  g.fillStyle = '#240b06';
  g.fillRect(0, 0, IMP_W, 64);
  g.fillRect(0, 488, IMP_W, IMP_H - 488);
  g.strokeStyle = '#ea580c';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(0, 64);
  g.lineTo(IMP_W, 64);
  g.moveTo(0, 488);
  g.lineTo(IMP_W, 488);
  g.stroke();
  for (let i = 0; i < 6; i += 1) {
    const rx = ((i * 90 - (t * sim.scrollSpeed) % 90) + 90) % 540 - 45;
    g.fillStyle = 'rgba(251, 146, 60, 0.25)';
    g.fillRect(rx, 48, 34, 12);
    g.fillRect(rx, 492, 34, 12);
  }
  g.restore();

  // Kiln Gates (iron shelves + fire grates + porcelain pots + gold sparks)
  for (const gate of sim.gates) {
    const topH = gate.gapY - gate.gapH / 2 - 64;
    const botY = gate.gapY + gate.gapH / 2;
    const botH = 488 - botY;

    // Top shelf
    if (topH > 0) {
      g.save();
      const sGrad = g.createLinearGradient(gate.x - 18, 64, gate.x + 18, 64);
      sGrad.addColorStop(0, '#431407');
      sGrad.addColorStop(0.5, '#9a3412');
      sGrad.addColorStop(1, '#270b04');
      g.fillStyle = sGrad;
      g.fillRect(gate.x - 18, 64, 36, topH);
      g.strokeStyle = '#fb923c';
      g.lineWidth = 2;
      g.strokeRect(gate.x - 18, 64, 36, topH);
      g.restore();
      drawCutoutSprite(g, assets.prop, gate.x, gate.gapY - gate.gapH / 2 - 20, 56, 48, Math.PI);
    }

    // Bottom shelf
    if (botH > 0) {
      g.save();
      const sGrad = g.createLinearGradient(gate.x - 18, botY, gate.x + 18, botY);
      sGrad.addColorStop(0, '#431407');
      sGrad.addColorStop(0.5, '#9a3412');
      sGrad.addColorStop(1, '#270b04');
      g.fillStyle = sGrad;
      g.fillRect(gate.x - 18, botY, 36, botH);
      g.strokeStyle = '#fb923c';
      g.lineWidth = 2;
      g.strokeRect(gate.x - 18, botY, 36, botH);
      g.restore();
      drawCutoutSprite(g, assets.prop, gate.x, botY + 22, 56, 48);
    }

    // Fragile Porcelain Pot inside gap
    if (!gate.potBroken) {
      g.save();
      g.translate(gate.x, gate.potY);
      g.rotate(Math.sin(t * 4 + gate.id) * 0.14);
      g.fillStyle = '#f8fafc';
      g.strokeStyle = '#0284c7';
      g.lineWidth = 2.4;
      g.beginPath();
      g.ellipse(0, 2, 13, 16, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#0ea5e9';
      g.fillRect(-7, -15, 14, 5);
      g.strokeRect(-7, -15, 14, 5);
      g.restore();
    }

    // Gold Spark or Blue Charcoal Core
    if (gate.charcoal && !gate.charcoalTaken) {
      g.save();
      g.fillStyle = 'rgba(56, 189, 248, 0.28)';
      g.beginPath();
      g.arc(gate.x + 65, gate.gapY, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(gate.x + 65, gate.gapY, 10, 0, Math.PI * 2);
      g.fill();
      g.restore();
      drawOutlinedText(g, 'CORE', gate.x + 65, gate.gapY - 22, 10, '#7dd3fc');
    } else if (!gate.sparkTaken) {
      g.save();
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(gate.x - 36, gate.sparkY, 8, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }

  // Steam Vent Hazard
  if (sim.vent) {
    const v = sim.vent;
    const active = v.telegraphMs === 0;
    g.save();
    g.fillStyle = active ? 'rgba(248, 250, 252, 0.85)' : 'rgba(251, 146, 60, 0.28)';
    g.strokeStyle = active ? '#fb7185' : '#fdba74';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(v.x, v.y, active ? 24 : 18 + Math.sin(t * 24) * 3, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
    drawOutlinedText(g, active ? 'VENT!' : 'WARN', v.x, v.y, 11, active ? '#9f1239' : '#fed7aa');
  }

  // Cinder's Jet Flame & Sprite
  if (sim.control === 1) {
    g.save();
    const fl = g.createRadialGradient(IMP_X - 18, sim.impY + 20, 2, IMP_X - 18, sim.impY + 28, 26);
    fl.addColorStop(0, '#fef08a');
    fl.addColorStop(0.5, '#f97316');
    fl.addColorStop(1, 'rgba(239, 68, 68, 0)');
    g.fillStyle = fl;
    g.beginPath();
    g.arc(IMP_X - 18, sim.impY + 26, 26, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  if (sim.shieldMs > 0) {
    g.save();
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 3;
    g.fillStyle = 'rgba(56, 189, 248, 0.16)';
    g.beginPath();
    g.arc(IMP_X, sim.impY, 34, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  const tilt = Math.max(-0.35, Math.min(0.45, sim.impVy / 650));
  drawCutoutSprite(
    g,
    assets.hero,
    IMP_X,
    sim.impY,
    66,
    66,
    tilt,
    1,
    sim.shieldMs > 0 ? '#38bdf8' : '#f97316',
    12,
  );

  // Subtle bottom control hint bar
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(0, 494, IMP_W, 46);
  drawOutlinedText(g, 'HOLD ANYWHERE TO JET UP', 135, 517, 11, '#fed7aa');
  g.fillStyle = sim.control === 2 ? 'rgba(249, 115, 22, 0.4)' : 'rgba(255,255,255,0.08)';
  g.strokeStyle = '#fb923c';
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(280, 498, 108, 36, 10);
  g.fill();
  g.stroke();
  drawOutlinedText(g, 'FAST DIVE', 334, 516, 11, '#ffedd5');
  g.restore();
}

export function drawEmberImpHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: EmberImpAssets,
): void {
  g.fillStyle = '#1c0a06';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    const iy = h / 2 + Math.sin(tSec * 4) * 22;
    drawCutoutSprite(g, assets.hero, 78, iy, 52, 52, Math.cos(tSec * 4) * 0.15);
    drawOutlinedText(g, 'HOLD = RISE', 165, h / 2 - 10, 12, '#fdba74');
    drawOutlinedText(g, 'RELEASE = DROP', 165, h / 2 + 10, 11, '#fed7aa');
  } else if (stepIndex === 1) {
    g.fillStyle = '#f8fafc';
    g.strokeStyle = '#0284c7';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(92, h / 2 - 6, 13, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    drawOutlinedText(g, 'SHATTER POTS + SKIM SHELVES', w / 2, h - 16, 10, '#fde68a');
  } else {
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(70, h / 2 - 6, 22, 0, Math.PI * 2);
    g.stroke();
    drawCutoutSprite(g, assets.hero, 70, h / 2 - 6, 40, 40);
    drawOutlinedText(g, 'BLUE CORE = SMASH WALLS!', 164, h / 2 - 6, 11, '#7dd3fc');
  }
}
