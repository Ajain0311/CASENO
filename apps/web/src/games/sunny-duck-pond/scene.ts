import { SUNNY_H, SUNNY_W, type SunnyDuckPondSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { SunnyAssets } from './assets';

const CANNON_X = SUNNY_W / 2;
const CANNON_Y = 74;

export function drawSunnyScene(
  g: CanvasRenderingContext2D,
  sim: SunnyDuckPondSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: SunnyAssets,
): void {
  drawWorldBackdrop(g, assets.world, SUNNY_W, SUNNY_H, 'rgba(120,53,15,0.42)', 'rgba(8,14,24,0.88)', 0, 0);

  // Dotted Ballistic Water-Ricochet Preview
  const vx = Math.cos(sim.aimAngle) * 560, vy = Math.sin(sim.aimAngle) * 560;
  g.fillStyle = 'rgba(254, 240, 138, 0.52)';
  for (let i = 1; i <= 8; i++) {
    const t = i * 0.065;
    let px = CANNON_X + vx * t;
    if (px < 24) px = 48 - px;
    if (px > SUNNY_W - 24) px = (SUNNY_W - 24) * 2 - px;
    const py = CANNON_Y + vy * t + 0.5 * 410 * t * t;
    g.beginPath(); g.arc(px, py, 4.2 - i * 0.35, 0, Math.PI * 2); g.fill();
  }

  // Water Cannon Pier Mount
  g.save();
  g.translate(CANNON_X, CANNON_Y);
  g.rotate(sim.aimAngle);
  g.fillStyle = '#f59e0b';
  g.beginPath(); g.roundRect(0, -11, 42, 22, 6); g.fill();
  g.strokeStyle = '#fef3c7'; g.lineWidth = 2.5; g.stroke();
  g.restore();
  g.fillStyle = '#1e293b';
  g.beginPath(); g.arc(CANNON_X, CANNON_Y, 22, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#facc15'; g.lineWidth = 3; g.stroke();

  // Pond Targets (Lotus Bumpers / Ducks / Gold Koi / Patrolling Bullfrogs)
  for (const t of sim.targets) {
    if (!t.alive) continue;
    if (t.kind === 'lotus') {
      g.fillStyle = '#16a34a';
      g.beginPath(); g.arc(t.x, t.y, t.r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#86efac'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#f472b6';
      g.beginPath(); g.arc(t.x, t.y, 8, 0, Math.PI * 2); g.fill();
    } else if (t.kind === 'frog') {
      g.fillStyle = 'rgba(239,68,68,0.26)';
      g.beginPath(); g.arc(t.x, t.y, t.r + 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#dc2626';
      g.beginPath(); g.arc(t.x, t.y, t.r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fef08a'; g.lineWidth = 2.5; g.stroke();
      drawOutlinedText(g, 'FROG!', t.x, t.y, 11, '#fecaca');
    } else {
      if (t.kind === 'koi') {
        g.fillStyle = 'rgba(250,204,21,0.3)';
        g.beginPath(); g.arc(t.x, t.y, t.r + 8, 0, Math.PI * 2); g.fill();
      }
      drawCutoutSprite(g, t.kind === 'koi' ? assets.prop : assets.hero, t.x, t.y + Math.sin(nowMs * 0.005 + t.id) * 3, 44, 44);
    }
  }

  // Flying Golden Floats
  for (const f of sim.floats) {
    if (!f.alive) continue;
    g.fillStyle = '#facc15';
    g.beginPath(); g.arc(f.x, f.y, 12, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.stroke();
  }

  drawOutlinedText(g, 'MOVE POINTER: AIM RICOCHET  •  CLICK / SPACE: FIRE GOLD FLOAT', SUNNY_W * 0.5, SUNNY_H - 18, 13, '#fef08a');
}
