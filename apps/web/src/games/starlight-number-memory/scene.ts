import { STARLIGHT_H, STARLIGHT_W, type StarlightNumberMemorySim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { BladeAssets } from './assets';

export interface BladeUiState { trail: Array<{ x: number; y: number }> }

export function drawBladeScene(
  g: CanvasRenderingContext2D,
  sim: StarlightNumberMemorySim,
  ui: BladeUiState,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: BladeAssets,
): void {
  drawWorldBackdrop(g, assets.world, STARLIGHT_W, STARLIGHT_H, 'rgba(76,29,149,0.45)', 'rgba(6,7,20,0.9)', 0, 0);

  if (sim.frenzyMs > 0) {
    g.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    g.lineWidth = 6;
    g.strokeRect(8, 8, STARLIGHT_W - 16, STARLIGHT_H - 16);
    drawOutlinedText(g, 'COMET FRENZY VOLLEY!', STARLIGHT_W * 0.5, 42, 16, '#fde047');
  }

  for (const o of sim.orbs) {
    if (!o.alive) continue;
    if (o.kind === 'bomb') {
      g.fillStyle = 'rgba(239,68,68,0.28)'; g.beginPath(); g.arc(o.x, o.y, 28, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1e293b'; g.beginPath(); g.arc(o.x, o.y, 20, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.stroke();
      drawOutlinedText(g, 'VOID!', o.x, o.y, 10, '#fecaca');
    } else if (o.kind === 'comet') {
      g.fillStyle = 'rgba(250,204,21,0.34)'; g.beginPath(); g.arc(o.x, o.y, 32, 0, Math.PI * 2); g.fill();
      drawCutoutSprite(g, assets.prop, o.x, o.y, 50, 50, nowMs * 0.004);
    } else {
      drawCutoutSprite(g, assets.prop, o.x, o.y, 44, 44, nowMs * 0.002 + o.id);
    }
  }

  // Luminous Blade Slash Ribbon
  if (ui.trail.length >= 2) {
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = '#67e8f9';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(ui.trail[0]!.x, ui.trail[0]!.y);
    for (let i = 1; i < ui.trail.length; i++) g.lineTo(ui.trail[i]!.x, ui.trail[i]!.y);
    g.stroke();
    g.restore();
  }

  drawCutoutSprite(g, assets.hero, sim.bladeX, sim.bladeY, 44, 44);
  drawOutlinedText(g, 'SWIPE CURSOR ORBS  •  CLICK / SPACE: WIDE CLEAVE  •  AVOID VOID BOMBS!', STARLIGHT_W * 0.5, STARLIGHT_H - 18, 13, '#e9d5ff');
}
