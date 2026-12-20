import { CCC_H, CCC_W, type CrystalChainCrusherSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { CrystalCrusherAssets } from './assets';

export function drawCrystalCrusherScene(
  g: CanvasRenderingContext2D,
  sim: CrystalChainCrusherSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: CrystalCrusherAssets,
): void {
  drawWorldBackdrop(g, assets.world, CCC_W, CCC_H, 'rgba(14,116,144,0.48)', 'rgba(5,9,20,0.9)', 0, 0);

  // Corner props
  drawCutoutSprite(g, assets.hero, 66, CCC_H - 96, 78, 78);
  drawCutoutSprite(g, assets.prop, CCC_W - 66, CCC_H - 96, 72, 72, Math.sin(nowMs * 0.002) * 0.08);

  // Prism Bricks
  for (const b of sim.blocks) {
    if (b.hp <= 0) continue;
    g.save();
    g.fillStyle = b.tier > 1 ? '#ec4899' : '#0891b2';
    g.strokeStyle = b.tier > 1 ? '#fbcfe8' : '#a5f3fc';
    g.lineWidth = b.hp > 1 ? 2.8 : 1.6;
    g.beginPath(); g.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 6); g.fill(); g.stroke();
    g.restore();
  }

  // Wide Magnetic Paddle
  const py = CCC_H - 46;
  g.save();
  g.fillStyle = sim.wideMs > 0 ? '#facc15' : '#22d3ee';
  g.strokeStyle = '#ffffff'; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(sim.paddleX - sim.paddleW / 2, py - 10, sim.paddleW, 20, 10); g.fill(); g.stroke();
  g.restore();

  // Supercharged Prism Orb
  g.save();
  g.fillStyle = '#fde047'; g.strokeStyle = '#22d3ee'; g.lineWidth = 3;
  g.beginPath(); g.arc(sim.ballX, sim.ballY, 11, 0, Math.PI * 2); g.fill(); g.stroke();
  g.restore();

  drawOutlinedText(
    g,
    sim.pulseCdMs <= 0 ? 'POINTER / A-D: STEER PADDLE • SPACE: WIDE MAGNET OVERCHARGE!' : `MAGNET COOLDOWN ${(sim.pulseCdMs / 1000).toFixed(1)}s`,
    CCC_W / 2,
    CCC_H - 14,
    12,
    sim.pulseCdMs <= 0 ? '#a5f3fc' : '#fde047',
  );
}
