import { BTS_H, BTS_W, type BisonTripleStampSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { BisonStampAssets } from './assets';

export function drawBisonStampScene(
  g: CanvasRenderingContext2D,
  sim: BisonTripleStampSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: BisonStampAssets,
): void {
  drawWorldBackdrop(g, assets.world, BTS_W, BTS_H, 'rgba(124,45,18,0.48)', 'rgba(20,7,3,0.9)', 0, 0);

  // Canyon timber rails
  g.save();
  g.strokeStyle = 'rgba(253,224,71,0.32)';
  g.lineWidth = 3;
  for (const ry of [110, 210]) {
    g.beginPath(); g.moveTo(40, ry); g.lineTo(BTS_W - 40, ry); g.stroke();
  }
  g.restore();

  // Bison Brand Crates
  for (const c of sim.crates) {
    if (c.hp <= 0) continue;
    g.save();
    g.fillStyle = c.gold ? 'rgba(250,204,21,0.22)' : 'rgba(251,146,60,0.2)';
    g.strokeStyle = c.gold ? '#fde047' : '#fdba74';
    g.lineWidth = c.hp > 1 ? 2.6 : 1.5;
    g.beginPath(); g.roundRect(c.x - 28, c.y - 26, 56, 52, 10); g.fill(); g.stroke();
    drawCutoutSprite(g, assets.prop, c.x, c.y, 44, 44, Math.sin(nowMs * 0.003 + c.id) * 0.06);
    g.restore();
  }

  // Falling Powder Kegs
  for (const k of sim.kegs) {
    if (!k.alive) continue;
    g.save();
    g.fillStyle = 'rgba(239,68,68,0.3)';
    g.strokeStyle = '#f87171';
    g.lineWidth = 2.4;
    g.beginPath(); g.arc(k.x, k.y, 20, 0, Math.PI * 2); g.fill(); g.stroke();
    drawOutlinedText(g, '🛢️', k.x, k.y + 6, 20, '#fecaca');
    g.restore();
  }

  // Lasso Bolts
  for (const m of sim.lassos) {
    g.save();
    g.fillStyle = '#fde047';
    g.strokeStyle = '#fb923c';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(m.x, m.y, 8, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }

  // Canyon Frontier Railcar
  g.save();
  if (sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0) g.globalAlpha = 0.45;
  g.fillStyle = '#ea580c';
  g.strokeStyle = '#fde047';
  g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(sim.cartX - 44, BTS_H - 44, 88, 18, 9); g.fill(); g.stroke();
  drawCutoutSprite(g, assets.hero, sim.cartX, BTS_H - 72, 64, 64);
  g.restore();

  drawOutlinedText(
    g,
    sim.salvoCdMs <= 0 ? 'CLICK TO FIRE LASSOS • A/D STEER • SPACE: TRIPLE STAMPEDE!' : `SALVO RECHARGE ${(sim.salvoCdMs / 1000).toFixed(1)}s`,
    BTS_W / 2,
    BTS_H - 12,
    12,
    sim.salvoCdMs <= 0 ? '#fde047' : '#fdba74',
  );
}
