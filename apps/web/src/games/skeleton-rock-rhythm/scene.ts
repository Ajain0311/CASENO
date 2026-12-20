import { SRR_H, SRR_W, type SkeletonRockRhythmSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { SkeletonRockAssets } from './assets';

export function drawSkeletonRockScene(
  g: CanvasRenderingContext2D,
  sim: SkeletonRockRhythmSim,
  aimX: number,
  aimY: number,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: SkeletonRockAssets,
): void {
  drawWorldBackdrop(g, assets.world, SRR_W, SRR_H, 'rgba(76,29,149,0.48)', 'rgba(8,4,20,0.9)', 0, 0);

  // Stage Overhead Launcher
  drawCutoutSprite(g, assets.hero, 480, 56, 62, 62);

  if (!sim.ballActive) {
    const ang = Math.max(0.22, Math.min(Math.PI - 0.22, Math.atan2(Math.max(25, aimY - 58), aimX - 480)));
    g.save();
    g.strokeStyle = 'rgba(192,132,252,0.65)';
    g.setLineDash([7, 7]);
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(480, 76); g.lineTo(480 + Math.cos(ang) * 260, 76 + Math.sin(ang) * 260); g.stroke();
    g.restore();
  }

  // Hanging Skull Cymbals & Amps
  for (const p of sim.pegs) {
    if (p.hit) continue;
    const pulse = 1 + Math.sin(nowMs * 0.007 + p.id) * 0.08;
    g.save();
    g.translate(p.x, p.y); g.scale(pulse, pulse);
    g.fillStyle = p.gold ? 'rgba(250,204,21,0.28)' : 'rgba(192,132,252,0.25)';
    g.beginPath(); g.arc(0, 0, p.r + 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = p.gold ? '#facc15' : '#a855f7';
    g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, p.r, 0, Math.PI * 2); g.fill(); g.stroke();
    if (p.gold) drawCutoutSprite(g, assets.prop, 0, 0, 26, 26);
    g.restore();
  }

  // Active Gold Pick Orb
  if (sim.ballActive) {
    g.fillStyle = '#fde047';
    g.strokeStyle = '#c084fc';
    g.lineWidth = 3;
    g.beginPath(); g.arc(sim.bx, sim.by, 12, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  drawOutlinedText(
    g,
    sim.ballActive ? 'ENCORE STAGE RICOCHET!' : 'AIM DOWNWARD & CLICK / SPACE TO FIRE GOLD PICK ORB!',
    SRR_W / 2,
    SRR_H - 18,
    12,
    '#e9d5ff',
  );
}
