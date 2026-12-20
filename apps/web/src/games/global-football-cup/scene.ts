import { GFC_H, GFC_W, type GlobalFootballCupSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { GlobalFootballAssets } from './assets';

export function drawGlobalFootballScene(
  g: CanvasRenderingContext2D,
  sim: GlobalFootballCupSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: GlobalFootballAssets,
): void {
  drawWorldBackdrop(g, assets.world, GFC_W, GFC_H, 'rgba(20,83,45,0.48)', 'rgba(5,20,9,0.9)', 0, 0);

  // Pitch lanes
  g.save();
  g.strokeStyle = 'rgba(74,222,128,0.28)';
  g.lineWidth = 3;
  for (const ry of [110, 210]) {
    g.beginPath(); g.moveTo(40, ry); g.lineTo(GFC_W - 40, ry); g.stroke();
  }
  g.restore();

  // Trophy Targets
  for (const t of sim.targets) {
    if (t.hp <= 0) continue;
    g.save();
    g.fillStyle = t.gold ? 'rgba(250,204,21,0.22)' : 'rgba(74,222,128,0.2)';
    g.strokeStyle = t.gold ? '#fde047' : '#86efac';
    g.lineWidth = t.hp > 1 ? 2.6 : 1.5;
    g.beginPath(); g.roundRect(t.x - 28, t.y - 26, 56, 52, 10); g.fill(); g.stroke();
    drawCutoutSprite(g, assets.prop, t.x, t.y, 44, 44, Math.sin(nowMs * 0.003 + t.id) * 0.06);
    g.restore();
  }

  // Falling Red Cards
  for (const k of sim.cards) {
    if (!k.alive) continue;
    g.save();
    g.fillStyle = 'rgba(239,68,68,0.3)';
    g.strokeStyle = '#f87171';
    g.lineWidth = 2.4;
    g.beginPath(); g.arc(k.x, k.y, 20, 0, Math.PI * 2); g.fill(); g.stroke();
    drawOutlinedText(g, '🟥', k.x, k.y + 6, 20, '#fecaca');
    g.restore();
  }

  // Fired Match Balls
  for (const m of sim.balls) {
    g.save();
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#4ade80';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(m.x, m.y, 8, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }

  // Striker
  g.save();
  if (sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0) g.globalAlpha = 0.45;
  g.fillStyle = '#16a34a';
  g.strokeStyle = '#fde047';
  g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(sim.strikerX - 44, GFC_H - 44, 88, 18, 9); g.fill(); g.stroke();
  drawCutoutSprite(g, assets.hero, sim.strikerX, GFC_H - 72, 64, 64);
  g.restore();

  drawOutlinedText(
    g,
    sim.salvoCdMs <= 0 ? 'CLICK TO FIRE VOLLEYS • A/D SPRINT • SPACE: HAT-TRICK SALVO!' : `VOLLEY RECHARGE ${(sim.salvoCdMs / 1000).toFixed(1)}s`,
    GFC_W / 2,
    GFC_H - 12,
    12,
    sim.salvoCdMs <= 0 ? '#fde047' : '#86efac',
  );
}
