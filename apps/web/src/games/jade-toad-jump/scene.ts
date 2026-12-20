import { TOAD_H, TOAD_W, type JadeToadJumpSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawLightShafts,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { ToadAssets } from './assets';

export interface ToadUiState {
  aiming: boolean;
  dragStartX: number;
  dragStartY: number;
  curX: number;
  curY: number;
}

export function computeLaunchVector(sim: JadeToadJumpSim, ui: ToadUiState): { qx: number; qy: number; vx: number; vy: number } {
  // Support both Angry-Birds pull-back (curX < startX) OR click-ahead tap (curX > toadX)!
  const pullDx = ui.dragStartX - ui.curX;
  const pullDy = ui.dragStartY - ui.curY;
  let powerX: number;
  let powerY: number;
  if (Math.hypot(pullDx, pullDy) > 18 && pullDx > 10) {
    powerX = Math.max(0, Math.min(300, Math.round((pullDx / 170) * 300)));
    powerY = Math.max(0, Math.min(300, Math.round((-pullDy / 150) * 300)));
  } else {
    // Forward click/tap shortcut: launch cleanly toward pointer!
    const dx = Math.max(50, ui.curX - sim.toadX);
    const dy = Math.max(60, sim.toadY - ui.curY + 120);
    powerX = Math.max(0, Math.min(300, Math.round((dx / 360) * 300)));
    powerY = Math.max(0, Math.min(300, Math.round((dy / 320) * 300)));
  }
  const vx = 140 + (powerX / 300) * 440;
  const vy = -(260 + (powerY / 300) * 460);
  return { qx: powerX, qy: powerY, vx, vy };
}

export function drawToadScene(
  g: CanvasRenderingContext2D,
  sim: JadeToadJumpSim,
  ui: ToadUiState,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: ToadAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    TOAD_W,
    TOAD_H,
    'rgba(8, 42, 32, 0.50)',
    'rgba(4, 18, 18, 0.90)',
    -((sim.scrollOffset * 0.2) % 60),
    0,
  );
  if (!low) drawLightShafts(g, TOAD_W, TOAD_H, t, 'rgba(52, 211, 153, 0.08)', 3);

  // Koi Water Strip along bottom
  g.save();
  const waterGrad = g.createLinearGradient(0, TOAD_H - 92, 0, TOAD_H);
  waterGrad.addColorStop(0, 'rgba(13, 148, 136, 0.32)');
  waterGrad.addColorStop(1, 'rgba(4, 47, 46, 0.92)');
  g.fillStyle = waterGrad;
  g.fillRect(0, TOAD_H - 92, TOAD_W, 92);
  g.strokeStyle = 'rgba(94, 234, 212, 0.45)';
  g.lineWidth = 2;
  g.beginPath();
  for (let x = 0; x <= TOAD_W; x += 24) {
    const wy = TOAD_H - 92 + Math.sin(t * 4 + x * 0.04) * 4;
    if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
  }
  g.stroke();
  g.restore();

  // Floating Lily Rafts & Spring Mushrooms
  for (const p of sim.platforms) {
    drawShadowEllipse(g, p.x, p.y + 16, p.width * 0.48, 8, 0.45);
    if (p.kind === 'mushroom') {
      g.save();
      g.fillStyle = '#fb7185';
      g.strokeStyle = '#fecdd3';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(p.x, p.y, p.width * 0.48, 18, 0, Math.PI, Math.PI * 2);
      g.fill();
      g.stroke();
      drawOutlinedText(g, 'SPRING!', p.x, p.y + 18, 10, '#fecdd3');
      g.restore();
    } else {
      drawCutoutSprite(g, assets.prop, p.x, p.y + Math.sin(t * 3 + p.id) * 2, p.width, 52, 0);
    }
  }

  // Dragonflies & Grapple Lanterns
  for (const f of sim.flies) {
    if (f.taken) continue;
    const fy = f.y + Math.sin(t * 6 + f.id) * 6;
    g.save();
    if (f.lantern) {
      g.fillStyle = 'rgba(251, 191, 36, 0.35)';
      g.beginPath();
      g.arc(f.x, fy, 24, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f59e0b';
      g.strokeStyle = '#fef08a';
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect(f.x - 10, fy - 14, 20, 26, 6);
      g.fill();
      g.stroke();
      drawOutlinedText(g, 'GRAPPLE', f.x, fy - 24, 9, '#fef08a');
    } else {
      g.fillStyle = 'rgba(167, 243, 208, 0.72)';
      const flap = Math.sin(t * 28 + f.id) * 6;
      g.beginPath();
      g.ellipse(f.x - 10, fy - 5 + flap * 0.3, 12, 4, -0.35, 0, Math.PI * 2);
      g.ellipse(f.x + 10, fy - 5 - flap * 0.3, 12, 4, 0.35, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(f.x, fy, 7, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Slingshot Trajectory Dotted Arc when aiming!
  if (sim.grounded && ui.aiming) {
    const { vx, vy } = computeLaunchVector(sim, ui);
    g.save();
    for (let step = 1; step <= 14; step += 1) {
      const ts = step * 0.055;
      const px = sim.toadX + vx * ts;
      const py = sim.toadY + vy * ts + 0.5 * 820 * ts * ts;
      if (py > TOAD_H) break;
      g.fillStyle = `rgba(110, 231, 183, ${0.9 - step * 0.05})`;
      g.beginPath();
      g.arc(px, py, 4.5 - step * 0.18, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Elastic Whip-Tongue!
  if (sim.tongueMs > 0) {
    g.save();
    g.strokeStyle = '#fb7185';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(sim.toadX + 12, sim.toadY - 6);
    g.lineTo(sim.tongueX, sim.tongueY);
    g.stroke();
    g.fillStyle = '#fecdd3';
    g.beginPath();
    g.arc(sim.tongueX, sim.tongueY, 8, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Jade Toad Hero
  const tilt = sim.grounded ? 0 : Math.max(-0.4, Math.min(0.4, sim.toadVy * 0.0007));
  drawCutoutSprite(g, assets.hero, sim.toadX, sim.toadY, 64, 64, tilt);
}
