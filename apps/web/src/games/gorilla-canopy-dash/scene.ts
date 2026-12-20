import {
  GORILLA_H,
  GORILLA_W,
  type GorillaCanopyDashSim,
} from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawLightShafts,
  drawOutlinedText,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { GorillaAssets } from './assets';

export function drawGorillaScene(
  g: CanvasRenderingContext2D,
  sim: GorillaCanopyDashSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: GorillaAssets,
): void {
  const parallax = -(sim.scrollX * 0.25) % GORILLA_W;
  drawWorldBackdrop(g, assets.world, GORILLA_W, GORILLA_H, 'rgba(6,78,59,0.42)', 'rgba(4,20,14,0.88)', parallax * 0.05, 0);
  if (!low && !reducedMotion) {
    drawLightShafts(g, GORILLA_W, GORILLA_H, nowMs * 0.001, 'rgba(134, 239, 172, 0.07)');
  }

  // Danger abyss mist along bottom 50px
  const mist = g.createLinearGradient(0, GORILLA_H - 70, 0, GORILLA_H);
  mist.addColorStop(0, 'rgba(5, 46, 22, 0)');
  mist.addColorStop(1, 'rgba(5, 46, 22, 0.88)');
  g.fillStyle = mist;
  g.fillRect(0, GORILLA_H - 70, GORILLA_W, 70);

  const sx = (wx: number) => wx - sim.scrollX;

  // Draw Hanging Vine Anchors
  for (const a of sim.anchors) {
    const x = sx(a.x);
    if (x < -80 || x > GORILLA_W + 80) continue;
    const isLatched = sim.attachedAnchorId === a.id;

    // Vine foliage cluster at top
    drawCutoutSprite(g, assets.prop, x, a.y - 12, 76, 56, Math.sin(nowMs * 0.003 + a.id) * 0.08);

    // Draw hanging idle vine OR taut latched vine to Kong
    g.strokeStyle = isLatched ? '#86efac' : '#22c55e';
    g.lineWidth = isLatched ? 5 : 3;
    g.beginPath();
    g.moveTo(x, a.y);
    if (isLatched) {
      g.lineTo(sx(sim.kongX), sim.kongY - 12);
    } else {
      const sway = Math.sin(nowMs * 0.003 + a.id) * 14;
      g.quadraticCurveTo(x + sway * 0.5, a.y + 65, x + sway, a.y + 130);
    }
    g.stroke();

    // Anchor bud indicator
    g.fillStyle = isLatched ? '#fef08a' : '#4ade80';
    g.beginPath();
    g.arc(x, a.y, isLatched ? 9 : 6, 0, Math.PI * 2);
    g.fill();
  }

  // Launch trajectory preview when latched
  if (sim.attachedAnchorId !== null) {
    const speed = sim.ropeOmega * sim.ropeLen;
    const vx = Math.max(230, Math.cos(sim.ropeAngle) * speed * 1.15);
    const vy = Math.min(-180, -Math.sin(sim.ropeAngle) * speed * 1.1 - 120);
    g.fillStyle = 'rgba(254, 240, 138, 0.55)';
    for (let i = 1; i <= 6; i++) {
      const t = i * 0.09;
      const px = sx(sim.kongX) + vx * t;
      const py = sim.kongY + vy * t + 0.5 * 860 * t * t;
      g.beginPath();
      g.arc(px, py, 4.5 - i * 0.45, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Fruits (Regular Bananas & Golden Trophy Bunches)
  for (const f of sim.fruits) {
    if (f.taken) continue;
    const fx = sx(f.x);
    if (fx < -40 || fx > GORILLA_W + 40) continue;
    const fy = f.y + Math.sin(nowMs * 0.005 + f.id) * 5;
    g.save();
    g.translate(fx, fy);
    g.fillStyle = f.golden ? '#f59e0b' : '#facc15';
    g.strokeStyle = f.golden ? '#fef08a' : '#854d0e';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(0, 0, f.golden ? 16 : 12, 0.3, Math.PI - 0.1);
    g.quadraticCurveTo(0, 6, Math.cos(0.3) * (f.golden ? 16 : 12), Math.sin(0.3) * (f.golden ? 16 : 12));
    g.fill();
    g.stroke();
    if (f.golden) {
      g.fillStyle = 'rgba(254, 240, 138, 0.35)';
      g.beginPath();
      g.arc(0, 0, 22, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Canopy Wasps
  for (const w of sim.wasps) {
    const wx = sx(w.x);
    if (wx < -50 || wx > GORILLA_W + 50) continue;
    const flap = Math.sin(nowMs * 0.04 + w.id) * 6;
    g.save();
    g.translate(wx, w.y);
    // Wings
    g.fillStyle = 'rgba(224, 242, 254, 0.72)';
    g.beginPath();
    g.ellipse(-6, -10 + flap, 10, 6, -0.4, 0, Math.PI * 2);
    g.ellipse(8, -10 - flap, 10, 6, 0.4, 0, Math.PI * 2);
    g.fill();
    // Striped thorax
    g.fillStyle = '#facc15';
    g.beginPath();
    g.ellipse(0, 0, 16, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#dc2626';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#090d16';
    g.fillRect(-5, -10, 4, 20);
    g.fillRect(3, -10, 4, 20);
    g.restore();
  }

  // Gorilla Hero
  const blink = sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0;
  if (!blink) {
    const kx = sx(sim.kongX);
    const rot = sim.attachedAnchorId !== null ? -sim.ropeAngle * 0.45 : Math.max(-0.5, Math.min(0.5, sim.kongVy * 0.0008));
    drawCutoutSprite(g, assets.hero, kx, sim.kongY, 74, 74, rot);
  }

  // Bottom Control Hint Badge
  drawOutlinedText(
    g,
    sim.attachedAnchorId !== null ? 'TAP / SPACE TO FLING!' : 'TAP / SPACE TO GRAB VINE!',
    GORILLA_W * 0.5,
    GORILLA_H - 22,
    14,
    '#dcfce7',
  );
}
