import { SPRING_H, SPRING_W, type SpringRabbitMatchSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { SpringRabbitAssets } from './assets';

export function drawSpringRabbitScene(
  g: CanvasRenderingContext2D,
  sim: SpringRabbitMatchSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: SpringRabbitAssets,
): void {
  drawWorldBackdrop(g, assets.world, SPRING_W, SPRING_H, 'rgba(20,83,45,0.44)', 'rgba(6,24,14,0.86)', sim.scrollX * 0.25, 0);

  // Meadow bramble pit along bottom
  g.save();
  g.fillStyle = '#450a0a';
  g.fillRect(0, SPRING_H - 26, SPRING_W, 26);
  g.strokeStyle = '#ef4444';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, SPRING_H - 26); g.lineTo(SPRING_W, SPRING_H - 26); g.stroke();
  g.restore();

  g.save();
  g.translate(-sim.scrollX, 0);

  // Meadow Anchor Rings
  for (const r of sim.rings) {
    const active = sim.attachedId === r.id;
    g.fillStyle = active ? '#facc15' : 'rgba(244,114,182,0.32)';
    g.strokeStyle = active ? '#ffffff' : '#f472b6';
    g.lineWidth = active ? 3.5 : 2;
    g.beginPath(); g.arc(r.x, r.y, active ? 16 : 13, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  // Silk Blossom Sash Cord
  if (sim.attachedId !== null) {
    const anc = sim.rings.find((a) => a.id === sim.attachedId);
    if (anc) {
      g.strokeStyle = '#f9a8d4';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(anc.x, anc.y); g.lineTo(sim.px, sim.py); g.stroke();
    }
  }

  // Blooms & Gold Carrots
  for (const b of sim.blooms) {
    if (b.taken) continue;
    const by = b.y + Math.sin(nowMs * 0.005 + b.id) * 5;
    g.save();
    g.fillStyle = b.gold ? 'rgba(250,204,21,0.28)' : 'rgba(244,114,182,0.26)';
    g.strokeStyle = b.gold ? '#fde047' : '#f9a8d4';
    g.lineWidth = 2;
    g.beginPath(); g.arc(b.x, by, b.gold ? 22 : 18, 0, Math.PI * 2); g.fill(); g.stroke();
    drawCutoutSprite(g, assets.prop, b.x, by, b.gold ? 38 : 32, b.gold ? 38 : 32);
    g.restore();
  }

  // Meadow Hornets
  for (const h of sim.hornets) {
    g.save();
    g.fillStyle = 'rgba(239,68,68,0.28)';
    g.strokeStyle = '#fb7185';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(h.x, h.y, 19, 0, Math.PI * 2); g.fill(); g.stroke();
    drawOutlinedText(g, '🐝', h.x, h.y + 6, 18, '#fef08a');
    g.restore();
  }

  // Vaulting Hare
  g.save();
  if (sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0) g.globalAlpha = 0.45;
  const tilt = sim.attachedId !== null ? sim.sashAng * 0.45 : Math.max(-0.5, Math.min(0.5, sim.pvy * 0.0012));
  drawCutoutSprite(g, assets.hero, sim.px, sim.py, 58, 58, tilt);
  g.restore();

  g.restore();

  drawOutlinedText(
    g,
    sim.attachedId !== null ? 'TAP / SPACE ON UPSWING TO VAULT!' : 'TAP / SPACE TO LATCH NEXT BLOSSOM RING!',
    SPRING_W / 2,
    SPRING_H - 36,
    13,
    sim.attachedId !== null ? '#fde047' : '#86efac',
  );
}
