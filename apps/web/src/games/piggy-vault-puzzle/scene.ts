import { PIGGY_H, PIGGY_W, type PiggyVaultPuzzleSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawLightShafts,
  drawOutlinedText,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { PiggyAssets } from './assets';

export function angleToAimX(angle: number): number {
  return Math.max(0, Math.min(360, Math.round(((angle - 0.24) / (Math.PI - 0.48)) * 360)));
}

export function pointerToCannonAngle(px: number, py: number): number {
  const dx = px - PIGGY_W / 2;
  const dy = Math.max(24, py - 48);
  const a = Math.atan2(dy, dx);
  return Math.max(0.24, Math.min(Math.PI - 0.24, a));
}

export function drawPiggyScene(
  g: CanvasRenderingContext2D,
  sim: PiggyVaultPuzzleSim,
  localAngle: number,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: PiggyAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    PIGGY_W,
    PIGGY_H,
    'rgba(48, 22, 10, 0.56)',
    'rgba(16, 8, 6, 0.92)',
    Math.sin(t * 0.22) * 12,
    0,
  );
  if (!low) drawLightShafts(g, PIGGY_W, PIGGY_H, t, 'rgba(251, 191, 36, 0.08)', 3);

  // Brass Vault Chamber Walls
  g.save();
  g.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  g.lineWidth = 4;
  g.strokeRect(54, 34, PIGGY_W - 108, PIGGY_H - 44);
  g.restore();

  // Trajectory Dotted Preview Arc while ready to fire
  if (sim.balls.length === 0 && sim.ballsLeft > 0) {
    const angle = localAngle;
    const vx = Math.cos(angle) * 610;
    const vy = Math.sin(angle) * 610;
    g.save();
    for (let step = 1; step <= 14; step += 1) {
      const ts = step * 0.048;
      const px = PIGGY_W / 2 + Math.cos(angle) * 28 + vx * ts;
      const py = 48 + Math.sin(angle) * 28 + vy * ts + 0.5 * 540 * ts * ts;
      if (px < 60 || px > PIGGY_W - 60 || py > PIGGY_H - 60) break;
      g.fillStyle = `rgba(253, 224, 71, ${0.85 - step * 0.05})`;
      g.beginPath();
      g.arc(px, py, 4.2 - step * 0.18, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Overhead Brass Cannon
  g.save();
  g.translate(PIGGY_W / 2, 48);
  g.rotate(localAngle - Math.PI / 2);
  g.fillStyle = '#d97706';
  g.strokeStyle = '#fef08a';
  g.lineWidth = 2.5;
  g.beginPath();
  g.roundRect(-14, -10, 28, 44, 8);
  g.fill();
  g.stroke();
  g.restore();
  drawCutoutSprite(g, assets.hero, PIGGY_W / 2 - 74, 52, 54, 54, 0);

  // Pegs
  for (const p of sim.pegs) {
    if (p.hit) continue;
    g.save();
    if (p.kind === 'ruby') {
      g.fillStyle = '#f43f5e';
      g.strokeStyle = '#fecdd3';
      g.shadowColor = '#fb7185';
      g.shadowBlur = low ? 0 : 10;
    } else if (p.kind === 'tnt') {
      g.fillStyle = '#ef4444';
      g.strokeStyle = '#fde047';
    } else if (p.kind === 'split') {
      g.fillStyle = '#10b981';
      g.strokeStyle = '#a7f3d0';
    } else {
      g.fillStyle = '#fbbf24';
      g.strokeStyle = '#fef9c3';
    }
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();

    if (p.kind === 'tnt') drawOutlinedText(g, 'TNT', p.x, p.y, 10, '#ffffff');
    else if (p.kind === 'split') drawOutlinedText(g, 'x2', p.x, p.y, 10, '#ffffff');
  }

  // Rolling Bottom Pip Catcher Cart
  g.save();
  const bx = sim.bucketX;
  const by = PIGGY_H - 28;
  g.fillStyle = '#92400e';
  g.strokeStyle = '#fde047';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(bx - 58, by - 12, 116, 26, 12);
  g.fill();
  g.stroke();
  drawOutlinedText(g, '+1 BALL', bx, by + 1, 11, '#fef08a');
  g.restore();

  // Active Bouncing Bullion Balls
  for (const b of sim.balls) {
    drawCutoutSprite(g, assets.prop, b.x, b.y, 26, 26, t * 8);
  }
}
