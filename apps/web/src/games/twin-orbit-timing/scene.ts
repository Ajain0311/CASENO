import { INNER_RING, OUTER_RING, TWIN_CX, TWIN_CY, TWIN_H, TWIN_W, type TwinOrbitTimingSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { TwinAssets } from './assets';

export function drawTwinScene(
  g: CanvasRenderingContext2D,
  sim: TwinOrbitTimingSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: TwinAssets,
): void {
  drawWorldBackdrop(g, assets.world, TWIN_W, TWIN_H, 'rgba(12,74,110,0.48)', 'rgba(6,8,20,0.9)', 0, 0);

  for (const r of [INNER_RING, OUTER_RING]) {
    const active = (r === OUTER_RING) === sim.outerRail;
    g.strokeStyle = active ? '#38bdf8' : 'rgba(148, 163, 184, 0.35)';
    g.lineWidth = active ? 4 : 2.5;
    g.beginPath(); g.arc(TWIN_CX, TWIN_CY, r, 0, Math.PI * 2); g.stroke();
  }

  drawCutoutSprite(g, assets.prop, TWIN_CX, TWIN_CY, 112, 112, nowMs * 0.0008);
  drawOutlinedText(g, `${sim.stage}x`, TWIN_CX, TWIN_CY, 20, '#fef08a');

  for (const n of sim.nodes) {
    if (n.taken) continue;
    const x = TWIN_CX + Math.cos(n.angle) * n.radius, y = TWIN_CY + Math.sin(n.angle) * n.radius;
    if (n.kind === 'dock') {
      g.save(); g.translate(x, y); g.rotate(n.angle);
      g.fillStyle = '#38bdf8'; g.beginPath(); g.roundRect(-8, -22, 16, 44, 5); g.fill();
      g.strokeStyle = '#fef08a'; g.lineWidth = 2.5; g.stroke(); g.restore();
    } else if (n.kind === 'cryo') {
      g.fillStyle = '#4ade80'; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
    } else {
      g.fillStyle = '#dc2626'; g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fef08a'; g.lineWidth = 3; g.stroke();
    }
  }

  if (sim.shatterFxMs > 0) {
    g.strokeStyle = 'rgba(103, 232, 249, 0.85)'; g.lineWidth = 5;
    g.beginPath(); g.arc(TWIN_CX, TWIN_CY, sim.probeR, sim.probeAngle - 0.85, sim.probeAngle + 0.85); g.stroke();
  }

  const px = TWIN_CX + Math.cos(sim.probeAngle) * sim.probeR;
  const py = TWIN_CY + Math.sin(sim.probeAngle) * sim.probeR;
  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    drawCutoutSprite(g, assets.hero, px, py, 50, 50, sim.probeAngle + (sim.outerRail ? -Math.PI / 2 : Math.PI / 2));
  }

  drawOutlinedText(g, 'HOLD SPACE/MOUSE: COUNTER-CLOCKWISE OUTER RING  •  RELEASE: INNER  •  W/E: SHATTER', TWIN_W * 0.5, TWIN_H - 18, 12, '#bae6fd');
}
