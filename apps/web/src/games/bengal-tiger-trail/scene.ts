import {
  TIGER_H,
  TIGER_W,
  type BengalTigerTrailSim,
} from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { TigerAssets } from './assets';

export interface TigerUiState {
  aimX: number;
  aimY: number;
}

export function drawTigerScene(
  g: CanvasRenderingContext2D,
  sim: BengalTigerTrailSim,
  ui: TigerUiState,
  nowMs: number,
  _reducedMotion: boolean,
  _low: boolean,
  assets: TigerAssets,
): void {
  drawWorldBackdrop(g, assets.world, TIGER_W, TIGER_H, 'rgba(6,44,24,0.48)', 'rgba(5,16,10,0.88)', 0, 0);

  // Sweeping Ranger Spotlights
  for (const l of sim.lights) {
    g.save();
    g.translate(l.x, l.y);
    g.rotate(l.angle);
    const beam = g.createRadialGradient(0, 0, 12, 0, 0, 260);
    beam.addColorStop(0, sim.isStealthed() ? 'rgba(250, 204, 21, 0.35)' : 'rgba(239, 68, 68, 0.45)');
    beam.addColorStop(1, 'rgba(239, 68, 68, 0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 260, -0.34, 0.34);
    g.closePath();
    g.fill();
    g.restore();

    // Spotlight tower hub
    g.fillStyle = '#1e293b';
    g.beginPath();
    g.arc(l.x, l.y, 14, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fbbf24';
    g.lineWidth = 2.5;
    g.stroke();
  }

  // Prey Targets (Drones & Golden Relics)
  for (const p of sim.preys) {
    if (!p.alive) continue;
    const bob = Math.sin(nowMs * 0.006 + p.id) * 4;
    if (p.kind === 'relic') {
      g.fillStyle = 'rgba(250, 204, 21, 0.25)';
      g.beginPath();
      g.arc(p.x, p.y + bob, 24, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#facc15';
      g.beginPath();
      g.moveTo(p.x, p.y + bob - 15);
      g.lineTo(p.x + 14, p.y + bob);
      g.lineTo(p.x, p.y + bob + 15);
      g.lineTo(p.x - 14, p.y + bob);
      g.closePath();
      g.fill();
      g.strokeStyle = '#fef08a';
      g.lineWidth = 2;
      g.stroke();
    } else {
      drawShadowEllipse(g, p.x, p.y + 18, 28, 10, 0.35);
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(p.x, p.y + bob, 16, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#e0f2fe';
      g.lineWidth = 2.5;
      g.stroke();
      g.fillStyle = '#090d16';
      g.fillRect(p.x - 6, p.y + bob - 3, 12, 6);
    }
  }

  // Dense Stealth Bushes
  for (const b of sim.bushes) {
    const inside = Math.hypot(sim.tx - b.x, sim.ty - b.y) <= b.r;
    g.fillStyle = inside ? 'rgba(34, 197, 94, 0.42)' : 'rgba(22, 101, 52, 0.65)';
    g.beginPath();
    g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = inside ? '#86efac' : '#22c55e';
    g.lineWidth = inside ? 3 : 2;
    g.setLineDash([6, 4]);
    g.stroke();
    g.setLineDash([]);
    if (inside) {
      drawOutlinedText(g, 'HIDDEN', b.x, b.y - b.r - 8, 11, '#86efac');
    }
  }

  // Aimed Pounce Reticle
  const pounceReady = sim.pounceCdMs <= 0;
  g.save();
  g.strokeStyle = pounceReady ? '#fb923c' : '#64748b';
  g.lineWidth = 1.8;
  g.setLineDash([5, 5]);
  g.beginPath();
  g.moveTo(sim.tx, sim.ty);
  g.lineTo(ui.aimX, ui.aimY);
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  g.arc(ui.aimX, ui.aimY, 14, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // Bengal Tiger Hero (Semi-transparent when in stealth foliage)
  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    g.save();
    g.globalAlpha = sim.isStealthed() && sim.pounceMs <= 0 ? 0.52 : 1;
    if (sim.pounceMs > 0) {
      g.strokeStyle = '#fb923c';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(sim.tx, sim.ty, 34, 0, Math.PI * 2);
      g.stroke();
    }
    drawCutoutSprite(g, assets.prop, sim.tx, sim.ty, 58, 58, Math.atan2(sim.tvy, sim.tvx) * 0.08);
    g.restore();
  }

  drawOutlinedText(g, 'WASD: CREEP  •  CLICK / SPACE: LUNGE POUNCE AT CURSOR', TIGER_W * 0.5, TIGER_H - 18, 13, '#fed7aa');
}
