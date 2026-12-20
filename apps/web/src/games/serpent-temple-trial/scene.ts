import { SERPENT_H, SERPENT_W, type SerpentTempleTrialSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { SerpentAssets } from './assets';

export function drawSerpentScene(
  g: CanvasRenderingContext2D,
  sim: SerpentTempleTrialSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: SerpentAssets,
): void {
  drawWorldBackdrop(g, assets.world, SERPENT_W, SERPENT_H, 'rgba(6,78,59,0.5)', 'rgba(2,18,13,0.9)', 0, 0);

  // Subtle temple mosaic border
  g.strokeStyle = 'rgba(52, 211, 153, 0.35)';
  g.lineWidth = 4;
  g.strokeRect(20, 20, SERPENT_W - 40, SERPENT_H - 40);

  // Lotus Gems
  for (const gem of sim.gems) {
    if (gem.taken) continue;
    const pulse = 1 + Math.sin(nowMs * 0.008 + gem.id) * 0.14;
    g.save();
    g.translate(gem.x, gem.y);
    g.scale(pulse, pulse);
    g.fillStyle = gem.gold ? 'rgba(250,204,21,0.28)' : 'rgba(52,211,153,0.28)';
    g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill();
    g.fillStyle = gem.gold ? '#facc15' : '#34d399';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -13); g.lineTo(11, 0); g.lineTo(0, 13); g.lineTo(-11, 0); g.closePath();
    g.fill(); g.stroke();
    g.restore();
  }

  // Stone Trap Idols
  for (const id of sim.idols) {
    if (!id.alive) continue;
    g.save();
    const shatterReady = sim.dashMs > 0;
    g.fillStyle = shatterReady ? 'rgba(250,204,21,0.26)' : 'rgba(225,29,72,0.26)';
    g.beginPath(); g.arc(id.x, id.y, 28, 0, Math.PI * 2); g.fill();
    drawCutoutSprite(g, assets.prop, id.x, id.y, 50, 50);
    if (shatterReady) {
      g.strokeStyle = '#facc15'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(id.x, id.y, 28, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }

  // Serpent body tail -> head
  for (let i = sim.segments.length - 1; i >= 1; i--) {
    const seg = sim.segments[i]!;
    const r = Math.max(8, 20 - i * 0.55);
    g.fillStyle = sim.dashMs > 0 ? (i % 2 === 0 ? '#facc15' : '#fde047') : (i % 2 === 0 ? '#10b981' : '#059669');
    g.beginPath(); g.arc(seg.x, seg.y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.5; g.stroke();
  }

  // Serpent head
  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    g.save();
    if (sim.dashMs > 0) {
      g.strokeStyle = '#facc15'; g.lineWidth = 4;
      g.beginPath(); g.arc(sim.hx, sim.hy, 32, 0, Math.PI * 2); g.stroke();
    }
    drawCutoutSprite(g, assets.hero, sim.hx, sim.hy, 56, 56, sim.angle * 0.2);
    g.restore();
  }

  const dashText = sim.dashMs > 0 ? 'VENOM DASH ACTIVE!' : sim.dashCdMs <= 0 ? 'VENOM DASH READY (CLICK / SPACE)' : `RECHARGING ${(sim.dashCdMs / 1000).toFixed(1)}s`;
  drawOutlinedText(g, dashText, SERPENT_W / 2, SERPENT_H - 20, 12, sim.dashCdMs <= 0 ? '#a7f3d0' : '#facc15');
}
