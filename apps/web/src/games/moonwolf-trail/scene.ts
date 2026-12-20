import { WOLF_H, WOLF_W, type MoonwolfTrailSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawLightShafts,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { WolfAssets } from './assets';

export function drawWolfScene(
  g: CanvasRenderingContext2D,
  sim: MoonwolfTrailSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: WolfAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    WOLF_W,
    WOLF_H,
    'rgba(8, 32, 64, 0.52)',
    'rgba(4, 12, 28, 0.90)',
    Math.sin(t * 0.25) * 14,
    0,
  );
  if (!low) drawLightShafts(g, WOLF_W, WOLF_H, t, 'rgba(56, 189, 248, 0.08)', 3);

  // Frozen Lake Arena Rim
  g.save();
  g.fillStyle = 'rgba(14, 42, 72, 0.42)';
  g.strokeStyle = 'rgba(125, 211, 252, 0.45)';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(30, 30, WOLF_W - 60, WOLF_H - 60, 26);
  g.fill();
  g.stroke();

  // Ice crack decorations
  g.strokeStyle = 'rgba(186, 230, 253, 0.14)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    g.beginPath();
    g.moveTo(90 + i * 150, 40);
    g.lineTo(130 + i * 140, 180 + (i % 3) * 80);
    g.lineTo(80 + i * 155, WOLF_H - 40);
    g.stroke();
  }
  g.restore();

  // Central Frost Sanctuary
  const hx = WOLF_W * 0.5;
  const hy = WOLF_H * 0.5;
  g.save();
  const sGrad = g.createRadialGradient(hx, hy, 8, hx, hy, 58);
  sGrad.addColorStop(0, 'rgba(94, 234, 212, 0.45)');
  sGrad.addColorStop(1, 'rgba(56, 189, 248, 0.10)');
  g.fillStyle = sGrad;
  g.strokeStyle = '#5eead4';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(hx, hy, 56, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  drawOutlinedText(g, 'SAFE SANCTUARY', hx, hy + 42, 10, '#a5f3fc');
  g.restore();

  // Exposed Aurora Loop Trail!
  if (sim.trail.length > 0) {
    g.save();
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.shadowColor = '#22d3ee';
    g.shadowBlur = low ? 0 : 12;
    g.beginPath();
    g.moveTo(sim.trail[0]!.x, sim.trail[0]!.y);
    for (let i = 1; i < sim.trail.length; i += 1) {
      g.lineTo(sim.trail[i]!.x, sim.trail[i]!.y);
    }
    g.lineTo(sim.wolfX, sim.wolfY);
    g.stroke();

    g.strokeStyle = '#ecfeff';
    g.lineWidth = 4;
    g.stroke();
    g.restore();
  }

  // Frost Crystals
  for (const c of sim.crystals) {
    const bob = Math.sin(t * 4 + c.id) * 3;
    drawShadowEllipse(g, c.x, c.y + 18, 16, 6, 0.45);
    drawCutoutSprite(g, assets.prop, c.x, c.y + bob, c.value > 50 ? 44 : 34, c.value > 50 ? 44 : 34);
    if (c.value > 50) {
      g.save();
      g.strokeStyle = '#fde047';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(c.x, c.y + bob, 22, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  // Roaming Blizzard Yetis
  for (const y of sim.yetis) {
    const frozen = y.stunMs > 0;
    drawShadowEllipse(g, y.x, y.y + 22, 24, 9, 0.55);
    g.save();
    g.translate(y.x, y.y);
    g.fillStyle = frozen ? '#67e8f9' : '#f43f5e';
    g.strokeStyle = frozen ? '#ecfeff' : '#fecdd3';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 22, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Horns & Eyes
    g.fillStyle = '#090d16';
    g.beginPath();
    g.arc(-7, -4, 3.5, 0, Math.PI * 2);
    g.arc(7, -4, 3.5, 0, Math.PI * 2);
    g.fill();
    if (frozen) drawOutlinedText(g, 'FROZEN', 0, -30, 10, '#a5f3fc');
    g.restore();
  }

  // Rime the Moonwolf with smooth directional skate lean & rush aura
  if (sim.invulnMs <= 0 || Math.floor(t * 16) % 2 === 0) {
    drawShadowEllipse(g, sim.wolfX, sim.wolfY + 26, 26, 10, 0.55);
    if (sim.rushMs > 0) {
      g.save();
      g.strokeStyle = '#5eead4';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(sim.wolfX, sim.wolfY, 36, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    const stride = Math.sin(t * 14) * 3;
    const tilt = Math.max(-0.22, Math.min(0.22, sim.wolfVx * 0.0007));
    drawCutoutSprite(g, assets.hero, sim.wolfX, sim.wolfY + stride, 58, 58, tilt);
  }
}
