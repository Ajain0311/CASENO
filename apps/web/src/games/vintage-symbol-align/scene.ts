import { VSA_H, VSA_W, type VintageSymbolAlignSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { VintageAlignAssets } from './assets';

export function drawVintageAlignScene(
  g: CanvasRenderingContext2D,
  sim: VintageSymbolAlignSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: VintageAlignAssets,
): void {
  drawWorldBackdrop(g, assets.world, VSA_W, VSA_H, 'rgba(113,63,18,0.46)', 'rgba(20,12,4,0.88)', sim.scrollX * 0.25, 0);

  // Steam vent hazard floor
  g.save();
  g.fillStyle = '#451a03';
  g.fillRect(0, VSA_H - 26, VSA_W, 26);
  g.strokeStyle = '#f97316';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, VSA_H - 26); g.lineTo(VSA_W, VSA_H - 26); g.stroke();
  g.restore();

  g.save();
  g.translate(-sim.scrollX, 0);

  // Clockwork Cogs
  for (const r of sim.cogs) {
    const active = sim.attachedId === r.id;
    g.fillStyle = active ? '#facc15' : 'rgba(251,191,36,0.3)';
    g.strokeStyle = active ? '#ffffff' : '#fbbf24';
    g.lineWidth = active ? 3.5 : 2;
    g.beginPath(); g.arc(r.x, r.y, active ? 16 : 13, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  // Brass Pendulum Cable
  if (sim.attachedId !== null) {
    const anc = sim.cogs.find((a) => a.id === sim.attachedId);
    if (anc) {
      g.strokeStyle = '#fde047';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(anc.x, anc.y); g.lineTo(sim.px, sim.py); g.stroke();
    }
  }

  // Antique Bells & Chronometers
  for (const b of sim.bells) {
    if (b.taken) continue;
    const by = b.y + Math.sin(nowMs * 0.005 + b.id) * 5;
    g.save();
    g.fillStyle = b.gold ? 'rgba(250,204,21,0.28)' : 'rgba(56,189,248,0.26)';
    g.strokeStyle = b.gold ? '#fde047' : '#7dd3fc';
    g.lineWidth = 2;
    g.beginPath(); g.arc(b.x, by, b.gold ? 22 : 18, 0, Math.PI * 2); g.fill(); g.stroke();
    drawCutoutSprite(g, assets.prop, b.x, by, b.gold ? 38 : 32, b.gold ? 38 : 32);
    g.restore();
  }

  // Steam Saws
  for (const h of sim.pendules) {
    g.save();
    g.fillStyle = 'rgba(239,68,68,0.28)';
    g.strokeStyle = '#f87171';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(h.x, h.y, 19, 0, Math.PI * 2); g.fill(); g.stroke();
    drawOutlinedText(g, '⚙️', h.x, h.y + 6, 18, '#fed7aa');
    g.restore();
  }

  // Clocktower Swinger
  g.save();
  if (sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0) g.globalAlpha = 0.45;
  const tilt = sim.attachedId !== null ? sim.cableAng * 0.45 : Math.max(-0.5, Math.min(0.5, sim.pvy * 0.0012));
  drawCutoutSprite(g, assets.hero, sim.px, sim.py, 58, 58, tilt);
  g.restore();

  g.restore();

  drawOutlinedText(
    g,
    sim.attachedId !== null ? 'TAP / SPACE ON UPSWING TO VAULT!' : 'TAP / SPACE TO LATCH NEXT CLOCK COG!',
    VSA_W / 2,
    VSA_H - 36,
    13,
    sim.attachedId !== null ? '#fde047' : '#7dd3fc',
  );
}
