import { DOCK_X, DOCK_Y, DUCKY_H, DUCKY_W, type DuckyPondRescueSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { DuckyAssets } from './assets';

export function drawDuckyScene(
  g: CanvasRenderingContext2D,
  sim: DuckyPondRescueSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: DuckyAssets,
): void {
  drawWorldBackdrop(g, assets.world, DUCKY_W, DUCKY_H, 'rgba(7,89,133,0.45)', 'rgba(5,16,28,0.88)', 0, 0);

  // Center Sanctuary Dock Buoy
  g.fillStyle = 'rgba(34, 197, 94, 0.22)';
  g.beginPath(); g.arc(DOCK_X, DOCK_Y, 54 + Math.sin(nowMs * 0.005) * 4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#4ade80'; g.lineWidth = 3; g.stroke();
  drawCutoutSprite(g, assets.prop, DOCK_X, DOCK_Y, 64, 64);
  drawOutlinedText(g, 'DOCK', DOCK_X, DOCK_Y - 46, 12, '#86efac');

  // Tidal Wave Blast Ring
  if (sim.waveFxMs > 0) {
    const r = 40 + (1 - sim.waveFxMs / 340) * 180;
    g.strokeStyle = 'rgba(125, 211, 252, 0.85)';
    g.lineWidth = 5;
    g.beginPath(); g.arc(sim.rx, sim.ry, r, 0, Math.PI * 2); g.stroke();
  }

  // Wandering Ducklings
  for (const dk of sim.ducks) {
    if (dk.gold) {
      g.fillStyle = 'rgba(250,204,21,0.32)';
      g.beginPath(); g.arc(dk.x, dk.y, 26, 0, Math.PI * 2); g.fill();
    }
    drawCutoutSprite(g, assets.hero, dk.x, dk.y + Math.sin(nowMs * 0.006 + dk.id) * 3, 40, 40);
  }

  // Snapping Turtles
  for (const t of sim.turtles) {
    g.fillStyle = '#991b1b';
    g.beginPath(); g.arc(t.x, t.y, 18, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.stroke();
    drawOutlinedText(g, 'SNAP', t.x, t.y - 24, 10, '#fecaca');
  }

  // Rescue Raft (Towing Magnet Halo)
  g.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  g.lineWidth = 2;
  g.setLineDash([5, 5]);
  g.beginPath(); g.arc(sim.rx, sim.ry, 95, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);

  g.fillStyle = '#f59e0b';
  g.beginPath(); g.roundRect(sim.rx - 22, sim.ry - 14, 44, 28, 8); g.fill();
  g.strokeStyle = '#fef3c7'; g.lineWidth = 3; g.stroke();
  drawOutlinedText(g, 'RAFT', sim.rx, sim.ry, 11, '#ffffff');

  drawOutlinedText(g, 'WASD/DRAG: TOW DUCKLINGS TO DOCK  •  CLICK/SPACE: TIDAL WAVE SURGE', DUCKY_W * 0.5, DUCKY_H - 18, 13, '#bae6fd');
}
