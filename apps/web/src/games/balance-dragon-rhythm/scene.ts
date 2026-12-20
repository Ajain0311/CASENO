import { BDR_H, BDR_W, type BalanceDragonRhythmSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { BalanceDragonAssets } from './assets';

export function drawBalanceDragonScene(
  g: CanvasRenderingContext2D,
  sim: BalanceDragonRhythmSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: BalanceDragonAssets,
): void {
  drawWorldBackdrop(g, assets.world, BDR_W, BDR_H, 'rgba(6,95,70,0.48)', 'rgba(3,20,14,0.9)', 0, 0);

  drawCutoutSprite(g, assets.hero, 64, BDR_H - 96, 76, 76);
  drawCutoutSprite(g, assets.prop, BDR_W - 64, BDR_H - 96, 72, 72, Math.sin(nowMs * 0.002) * 0.08);

  // Lotus Porcelain Bricks
  for (const b of sim.bricks) {
    if (b.hp <= 0) continue;
    g.save();
    g.fillStyle = b.tier > 1 ? '#047857' : '#0f766e';
    g.strokeStyle = b.tier > 1 ? '#fde047' : '#6ee7b7';
    g.lineWidth = b.hp > 1 ? 2.8 : 1.6;
    g.beginPath(); g.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 6); g.fill(); g.stroke();
    g.restore();
  }

  // Yin-Yang Jade Paddle
  const py = BDR_H - 46;
  g.save();
  g.fillStyle = sim.wideMs > 0 ? '#fde047' : '#34d399';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(sim.paddleX - sim.paddleW / 2, py - 10, sim.paddleW, 20, 10); g.fill(); g.stroke();
  g.restore();

  // Spirit Dragon Orb
  g.save();
  g.fillStyle = '#fde047';
  g.strokeStyle = '#34d399';
  g.lineWidth = 3;
  g.beginPath(); g.arc(sim.ballX, sim.ballY, 11, 0, Math.PI * 2); g.fill(); g.stroke();
  g.restore();

  drawOutlinedText(
    g,
    sim.pulseCdMs <= 0 ? 'POINTER / A-D: STEER PADDLE • SPACE: HARMONY WIDE BAR!' : `HARMONY COOLDOWN ${(sim.pulseCdMs / 1000).toFixed(1)}s`,
    BDR_W / 2,
    BDR_H - 14,
    12,
    sim.pulseCdMs <= 0 ? '#6ee7b7' : '#fde047',
  );
}
