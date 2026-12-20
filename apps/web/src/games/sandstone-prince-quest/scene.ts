import { SAND_H, SAND_W, type SandstonePrinceQuestSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { SandstoneAssets } from './assets';

export function drawSandstoneScene(
  g: CanvasRenderingContext2D,
  sim: SandstonePrinceQuestSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: SandstoneAssets,
): void {
  drawWorldBackdrop(g, assets.world, SAND_W, SAND_H, 'rgba(124,45,18,0.48)', 'rgba(26,10,4,0.9)', -(sim.scrollX * 0.15) % 240, 0);

  const cam = sim.scrollX;

  // Spike pit floor danger
  const floorG = g.createLinearGradient(0, SAND_H - 42, 0, SAND_H);
  floorG.addColorStop(0, 'rgba(225,29,72,0)');
  floorG.addColorStop(1, 'rgba(225,29,72,0.55)');
  g.fillStyle = floorG;
  g.fillRect(0, SAND_H - 42, SAND_W, 42);
  g.fillStyle = '#fb7185';
  for (let x = -(cam % 28); x < SAND_W + 28; x += 28) {
    g.beginPath(); g.moveTo(x, SAND_H); g.lineTo(x + 14, SAND_H - 18); g.lineTo(x + 28, SAND_H); g.fill();
  }

  // Anchors (Gold Sandstone Rings)
  for (const a of sim.anchors) {
    const sx = a.x - cam;
    if (sx < -60 || sx > SAND_W + 60) continue;
    const isLatched = sim.attachedId === a.id;
    g.strokeStyle = isLatched ? '#fde047' : '#fb923c';
    g.lineWidth = isLatched ? 4.5 : 3;
    g.beginPath(); g.arc(sx, a.y, 13, 0, Math.PI * 2); g.stroke();
    g.fillStyle = isLatched ? '#facc15' : 'rgba(251,146,60,0.3)';
    g.fill();
  }

  // Silk grapple sash
  if (sim.attachedId !== null) {
    const anc = sim.anchors.find((a) => a.id === sim.attachedId);
    if (anc) {
      g.save();
      g.strokeStyle = '#fde047';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(anc.x - cam, anc.y);
      g.lineTo(sim.px - cam, sim.py);
      g.stroke();
      g.restore();
    }
  }

  // Palace Rubies & Crown Chests
  for (const r of sim.rubies) {
    if (r.taken) continue;
    const sx = r.x - cam;
    if (sx < -50 || sx > SAND_W + 50) continue;
    const bob = Math.sin(nowMs * 0.006 + r.id) * 5;
    g.save();
    g.translate(sx, r.y + bob);
    if (r.gold) {
      drawCutoutSprite(g, assets.prop, 0, 0, 44, 44);
      g.strokeStyle = '#facc15'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 24, 0, Math.PI * 2); g.stroke();
    } else {
      g.fillStyle = '#f43f5e'; g.strokeStyle = '#fda4af'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -14); g.lineTo(12, 0); g.lineTo(0, 14); g.lineTo(-12, 0); g.closePath();
      g.fill(); g.stroke();
    }
    g.restore();
  }

  // Desert Scorpions
  for (const sc of sim.scorpions) {
    const sx = sc.x - cam;
    if (sx < -50 || sx > SAND_W + 50) continue;
    g.save();
    g.fillStyle = 'rgba(239,68,68,0.28)';
    g.beginPath(); g.arc(sx, sc.y, 24, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#991b1b'; g.strokeStyle = '#fca5a5'; g.lineWidth = 2;
    g.beginPath(); g.arc(sx, sc.y, 16, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fef08a';
    g.font = '700 15px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('🦂', sx, sc.y + 5);
    g.restore();
  }

  // Prince character
  const px = sim.px - cam;
  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    drawCutoutSprite(g, assets.hero, px, sim.py, 58, 58, sim.attachedId !== null ? -sim.sashAng * 0.45 : sim.pvy * 0.0008);
  }

  drawOutlinedText(
    g,
    sim.attachedId !== null ? 'TAP / SPACE TO VAULT!' : 'TAP / SPACE TO GRAPPLE NEXT RING!',
    SAND_W / 2,
    SAND_H - 26,
    13,
    sim.attachedId !== null ? '#fde047' : '#fed7aa',
  );
}
