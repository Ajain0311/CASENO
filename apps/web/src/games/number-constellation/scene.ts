import { CONSTELL_H, CONSTELL_W, type NumberConstellationSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { ConstellAssets } from './assets';

export function drawConstellScene(
  g: CanvasRenderingContext2D,
  sim: NumberConstellationSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: ConstellAssets,
): void {
  drawWorldBackdrop(g, assets.world, CONSTELL_W, CONSTELL_H, 'rgba(30,27,75,0.48)', 'rgba(6,8,20,0.9)', 0, 0);

  // Astral Constellation Tether Lines connecting collected trailPts -> player
  if (sim.trailPts.length > 0) {
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(sim.trailPts[0]!.x, sim.trailPts[0]!.y);
    for (let i = 1; i < sim.trailPts.length; i++) g.lineTo(sim.trailPts[i]!.x, sim.trailPts[i]!.y);
    g.lineTo(sim.px, sim.py);
    g.stroke();
  }

  if (sim.pulsarFxMs > 0) {
    const r = 40 + (1 - sim.pulsarFxMs / 340) * 180;
    g.strokeStyle = 'rgba(129, 140, 248, 0.85)'; g.lineWidth = 5;
    g.beginPath(); g.arc(sim.px, sim.py, r, 0, Math.PI * 2); g.stroke();
  }

  // Stars
  for (const s of sim.stars) {
    if (s.gold) {
      g.fillStyle = 'rgba(250,204,21,0.28)'; g.beginPath(); g.arc(s.x, s.y, 26, 0, Math.PI * 2); g.fill();
    }
    drawCutoutSprite(g, assets.prop, s.x, s.y + Math.sin(nowMs * 0.005 + s.id) * 3, 44, 44);
  }

  // Meteors
  for (const m of sim.meteors) {
    g.fillStyle = '#991b1b'; g.beginPath(); g.arc(m.x, m.y, 17, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#f87171'; g.lineWidth = 3; g.stroke();
  }

  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    drawCutoutSprite(g, assets.hero, sim.px, sim.py, 56, 56, sim.dirX * 0.14);
  }

  drawOutlinedText(g, `WEAVE ${3 - sim.trailPts.length} MORE STARS FOR TRIANGLE SUPERNOVA  •  CLICK/SPACE: PULSAR WIPE`, CONSTELL_W * 0.5, CONSTELL_H - 18, 12, '#c7d2fe');
}
