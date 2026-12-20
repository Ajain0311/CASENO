import { WGW_H, WGW_W, type WinterGiftWorkshopSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { WinterWorkshopAssets } from './assets';

export function drawWinterWorkshopScene(
  g: CanvasRenderingContext2D,
  sim: WinterGiftWorkshopSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: WinterWorkshopAssets,
): void {
  drawWorldBackdrop(g, assets.world, WGW_W, WGW_H, 'rgba(12,74,110,0.48)', 'rgba(6,13,26,0.88)', 0, 0);

  // Overhead conveyor rails
  g.save();
  g.strokeStyle = 'rgba(186,230,253,0.32)';
  g.lineWidth = 3;
  for (const ry of [110, 210]) {
    g.beginPath(); g.moveTo(40, ry); g.lineTo(WGW_W - 40, ry); g.stroke();
  }
  g.restore();

  // Floating Gift Crates
  for (const c of sim.crates) {
    if (c.hp <= 0) continue;
    g.save();
    g.fillStyle = c.gold ? 'rgba(250,204,21,0.22)' : 'rgba(56,189,248,0.2)';
    g.strokeStyle = c.gold ? '#fde047' : '#7dd3fc';
    g.lineWidth = c.hp > 1 ? 2.6 : 1.5;
    g.beginPath(); g.roundRect(c.x - 28, c.y - 26, 56, 52, 10); g.fill(); g.stroke();
    drawCutoutSprite(g, assets.prop, c.x, c.y, 44, 44, Math.sin(nowMs * 0.003 + c.id) * 0.06);
    g.restore();
  }

  // Falling Nutcrackers
  for (const b of sim.bombs) {
    if (!b.alive) continue;
    g.save();
    g.fillStyle = 'rgba(239,68,68,0.3)';
    g.strokeStyle = '#f87171';
    g.lineWidth = 2.4;
    g.beginPath(); g.arc(b.x, b.y, 20, 0, Math.PI * 2); g.fill(); g.stroke();
    drawOutlinedText(g, '💣', b.x, b.y + 6, 20, '#fecaca');
    g.restore();
  }

  // Magnet Bolts
  for (const m of sim.magnets) {
    g.save();
    g.fillStyle = '#fde047';
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(m.x, m.y, 8, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }

  // Toymaker Magnet Cart
  g.save();
  if (sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0) g.globalAlpha = 0.45;
  g.fillStyle = '#0ea5e9';
  g.strokeStyle = '#fde047';
  g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(sim.cartX - 44, WGW_H - 44, 88, 18, 9); g.fill(); g.stroke();
  drawCutoutSprite(g, assets.hero, sim.cartX, WGW_H - 72, 64, 64);
  g.restore();

  drawOutlinedText(
    g,
    sim.ribbonCdMs <= 0 ? 'CLICK TO FIRE MAGNETS • A/D STEER • SPACE: TRIPLE RIBBON SALVO!' : `RIBBON RECHARGE ${(sim.ribbonCdMs / 1000).toFixed(1)}s`,
    WGW_W / 2,
    WGW_H - 12,
    12,
    sim.ribbonCdMs <= 0 ? '#fde047' : '#bae6fd',
  );
}
