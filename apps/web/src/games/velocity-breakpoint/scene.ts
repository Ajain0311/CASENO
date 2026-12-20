import { ORBIT_CX, ORBIT_CY, VELOCITY_H, VELOCITY_W, type VelocityBreakpointSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { VelocityAssets } from './assets';

export function drawVelocityScene(
  g: CanvasRenderingContext2D,
  sim: VelocityBreakpointSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: VelocityAssets,
): void {
  drawWorldBackdrop(g, assets.world, VELOCITY_W, VELOCITY_H, 'rgba(30,27,75,0.52)', 'rgba(6,7,20,0.9)', 0, 0);

  // Dual Concentric Orbital Rails
  for (const r of [115, 215]) {
    g.strokeStyle = r === 215 && sim.thrusting ? 'rgba(56, 189, 248, 0.7)' : 'rgba(129, 140, 248, 0.35)';
    g.lineWidth = r === 215 && sim.thrusting ? 4 : 2.5;
    g.beginPath(); g.arc(ORBIT_CX, ORBIT_CY, r, 0, Math.PI * 2); g.stroke();
  }

  // Central Star Reactor Turbine
  drawCutoutSprite(g, assets.prop, ORBIT_CX, ORBIT_CY, 108, 108, nowMs * 0.0012);
  drawOutlinedText(g, `${sim.stage}x`, ORBIT_CX, ORBIT_CY, 20, '#fef08a');

  // Orbital Gates, Asteroids & Coolant Orbs
  for (const it of sim.items) {
    if (it.taken) continue;
    const x = ORBIT_CX + Math.cos(it.angle) * it.radius;
    const y = ORBIT_CY + Math.sin(it.angle) * it.radius;
    if (it.kind === 'gate') {
      g.save();
      g.translate(x, y);
      g.rotate(it.angle);
      g.fillStyle = '#38bdf8';
      g.beginPath(); g.roundRect(-8, -24, 16, 48, 5); g.fill();
      g.strokeStyle = '#fef08a'; g.lineWidth = 2.5; g.stroke();
      g.restore();
    } else if (it.kind === 'coolant') {
      g.fillStyle = '#4ade80';
      g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
    } else {
      g.fillStyle = '#991b1b';
      g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#f87171'; g.lineWidth = 3; g.stroke();
    }
  }

  // Plasma Vent Pulse Arc
  if (sim.ventFxMs > 0) {
    g.strokeStyle = 'rgba(103, 232, 249, 0.85)';
    g.lineWidth = 5;
    g.beginPath(); g.arc(ORBIT_CX, ORBIT_CY, sim.shuttleR, sim.shuttleAngle - 0.7, sim.shuttleAngle + 0.7); g.stroke();
  }

  // Rocket Shuttle along Orbit
  const sx = ORBIT_CX + Math.cos(sim.shuttleAngle) * sim.shuttleR;
  const sy = ORBIT_CY + Math.sin(sim.shuttleAngle) * sim.shuttleR;
  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    drawCutoutSprite(g, assets.hero, sx, sy, 48, 48, sim.shuttleAngle + Math.PI);
  }

  drawOutlinedText(g, 'HOLD MOUSE / SPACE: OUTER RAIL  •  RELEASE: INNER RAIL  •  W / E / ENTER: PLASMA VENT', VELOCITY_W * 0.5, VELOCITY_H - 18, 12, '#c7d2fe');
}
