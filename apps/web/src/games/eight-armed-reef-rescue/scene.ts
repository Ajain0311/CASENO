import { REEF_H, REEF_W, type EightArmedReefRescueSim } from '@caseno/shared/gaming';
import { drawCutoutSprite, drawOutlinedText, drawWorldBackdrop } from '../star-kit/canvas-fx';
import type { OctoAssets } from './assets';

export function drawOctoScene(
  g: CanvasRenderingContext2D,
  sim: EightArmedReefRescueSim,
  nowMs: number,
  _rm: boolean,
  _low: boolean,
  assets: OctoAssets,
): void {
  drawWorldBackdrop(g, assets.world, REEF_W, REEF_H, 'rgba(19,78,74,0.45)', 'rgba(5,16,24,0.88)', -(sim.scrollX * 0.25) % REEF_W * 0.05, 0);

  const sx = (wx: number) => wx - sim.scrollX;

  // Barnacle Anchors & Stretched Tentacle
  for (const a of sim.anchors) {
    const x = sx(a.x);
    if (x < -80 || x > REEF_W + 80) continue;
    const latched = sim.attachedId === a.id;
    if (latched) {
      g.strokeStyle = '#fb7185';
      g.lineWidth = 6;
      g.beginPath(); g.moveTo(x, a.y); g.lineTo(sx(sim.octoX), sim.octoY); g.stroke();
    }
    g.fillStyle = latched ? '#fde047' : '#fb7185';
    g.beginPath(); g.arc(x, a.y, latched ? 12 : 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
  }

  // Launch Trajectory Preview
  if (sim.attachedId !== null) {
    const spd = sim.tentacleOmega * sim.tentacleLen;
    const vx = Math.max(230, Math.cos(sim.tentacleAng) * spd * 1.15);
    const vy = Math.min(-165, -Math.sin(sim.tentacleAng) * spd * 1.1 - 110);
    g.fillStyle = 'rgba(165, 243, 252, 0.55)';
    for (let i = 1; i <= 6; i++) {
      const t = i * 0.1;
      g.beginPath();
      g.arc(sx(sim.octoX) + vx * t, sim.octoY + vy * t + 0.5 * 560 * t * t, 4.5 - i * 0.45, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Clownfish Cages
  for (const c of sim.cages) {
    if (c.freed) continue;
    const cx = sx(c.x);
    if (cx < -50 || cx > REEF_W + 50) continue;
    if (c.gold) {
      g.fillStyle = 'rgba(250,204,21,0.28)';
      g.beginPath(); g.arc(cx, c.y, 28, 0, Math.PI * 2); g.fill();
    }
    drawCutoutSprite(g, assets.prop, cx, c.y + Math.sin(nowMs * 0.005 + c.id) * 4, 48, 48);
  }

  // Moray Eels
  for (const e of sim.eels) {
    const ex = sx(e.x);
    if (ex < -50 || ex > REEF_W + 50) continue;
    g.fillStyle = '#dc2626';
    g.beginPath(); g.ellipse(ex, e.y, 24, 10, Math.sin(nowMs * 0.008 + e.id) * 0.2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fde047'; g.lineWidth = 2.5; g.stroke();
  }

  // Abyssal Spikes bottom border
  g.fillStyle = 'rgba(15, 23, 42, 0.8)';
  g.fillRect(0, REEF_H - 22, REEF_W, 22);

  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    drawCutoutSprite(g, assets.hero, sx(sim.octoX), sim.octoY, 64, 64, -sim.tentacleAng * 0.35);
  }

  drawOutlinedText(g, sim.attachedId !== null ? 'TAP / SPACE TO JET WHIP!' : 'TAP / SPACE TO LATCH BARNACLE!', REEF_W * 0.5, REEF_H - 24, 14, '#a5f3fc');
}
