import { TOAD_H, TOAD_W, type JadeToadJumpSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { ToadAssets } from './assets';

const ROW_Y = [374, 272, 178, 96] as const;

export function hitTestToad(x: number, y: number): number | null {
  // Top sky dragonfly zone triggers tongue snatch!
  if (y < 140) return 4;
  // Bottom-right Tongue button or Double-Hop button
  if (y >= 468) {
    if (x >= 205) return 4; // Tongue snatch
    return 3; // Double hop
  }
  return Math.max(0, Math.min(2, Math.floor((x - 20) / 120)));
}

export function drawToadScene(
  g: CanvasRenderingContext2D,
  sim: JadeToadJumpSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: ToadAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    TOAD_W,
    TOAD_H,
    'rgba(10, 48, 34, 0.50)',
    'rgba(4, 24, 20, 0.88)',
    Math.sin(t * 0.3) * 10,
    0,
  );

  // Subtle water caustic bands
  if (!low && !reducedMotion) {
    g.save();
    g.strokeStyle = 'rgba(167, 243, 208, 0.14)';
    g.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const y = (i * 88 + t * 22) % 480;
      g.beginPath();
      g.ellipse(200 + Math.sin(t + i) * 40, y, 110, 14, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }

  // Draw Pond Rows from back (3) to front (0)
  for (let r = Math.min(3, sim.rows.length - 1); r >= 0; r -= 1) {
    const row = sim.rows[r]!;
    const y = ROW_Y[r]!;
    const rowScale = r === 0 ? 1 : r === 1 ? 0.86 : r === 2 ? 0.72 : 0.58;

    for (let lane = 0; lane < 3; lane += 1) {
      const x = 80 + lane * 120;
      const isCurrentPad = r === 0 && lane === sim.lane && sim.airMs === 0;
      const sinkDip = isCurrentPad ? sim.padSink * 14 : 0;

      // Water ripple
      if (!low) {
        g.save();
        g.strokeStyle = 'rgba(167, 243, 208, 0.32)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(
          x,
          y + 18 * rowScale,
          (42 + Math.sin(t * 3 + lane + r) * 5) * rowScale,
          14 * rowScale,
          0,
          0,
          Math.PI * 2,
        );
        g.stroke();
        g.restore();
      }

      if (!row.pads[lane]) continue;

      // Koi shadow warning beneath pad
      if (row.koiLane === lane) {
        const urgent = r === 0 && sim.koiWarningMs > 0 && sim.koiWarningMs < 650;
        g.save();
        g.fillStyle = urgent ? 'rgba(249, 115, 22, 0.55)' : 'rgba(234, 88, 12, 0.30)';
        g.beginPath();
        g.ellipse(x + Math.sin(t * 8) * 6, y + 8, 42 * rowScale, 18 * rowScale, 0, 0, Math.PI * 2);
        g.fill();
        if (urgent) {
          g.strokeStyle = '#fb923c';
          g.lineWidth = 2.5;
          g.stroke();
        }
        g.restore();
      }

      const padAlpha = isCurrentPad ? Math.max(0.35, 1 - sim.padSink * 0.65) : 0.96;
      drawCutoutSprite(
        g,
        assets.prop,
        x,
        y + sinkDip,
        88 * rowScale,
        84 * rowScale,
        reducedMotion ? 0 : Math.cos(t * 2 + lane + r) * 0.04,
        padAlpha,
      );

      // Sink ring gauge on current pad
      if (isCurrentPad && sim.padSink > 0.05) {
        g.save();
        g.strokeStyle = sim.padSink > 0.68 ? '#fb7185' : '#6ee7b7';
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(x, y + sinkDip, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - sim.padSink));
        g.stroke();
        g.restore();
      }

      // Lotus Dewdrop
      if (row.dewLane === lane) {
        g.save();
        g.fillStyle = 'rgba(94, 234, 212, 0.35)';
        g.beginPath();
        g.arc(x, y - 14 * rowScale, 16 * rowScale, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#5eead4';
        g.beginPath();
        g.arc(x, y - 14 * rowScale, 8 * rowScale, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
  }

  // Jade Toad Hero (interpolating hop arc!)
  const airP = sim.airMs > 0 ? 1 - sim.airMs / sim.hopDurationMs : 1;
  const fromX = 80 + sim.fromLane * 120;
  const toX = 80 + sim.toLane * 120;
  const toadX = sim.airMs > 0 ? fromX + (toX - fromX) * airP : toX;
  const arcLift = sim.airMs > 0 ? Math.sin(airP * Math.PI) * 62 : 0;
  const toadY = ROW_Y[0] - 16 - arcLift + (sim.airMs === 0 ? sim.padSink * 14 : 0);

  // Tongue snatch line
  if (sim.tongueMs > 0) {
    g.save();
    g.strokeStyle = '#f472b6';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(toadX, toadY - 10);
    const tipX = sim.dragonfly.active ? (toadX + sim.dragonfly.x) / 2 : toadX;
    g.lineTo(tipX, toadY - 105);
    g.stroke();
    g.fillStyle = '#fbcfe8';
    g.beginPath();
    g.arc(tipX, toadY - 105, 6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  drawShadowEllipse(g, toadX, ROW_Y[0] + 10, 32 * (1 - arcLift / 160), 10, 0.45);
  drawCutoutSprite(
    g,
    assets.hero,
    toadX,
    toadY,
    82 + arcLift * 0.25,
    78 + arcLift * 0.25,
    0,
    1,
    sim.dewMs > 0 ? '#5eead4' : undefined,
    14,
  );

  // Golden Dragonfly
  if (sim.dragonfly.active) {
    const fx = sim.dragonfly.x;
    const fy = sim.dragonfly.y + Math.sin(t * 14) * 5;
    g.save();
    g.translate(fx, fy);
    // Shimmering wings
    g.fillStyle = 'rgba(224, 242, 254, 0.72)';
    const flap = Math.sin(t * 36) * 0.35;
    g.beginPath();
    g.ellipse(-8, -7, 13, 5, -0.3 + flap, 0, Math.PI * 2);
    g.ellipse(8, -7, 13, 5, 0.3 - flap, 0, Math.PI * 2);
    g.fill();
    // Golden body
    g.fillStyle = '#fde047';
    g.strokeStyle = '#713f12';
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(0, 0, 11, 4.5, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  // Bottom action buttons (Double Hop & Tongue Snatch)
  g.save();
  g.fillStyle = 'rgba(4, 18, 15, 0.88)';
  g.fillRect(0, 468, TOAD_W, 72);
  g.fillStyle = 'rgba(52, 211, 153, 0.20)';
  g.strokeStyle = '#34d399';
  g.lineWidth = 1.8;
  g.beginPath();
  g.roundRect(14, 476, 178, 52, 14);
  g.fill();
  g.stroke();
  drawOutlinedText(g, 'DOUBLE HOP (W/UP)', 103, 502, 12, '#a7f3d0');

  g.fillStyle = sim.dragonfly.active ? 'rgba(250, 204, 21, 0.28)' : 'rgba(244, 114, 182, 0.18)';
  g.strokeStyle = sim.dragonfly.active ? '#fde047' : '#f472b6';
  g.beginPath();
  g.roundRect(208, 476, 178, 52, 14);
  g.fill();
  g.stroke();
  drawOutlinedText(g, 'TONGUE SNAP (SPACE)', 297, 502, 12, sim.dragonfly.active ? '#fef08a' : '#fbcfe8');
  g.restore();
}

export function drawToadHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: ToadAssets,
): void {
  g.fillStyle = '#05221a';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    drawCutoutSprite(g, assets.prop, 74, h / 2 + 8, 52, 48);
    drawCutoutSprite(g, assets.prop, 166, h / 2 + 8, 52, 48);
    const p = (tSec * 1.1) % 1;
    const x = 74 + 92 * p;
    const y = h / 2 - Math.sin(p * Math.PI) * 26;
    drawCutoutSprite(g, assets.hero, x, y, 42, 42);
    drawOutlinedText(g, 'HOP BEFORE PAD SINKS', w / 2, h - 14, 10, '#a7f3d0');
  } else if (stepIndex === 1) {
    drawCutoutSprite(g, assets.hero, 78, h / 2 + 12, 42, 42);
    g.strokeStyle = '#f472b6';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(78, h / 2 + 2);
    g.lineTo(138, h / 2 - 22);
    g.stroke();
    g.fillStyle = '#fde047';
    g.beginPath();
    g.arc(140, h / 2 - 22, 6, 0, Math.PI * 2);
    g.fill();
    drawOutlinedText(g, 'SNAP DRAGONFLIES MID-AIR!', w / 2, h - 14, 10, '#fef08a');
  } else {
    g.fillStyle = 'rgba(249, 115, 22, 0.45)';
    g.beginPath();
    g.ellipse(82, h / 2 + 4, 28, 12, 0, 0, Math.PI * 2);
    g.fill();
    drawCutoutSprite(g, assets.prop, 82, h / 2, 48, 44);
    drawOutlinedText(g, 'DODGE KOI + GRAB DEW', 168, h / 2 - 4, 10, '#5eead4');
  }
}
