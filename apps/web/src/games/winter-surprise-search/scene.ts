import {
  WINTER_H,
  WINTER_W,
  type WinterSurpriseSearchSim,
} from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { WinterAssets } from './assets';

const BELT_Y = [235, 345, 455] as const;

export function drawWinterScene(
  g: CanvasRenderingContext2D,
  sim: WinterSurpriseSearchSim,
  nowMs: number,
  _reducedMotion: boolean,
  _low: boolean,
  assets: WinterAssets,
): void {
  drawWorldBackdrop(g, assets.world, WINTER_W, WINTER_H, 'rgba(30,58,138,0.45)', 'rgba(8,14,32,0.9)', 0, 0);

  // Elf workshop overseer on left platform
  drawCutoutSprite(g, assets.hero, 54, 108, 72, 72);

  // 3 Conveyor Belts
  for (let b = 0; b < 3; b++) {
    const by = BELT_Y[b]!;
    const dir = b % 2 === 0 ? 1 : -1;
    g.fillStyle = '#1e293b';
    g.fillRect(0, by + 12, WINTER_W, 24);
    g.fillStyle = '#475569';
    g.fillRect(0, by + 12, WINTER_W, 5);
    // Animated chevrons
    const step = 48;
    const off = ((nowMs * 0.09 * dir) % step + step) % step;
    g.strokeStyle = dir > 0 ? '#60a5fa' : '#93c5fd';
    g.lineWidth = 2.5;
    for (let x = -step + off; x < WINTER_W + step; x += step) {
      g.beginPath();
      g.moveTo(x, by + 20);
      g.lineTo(x + dir * 9, by + 26);
      g.lineTo(x, by + 32);
      g.stroke();
    }
  }

  // Belt items (Gift Toy / Gold Chest / Red Snow-Bomb)
  for (const it of sim.items) {
    if (it.grabbed) continue;
    if (it.kind === 'bomb') {
      g.fillStyle = 'rgba(239, 68, 68, 0.25)';
      g.beginPath();
      g.arc(it.x, it.y, 28, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.arc(it.x, it.y, 18, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ef4444';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(it.x + 8, it.y - 20, 4 + Math.sin(nowMs * 0.03) * 2, 0, Math.PI * 2);
      g.fill();
      drawOutlinedText(g, 'BOMB!', it.x, it.y + 4, 10, '#fecaca');
    } else if (it.kind === 'gold') {
      g.fillStyle = 'rgba(250, 204, 21, 0.28)';
      g.beginPath();
      g.arc(it.x, it.y, 28, 0, Math.PI * 2);
      g.fill();
      drawCutoutSprite(g, assets.prop, it.x, it.y, 46, 46);
      g.strokeStyle = '#fde047';
      g.lineWidth = 2.5;
      g.strokeRect(it.x - 22, it.y - 22, 44, 44);
    } else {
      drawCutoutSprite(g, assets.prop, it.x, it.y, 42, 42);
    }
  }

  // Overhead Steel Gantry Rail
  g.fillStyle = '#334155';
  g.fillRect(40, 56, WINTER_W - 80, 14);
  g.strokeStyle = '#93c5fd';
  g.lineWidth = 2;
  g.strokeRect(40, 56, WINTER_W - 80, 14);

  // Motorized Trolley & Vertical Magnetic Cable
  g.fillStyle = '#3b82f6';
  g.beginPath();
  g.roundRect(sim.craneX - 24, 50, 48, 28, 6);
  g.fill();
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(sim.craneX, 76);
  g.lineTo(sim.craneX, sim.clawY);
  g.stroke();

  // Subtle vertical targeting guide
  if (sim.clawState === 'idle') {
    g.strokeStyle = 'rgba(147, 197, 253, 0.28)';
    g.lineWidth = 1.5;
    g.setLineDash([6, 6]);
    g.beginPath();
    g.moveTo(sim.craneX, sim.clawY);
    g.lineTo(sim.craneX, WINTER_H - 60);
    g.stroke();
    g.setLineDash([]);
  }

  // 3-Prong Mechanical Claw
  const spread = sim.holdingKind ? 12 : 20;
  g.strokeStyle = '#e2e8f0';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(sim.craneX, sim.clawY);
  g.lineTo(sim.craneX - spread, sim.clawY + 18);
  g.lineTo(sim.craneX - spread * 0.4, sim.clawY + 30);
  g.moveTo(sim.craneX, sim.clawY);
  g.lineTo(sim.craneX + spread, sim.clawY + 18);
  g.lineTo(sim.craneX + spread * 0.4, sim.clawY + 30);
  g.stroke();

  if (sim.holdingKind) {
    if (sim.holdingKind === 'bomb') {
      g.fillStyle = '#ef4444';
      g.beginPath();
      g.arc(sim.craneX, sim.clawY + 24, 14, 0, Math.PI * 2);
      g.fill();
    } else {
      drawCutoutSprite(g, assets.prop, sim.craneX, sim.clawY + 24, 34, 34);
    }
  }

  drawOutlinedText(g, 'AIM POINTER / A-D  •  CLICK / SPACE: DROP MAGNETIC CLAW', WINTER_W * 0.5, WINTER_H - 20, 13, '#bfdbfe');
}
