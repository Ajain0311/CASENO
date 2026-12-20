import { ORCHARD_H, ORCHARD_W, type OrchardClusterPartySim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { OrchardAssets } from './assets';

export function drawOrchardScene(
  g: CanvasRenderingContext2D,
  sim: OrchardClusterPartySim,
  aimX: number,
  aimY: number,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: OrchardAssets,
): void {
  drawWorldBackdrop(g, assets.world, ORCHARD_W, ORCHARD_H, 'rgba(157,23,77,0.48)', 'rgba(25,5,18,0.9)', 0, 0);

  // Top Orchard Launcher
  drawCutoutSprite(g, assets.hero, 480, 56, 62, 62);

  if (!sim.ballActive) {
    const ang = Math.max(0.22, Math.min(Math.PI - 0.22, Math.atan2(Math.max(25, aimY - 58), aimX - 480)));
    g.save();
    g.strokeStyle = 'rgba(250,204,21,0.55)'; g.setLineDash([7, 7]); g.lineWidth = 3;
    g.beginPath(); g.moveTo(480, 76); g.lineTo(480 + Math.cos(ang) * 260, 76 + Math.sin(ang) * 260); g.stroke();
    g.restore();
  }

  // Fruit Pegs
  for (const p of sim.pegs) {
    if (p.hit) continue;
    const pulse = 1 + Math.sin(nowMs * 0.007 + p.id) * 0.08;
    g.save();
    g.translate(p.x, p.y); g.scale(pulse, pulse);
    g.fillStyle = p.gold ? 'rgba(250,204,21,0.28)' : 'rgba(244,114,182,0.25)';
    g.beginPath(); g.arc(0, 0, p.r + 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = p.gold ? '#facc15' : '#ec4899';
    g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, p.r, 0, Math.PI * 2); g.fill(); g.stroke();
    if (p.gold) drawCutoutSprite(g, assets.prop, 0, 0, 26, 26);
    g.restore();
  }

  // Bouncing Fruit Orb
  if (sim.ballActive) {
    g.fillStyle = '#fde047'; g.strokeStyle = '#f43f5e'; g.lineWidth = 3;
    g.beginPath(); g.arc(sim.bx, sim.by, 12, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  drawOutlinedText(
    g,
    sim.ballActive ? 'BOUNCING CLUSTER COMBO!' : 'AIM DOWNWARD & CLICK / SPACE TO LAUNCH FRUIT ORB!',
    ORCHARD_W / 2,
    ORCHARD_H - 18,
    12,
    '#fde047',
  );
}
