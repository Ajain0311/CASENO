import { CAVERN_H, CAVERN_W, type CavernGoldRushSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { CavernAssets } from './assets';

export function drawCavernScene(
  g: CanvasRenderingContext2D,
  sim: CavernGoldRushSim,
  aimX: number,
  aimY: number,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: CavernAssets,
): void {
  drawWorldBackdrop(g, assets.world, CAVERN_W, CAVERN_H, 'rgba(113,63,18,0.48)', 'rgba(18,10,2,0.9)', 0, 0);

  // Mine rail track
  g.fillStyle = '#475569';
  g.fillRect(0, CAVERN_H - 38, CAVERN_W, 8);
  g.fillStyle = '#94a3b8';
  for (let x = 20; x < CAVERN_W; x += 48) g.fillRect(x, CAVERN_H - 34, 22, 6);

  // Ore seams overhead
  for (const s of sim.seams) {
    if (s.hp <= 0) continue;
    const pulse = 1 + Math.sin(nowMs * 0.007 + s.id) * 0.1;
    g.save();
    g.translate(s.x, s.y); g.scale(pulse, pulse);
    g.fillStyle = s.gold ? 'rgba(250,204,21,0.28)' : 'rgba(56,189,248,0.25)';
    g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.fill();
    drawCutoutSprite(g, assets.prop, 0, 0, 42, 42);
    g.restore();
  }

  // Thrown Sonic Pickaxes
  for (const p of sim.picks) {
    g.save();
    g.translate(p.x, p.y); g.rotate(nowMs * 0.02);
    g.fillStyle = '#fbbf24'; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(-8, -3, 16, 6, 3); g.fill(); g.stroke();
    g.restore();
  }

  // Falling Cave Boulders
  for (const r of sim.rocks) {
    if (!r.alive) continue;
    g.save();
    g.fillStyle = 'rgba(225,29,72,0.26)';
    g.beginPath(); g.arc(r.x, r.y, 24, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#475569'; g.strokeStyle = '#fda4af'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(r.x, r.y, 17, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }

  // Aim sightline
  g.save();
  g.strokeStyle = 'rgba(250,204,21,0.35)'; g.setLineDash([6, 6]); g.lineWidth = 2;
  g.beginPath(); g.moveTo(sim.cartX, CAVERN_H - 64); g.lineTo(aimX, aimY); g.stroke();
  g.restore();

  // Miner & Cart Hero
  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    drawCutoutSprite(g, assets.hero, sim.cartX, CAVERN_H - 62, 62, 62);
  }

  drawOutlinedText(
    g,
    sim.drillCdMs <= 0 ? 'A/D: ROLL CART • CLICK: THROW PICKAXE • SPACE: SEISMIC DRILL READY!' : `SEISMIC DRILL ${(sim.drillCdMs / 1000).toFixed(1)}s`,
    CAVERN_W / 2,
    CAVERN_H - 12,
    12,
    sim.drillCdMs <= 0 ? '#fde047' : '#cbd5e1',
  );
}
