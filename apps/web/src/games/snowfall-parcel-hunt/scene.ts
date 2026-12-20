import {
  SNOWFALL_H,
  SNOWFALL_W,
  type SnowfallParcelHuntSim,
} from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { SnowfallAssets } from './assets';

export function drawSnowfallScene(
  g: CanvasRenderingContext2D,
  sim: SnowfallParcelHuntSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: SnowfallAssets,
): void {
  drawWorldBackdrop(g, assets.world, SNOWFALL_W, SNOWFALL_H, 'rgba(12,74,110,0.45)', 'rgba(6,14,32,0.9)', 0, 0);

  // Falling snowflakes
  if (!low && !reducedMotion) {
    g.fillStyle = 'rgba(224, 242, 254, 0.55)';
    for (let i = 0; i < 36; i++) {
      const fx = ((i * 97 + nowMs * (0.04 + (i % 3) * 0.015)) % (SNOWFALL_W + 40)) - 20;
      const fy = ((i * 71 + nowMs * (0.06 + (i % 4) * 0.02)) % (SNOWFALL_H + 20)) - 10;
      g.beginPath();
      g.arc(fx, fy, 1.5 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
  }

  // Snowy village ground silhouette
  g.fillStyle = '#0f172a';
  g.fillRect(0, SNOWFALL_H - 92, SNOWFALL_W, 92);
  g.fillStyle = '#e0f2fe';
  g.fillRect(0, SNOWFALL_H - 94, SNOWFALL_W, 8);

  // Chimneys & Roofs
  for (const c of sim.chimneys) {
    if (c.x < -80 || c.x > SNOWFALL_W + 80) continue;
    // Cottage gable roof
    g.fillStyle = '#1e293b';
    g.beginPath();
    g.moveTo(c.x - 62, SNOWFALL_H - 86);
    g.lineTo(c.x, SNOWFALL_H - 134);
    g.lineTo(c.x + 62, SNOWFALL_H - 86);
    g.closePath();
    g.fill();
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 3;
    g.stroke();

    // Brick chimney shaft
    g.fillStyle = c.express ? '#f59e0b' : '#b91c1c';
    g.fillRect(c.x - c.width * 0.45, SNOWFALL_H - 140, c.width * 0.9, 54);
    g.fillStyle = c.delivered ? '#4ade80' : '#f8fafc';
    g.fillRect(c.x - c.width * 0.52, SNOWFALL_H - 148, c.width * 1.04, 10);

    if (c.express && !c.delivered) {
      g.fillStyle = 'rgba(250, 204, 21, 0.22)';
      g.fillRect(c.x - 24, SNOWFALL_H - 310, 48, 165);
      drawOutlinedText(g, 'EXPRESS 2x', c.x, SNOWFALL_H - 166, 12, '#fde047');
    }
  }

  // Trajectory ballistic preview arc from sleigh
  const relVx = sim.sleighVx * 0.45 + 65;
  const relVy = 140;
  g.fillStyle = 'rgba(186, 230, 253, 0.5)';
  for (let i = 1; i <= 7; i++) {
    const t = i * 0.1;
    const px = sim.sleighX + relVx * t;
    const py = sim.sleighY + 18 + relVy * t + 0.5 * 420 * t * t;
    if (py > SNOWFALL_H - 95) break;
    g.beginPath();
    g.arc(px, py, 3.8 - i * 0.3, 0, Math.PI * 2);
    g.fill();
  }

  // Dropped Parachute Parcels
  for (const p of sim.parcels) {
    if (!p.alive) continue;
    // Festive parachute canopy above parcel
    g.fillStyle = '#e11d48';
    g.beginPath();
    g.arc(p.x, p.y - 22, 18, Math.PI, 0);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(p.x - 16, p.y - 22);
    g.lineTo(p.x - 6, p.y);
    g.moveTo(p.x + 16, p.y - 22);
    g.lineTo(p.x + 6, p.y);
    g.stroke();
    drawCutoutSprite(g, assets.prop, p.x, p.y + 4, 34, 34);
  }

  // Rising Firework Rockets
  for (const f of sim.fireworks) {
    if (!f.alive) continue;
    g.save();
    g.translate(f.x, f.y);
    g.fillStyle = '#fb7185';
    g.beginPath();
    g.moveTo(0, -18);
    g.lineTo(-9, 8);
    g.lineTo(9, 8);
    g.closePath();
    g.fill();
    g.fillStyle = '#fde047';
    g.beginPath();
    g.arc(0, 12 + (nowMs % 100) * 0.08, 6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Sleigh Courier Hero
  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    // Sleigh runners underneath hero cutout
    g.strokeStyle = '#fbbf24';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(sim.sleighX - 32, sim.sleighY + 26);
    g.lineTo(sim.sleighX + 34, sim.sleighY + 26);
    g.quadraticCurveTo(sim.sleighX + 46, sim.sleighY + 26, sim.sleighX + 46, sim.sleighY + 12);
    g.stroke();
    drawCutoutSprite(g, assets.hero, sim.sleighX, sim.sleighY, 64, 64, sim.sleighVx * 0.0005);
  }

  drawOutlinedText(g, 'MOVE: STEER SLEIGH  •  CLICK / SPACE: DROP PARCEL', SNOWFALL_W * 0.5, SNOWFALL_H - 18, 13, '#bae6fd');
}
