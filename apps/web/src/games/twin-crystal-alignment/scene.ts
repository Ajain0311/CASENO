import { TCA_H, TCA_W, type TwinCrystalAlignmentSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { TwinCrystalAssets } from './assets';

export function drawTwinCrystalScene(
  g: CanvasRenderingContext2D,
  sim: TwinCrystalAlignmentSim,
  aimX: number,
  aimY: number,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: TwinCrystalAssets,
): void {
  drawWorldBackdrop(g, assets.world, TCA_W, TCA_H, 'rgba(30,58,138,0.48)', 'rgba(6,9,24,0.9)', 0, 0);

  // Top Prism Cannon
  drawCutoutSprite(g, assets.hero, 480, 56, 62, 62);

  if (!sim.ballActive) {
    const ang = Math.max(0.22, Math.min(Math.PI - 0.22, Math.atan2(Math.max(25, aimY - 58), aimX - 480)));
    g.save();
    g.strokeStyle = 'rgba(56,189,248,0.65)';
    g.setLineDash([7, 7]);
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(480, 76); g.lineTo(480 + Math.cos(ang) * 260, 76 + Math.sin(ang) * 260); g.stroke();
    g.restore();
  }

  // Twin Crystal Pegs
  for (const p of sim.pegs) {
    if (p.hit) continue;
    const pulse = 1 + Math.sin(nowMs * 0.007 + p.id) * 0.08;
    g.save();
    g.translate(p.x, p.y); g.scale(pulse, pulse);
    g.fillStyle = p.gold ? 'rgba(250,204,21,0.28)' : 'rgba(56,189,248,0.25)';
    g.beginPath(); g.arc(0, 0, p.r + 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = p.gold ? '#facc15' : '#38bdf8';
    g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, p.r, 0, Math.PI * 2); g.fill(); g.stroke();
    if (p.gold) drawCutoutSprite(g, assets.prop, 0, 0, 26, 26);
    g.restore();
  }

  // Active Amethyst Orb
  if (sim.ballActive) {
    g.fillStyle = '#e879f9';
    g.strokeStyle = '#fde047';
    g.lineWidth = 3;
    g.beginPath(); g.arc(sim.bx, sim.by, 12, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  drawOutlinedText(
    g,
    sim.ballActive ? 'RICOCHET CRYSTAL CHAIN!' : 'AIM DOWNWARD & CLICK / SPACE TO LAUNCH PRISM ORB!',
    TCA_W / 2,
    TCA_H - 18,
    12,
    '#a5f3fc',
  );
}
