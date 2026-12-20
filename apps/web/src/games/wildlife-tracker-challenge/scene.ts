import { TRACKER_H, TRACKER_W, type WildlifeTrackerChallengeSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { TrackerAssets } from './assets';

export interface TrackerUiState { aimX: number; aimY: number }

export function drawTrackerScene(
  g: CanvasRenderingContext2D,
  sim: WildlifeTrackerChallengeSim,
  ui: TrackerUiState,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: TrackerAssets,
): void {
  drawWorldBackdrop(g, assets.world, TRACKER_W, TRACKER_H, 'rgba(6,78,59,0.45)', 'rgba(5,18,12,0.88)', 0, 0);

  // Subtle Grid
  g.strokeStyle = 'rgba(74, 222, 128, 0.1)';
  g.lineWidth = 1;
  for (let x = 80; x < TRACKER_W; x += 80) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, TRACKER_H); g.stroke(); }

  // Entities
  for (const e of sim.entities) {
    if (!e.alive) continue;
    if (e.kind === 'wildlife') {
      const pct = Math.min(1, e.scanMs / 420);
      drawCutoutSprite(g, assets.prop, e.x, e.y, 46, 46);
      if (pct > 0) {
        g.strokeStyle = '#4ade80';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(e.x, e.y, 32, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        g.stroke();
      }
    } else if (e.kind === 'thermal') {
      g.strokeStyle = '#fde047';
      g.lineWidth = 3;
      g.beginPath(); g.arc(e.x, e.y, 24 + Math.sin(nowMs * 0.008) * 3, 0, Math.PI * 2); g.stroke();
      drawOutlinedText(g, '⚡', e.x, e.y, 16, '#fef08a');
    } else {
      g.fillStyle = 'rgba(239,68,68,0.28)';
      g.beginPath(); g.arc(e.x, e.y, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e11d48';
      g.beginPath(); g.arc(e.x, e.y, 16, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fef08a'; g.lineWidth = 2.5; g.stroke();
      drawOutlinedText(g, 'POACHER', e.x, e.y - 26, 10, '#fecaca');
    }
  }

  // Tranquilizer Nets
  for (const n of sim.nets) {
    g.strokeStyle = '#22d3ee';
    g.lineWidth = 3;
    g.beginPath(); g.arc(n.x, n.y, 12, 0, Math.PI * 2); g.stroke();
  }

  // Drone Camera Scanner Field (95px)
  g.strokeStyle = sim.boostMs > 0 ? 'rgba(250,204,21,0.55)' : 'rgba(74,222,128,0.42)';
  g.lineWidth = 2;
  g.setLineDash([6, 6]);
  g.beginPath(); g.arc(sim.dx, sim.dy, 95, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);

  // Aim Line
  g.strokeStyle = 'rgba(34,211,238,0.3)';
  g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(sim.dx, sim.dy); g.lineTo(ui.aimX, ui.aimY); g.stroke();

  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    drawCutoutSprite(g, assets.hero, sim.dx, sim.dy, 58, 58, sim.dirX * 0.12);
  }

  drawOutlinedText(g, 'WASD/DRAG: FLY OVER TRACKS  •  CLICK/SPACE: FIRE TRANQUILIZER NET', TRACKER_W * 0.5, TRACKER_H - 18, 13, '#bbf7d0');
}
