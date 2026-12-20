import { BBF_H, BBF_W, type BoneBeatFestivalSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { BoneBeatAssets } from './assets';

export function drawBoneBeatScene(
  g: CanvasRenderingContext2D,
  sim: BoneBeatFestivalSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: BoneBeatAssets,
): void {
  drawWorldBackdrop(g, assets.world, BBF_W, BBF_H, 'rgba(88,28,135,0.46)', 'rgba(12,4,22,0.88)', sim.scrollX * 0.25, 0);

  // Bone spikes pit floor
  g.save();
  g.fillStyle = '#3b0764';
  g.fillRect(0, BBF_H - 26, BBF_W, 26);
  g.strokeStyle = '#f43f5e';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, BBF_H - 26); g.lineTo(BBF_W, BBF_H - 26); g.stroke();
  g.restore();

  g.save();
  g.translate(-sim.scrollX, 0);

  // Marigold Candle Rings
  for (const r of sim.candles) {
    const active = sim.attachedId === r.id;
    g.fillStyle = active ? '#fbbf24' : 'rgba(244,114,182,0.3)';
    g.strokeStyle = active ? '#ffffff' : '#f472b6';
    g.lineWidth = active ? 3.5 : 2;
    g.beginPath(); g.arc(r.x, r.y, active ? 16 : 13, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  // Marigold Ribbon Cord
  if (sim.attachedId !== null) {
    const anc = sim.candles.find((a) => a.id === sim.attachedId);
    if (anc) {
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(anc.x, anc.y); g.lineTo(sim.px, sim.py); g.stroke();
    }
  }

  // Sugar Skulls
  for (const s of sim.skulls) {
    if (s.taken) continue;
    const sy = s.y + Math.sin(nowMs * 0.005 + s.id) * 5;
    g.save();
    g.fillStyle = s.gold ? 'rgba(250,204,21,0.28)' : 'rgba(244,114,182,0.26)';
    g.strokeStyle = s.gold ? '#fde047' : '#f9a8d4';
    g.lineWidth = 2;
    g.beginPath(); g.arc(s.x, sy, s.gold ? 22 : 18, 0, Math.PI * 2); g.fill(); g.stroke();
    drawCutoutSprite(g, assets.prop, s.x, sy, s.gold ? 38 : 32, s.gold ? 38 : 32);
    g.restore();
  }

  // Calavera Drones
  for (const h of sim.drones) {
    g.save();
    g.fillStyle = 'rgba(239,68,68,0.28)';
    g.strokeStyle = '#f87171';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(h.x, h.y, 19, 0, Math.PI * 2); g.fill(); g.stroke();
    drawOutlinedText(g, '💀', h.x, h.y + 6, 18, '#fef08a');
    g.restore();
  }

  // Plaza Acrobat
  g.save();
  if (sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0) g.globalAlpha = 0.45;
  const tilt = sim.attachedId !== null ? sim.ribbonAng * 0.45 : Math.max(-0.5, Math.min(0.5, sim.pvy * 0.0012));
  drawCutoutSprite(g, assets.hero, sim.px, sim.py, 58, 58, tilt);
  g.restore();

  g.restore();

  drawOutlinedText(
    g,
    sim.attachedId !== null ? 'TAP / SPACE ON UPSWING TO VAULT!' : 'TAP / SPACE TO LATCH NEXT CANDLE RING!',
    BBF_W / 2,
    BBF_H - 36,
    13,
    sim.attachedId !== null ? '#fde047' : '#f9a8d4',
  );
}
