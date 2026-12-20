import { RTA_H, RTA_W, type RetroTripleAlignSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { RetroAlignAssets } from './assets';

export function drawRetroAlignScene(
  g: CanvasRenderingContext2D,
  sim: RetroTripleAlignSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: RetroAlignAssets,
): void {
  drawWorldBackdrop(g, assets.world, RTA_W, RTA_H, 'rgba(112,26,117,0.48)', 'rgba(9,3,20,0.9)', 0, 0);

  // Corner Synth Icons
  drawCutoutSprite(g, assets.hero, 64, RTA_H - 96, 76, 76);
  drawCutoutSprite(g, assets.prop, RTA_W - 64, RTA_H - 96, 72, 72, Math.sin(nowMs * 0.002) * 0.08);

  // CRT Laser Bricks
  for (const b of sim.bricks) {
    if (b.hp <= 0) continue;
    g.save();
    g.fillStyle = b.tier > 1 ? '#ec4899' : '#0891b2';
    g.strokeStyle = b.tier > 1 ? '#fde047' : '#a5f3fc';
    g.lineWidth = b.hp > 1 ? 2.8 : 1.6;
    g.beginPath(); g.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 6); g.fill(); g.stroke();
    g.restore();
  }

  // Overdrive Chrome Paddle
  const py = RTA_H - 46;
  g.save();
  g.fillStyle = sim.wideMs > 0 ? '#fde047' : '#ec4899';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(sim.paddleX - sim.paddleW / 2, py - 10, sim.paddleW, 20, 10); g.fill(); g.stroke();
  g.restore();

  // 7-Bit Laser Orb
  g.save();
  g.fillStyle = '#fde047';
  g.strokeStyle = '#22d3ee';
  g.lineWidth = 3;
  g.beginPath(); g.arc(sim.ballX, sim.ballY, 11, 0, Math.PI * 2); g.fill(); g.stroke();
  g.restore();

  drawOutlinedText(
    g,
    sim.pulseCdMs <= 0 ? 'POINTER / A-D: STEER PADDLE • SPACE: OVERDRIVE WIDE BAR!' : `OVERDRIVE COOLDOWN ${(sim.pulseCdMs / 1000).toFixed(1)}s`,
    RTA_W / 2,
    RTA_H - 14,
    12,
    sim.pulseCdMs <= 0 ? '#f9a8d4' : '#fde047',
  );
}
