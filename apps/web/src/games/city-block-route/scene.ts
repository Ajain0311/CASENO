import { CITY_H, CITY_W, type CityBlockRouteSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { CityAssets } from './assets';

export function drawCityScene(
  g: CanvasRenderingContext2D,
  sim: CityBlockRouteSim,
  aimX: number,
  aimY: number,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: CityAssets,
): void {
  drawWorldBackdrop(g, assets.world, CITY_W, CITY_H, 'rgba(30,41,59,0.5)', 'rgba(6,9,19,0.9)', 0, 0);

  // Metro avenue lane grid
  g.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  g.lineWidth = 2;
  for (let x = 120; x < CITY_W; x += 160) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, CITY_H); g.stroke();
  }
  for (let y = 110; y < CITY_H; y += 110) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(CITY_W, y); g.stroke();
  }

  // Skyline Drop Pads
  for (const pad of sim.pads) {
    if (pad.ttlMs <= 0) continue;
    const pulse = 1 + Math.sin(nowMs * 0.009 + pad.id) * 0.12;
    const frac = Math.max(0, Math.min(1, pad.ttlMs / 8500));
    g.save();
    g.translate(pad.x, pad.y);
    g.fillStyle = pad.express ? 'rgba(250,204,21,0.22)' : 'rgba(56,189,248,0.22)';
    g.beginPath(); g.arc(0, 0, 28 * pulse, 0, Math.PI * 2); g.fill();
    g.strokeStyle = pad.express ? '#facc15' : '#38bdf8';
    g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); g.stroke();
    g.fillStyle = pad.express ? '#fef08a' : '#bae6fd';
    g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(pad.express ? 'EXP' : 'PAD', 0, 4);
    g.restore();
  }

  // Dispatched Express Parcels
  for (const p of sim.parcels) {
    g.fillStyle = '#facc15';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.beginPath(); g.arc(p.x, p.y, 7, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  // Crossing Metro Trolleys
  for (const tr of sim.trolleys) {
    if (!tr.alive) continue;
    g.save();
    drawCutoutSprite(g, assets.prop, tr.x, tr.y, 50, 50);
    g.strokeStyle = 'rgba(244,63,94,0.85)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(tr.x, tr.y, 26, 0, Math.PI * 2); g.stroke();
    g.restore();
  }

  // Aim sightline
  g.save();
  g.strokeStyle = 'rgba(250,204,21,0.38)';
  g.setLineDash([6, 6]);
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(sim.bx, sim.by); g.lineTo(aimX, aimY); g.stroke();
  g.restore();

  // Courier craft / streetcar hero
  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    drawCutoutSprite(g, assets.hero, sim.bx, sim.by, 56, 56);
  }

  drawOutlinedText(g, 'WASD: STEER  •  CLICK / SPACE: DISPATCH PARCEL TO DROP PAD', CITY_W / 2, CITY_H - 18, 12, '#bae6fd');
}
