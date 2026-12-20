import { TENTACLE_H, TENTACLE_W, type DeepTentacleEscapeSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { TentacleAssets } from './assets';

export function channelX(channel: number): number {
  return 55 + channel * 96;
}

export function hitTestTentacle(x: number, y: number): number | null {
  if (y >= 468) return 4; // Ink Pulse trigger bar
  return Math.max(0, Math.min(3, Math.floor((x - 10) / 95)));
}

export function drawTentacleScene(
  g: CanvasRenderingContext2D,
  sim: DeepTentacleEscapeSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: TentacleAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    TENTACLE_W,
    TENTACLE_H,
    'rgba(2, 48, 71, 0.62)',
    'rgba(3, 6, 22, 0.94)',
    0,
    ((t * 45) % 60),
  );

  // 4 Abyssal Fissure Channels
  for (let i = 0; i < 4; i += 1) {
    const cx = channelX(i);
    const active = i === sim.channel;
    g.save();
    g.fillStyle = active ? 'rgba(6, 182, 212, 0.18)' : 'rgba(6, 28, 52, 0.42)';
    g.strokeStyle = active ? 'rgba(34, 211, 238, 0.5)' : 'rgba(56, 189, 248, 0.15)';
    g.lineWidth = active ? 2 : 1;
    g.beginPath();
    g.roundRect(cx - 42, 16, 84, 442, 14);
    g.fill();
    g.stroke();
    g.restore();
    drawOutlinedText(g, String(i + 1), cx, 34, 12, active ? '#67e8f9' : 'rgba(148, 163, 184, 0.65)');
  }

  // Descending Tentacle Waves, Suction Telegraphs & Bubble Vents
  for (const wave of sim.waves) {
    for (let i = 0; i < 4; i += 1) {
      const cx = channelX(i);
      if (wave.arms[i]) {
        // Pulsing suction telegraph ring
        if (!low) {
          g.save();
          g.strokeStyle = wave.stunned ? 'rgba(192, 132, 252, 0.45)' : 'rgba(244, 63, 94, 0.72)';
          g.lineWidth = 2.5;
          g.beginPath();
          g.ellipse(cx, wave.y + 18, 34 + Math.sin(t * 14) * 4, 12, 0, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }
        drawCutoutSprite(
          g,
          assets.prop,
          cx,
          wave.y,
          82,
          96,
          wave.stunned ? 0.5 : Math.sin(t * 7 + i) * 0.12,
          wave.stunned ? 0.35 : 0.96,
          wave.stunned ? '#c084fc' : '#f43f5e',
          10,
        );
      }

      if (wave.bubbleChannel === i) {
        g.save();
        g.strokeStyle = '#67e8f9';
        g.fillStyle = 'rgba(103, 232, 249, 0.22)';
        g.lineWidth = 1.8;
        for (let b = 0; b < 3; b += 1) {
          g.beginPath();
          g.arc(cx + (b - 1) * 10, wave.y + b * 12, 6 - b, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
        g.restore();
      }

      if (wave.pearlChannel === i) {
        g.save();
        g.fillStyle = '#a5f3fc';
        g.beginPath();
        g.arc(cx, wave.y, 13, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#22d3ee';
        g.lineWidth = 2.5;
        g.stroke();
        g.restore();
        drawOutlinedText(g, 'PEARL', cx, wave.y - 18, 9, '#a5f3fc');
      }
    }
  }

  // Rising marine snow / bubbles
  if (!low && !reducedMotion) {
    g.save();
    for (let i = 0; i < 24; i += 1) {
      const bx = ((i * 73 + Math.sin(t + i) * 18) % TENTACLE_W + TENTACLE_W) % TENTACLE_W;
      const by = ((i * 97 - t * 65) % 465 + 465) % 465;
      g.fillStyle = 'rgba(165, 243, 252, 0.42)';
      g.beginPath();
      g.arc(bx, by, 1.5 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Inka the Neon Squid
  const sx = channelX(sim.smoothChannel);
  const sy = 405 + (reducedMotion ? 0 : Math.sin(t * 7) * 5);
  if (sim.pearlMs > 0) {
    g.save();
    g.strokeStyle = '#22d3ee';
    g.fillStyle = 'rgba(34, 211, 238, 0.16)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(sx, sy, 42, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }
  drawCutoutSprite(
    g,
    assets.hero,
    sx,
    sy,
    78,
    78,
    -0.5 + (sim.channel - sim.smoothChannel) * 0.18,
    1,
    sim.pearlMs > 0 ? '#22d3ee' : '#c084fc',
    14,
  );

  // Bottom Ink Pulse Control Bar
  const ready = sim.inkCharge >= 1000;
  g.save();
  g.fillStyle = 'rgba(3, 8, 22, 0.90)';
  g.fillRect(0, 468, TENTACLE_W, 72);

  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.beginPath();
  g.roundRect(16, 480, 140, 14, 7);
  g.fill();
  g.fillStyle = ready ? '#c084fc' : '#38bdf8';
  g.beginPath();
  g.roundRect(16, 480, Math.max(4, 140 * (sim.inkCharge / 1000)), 14, 7);
  g.fill();
  drawOutlinedText(g, 'INK CHARGE', 86, 514, 11, '#e9d5ff');

  g.fillStyle = ready ? '#a855f7' : 'rgba(168, 85, 247, 0.18)';
  g.strokeStyle = ready ? '#e9d5ff' : '#7e22ce';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(172, 476, 212, 52, 14);
  g.fill();
  g.stroke();
  drawOutlinedText(g, ready ? 'FIRE INK PULSE! (SPACE)' : 'CHARGING INK…', 278, 502, 12, ready ? '#fff' : '#c084fc');
  g.restore();
}

export function drawTentacleHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: TentacleAssets,
): void {
  g.fillStyle = '#031224';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    const sx = w / 2 + Math.sin(tSec * 3) * 44;
    drawCutoutSprite(g, assets.hero, sx, h / 2 - 4, 48, 48, -0.5);
    drawOutlinedText(g, 'SWIM ACROSS 4 FISSURE CHANNELS', w / 2, h - 14, 10, '#67e8f9');
  } else if (stepIndex === 1) {
    drawCutoutSprite(g, assets.prop, 84, h / 2 - 4, 46, 52, 0.4, 0.45);
    drawOutlinedText(g, 'INK PULSE STUNS ARMS!', 166, h / 2 - 6, 11, '#e9d5ff');
    drawOutlinedText(g, 'BUBBLES RECHARGE INK FAST', w / 2, h - 14, 10, '#a5f3fc');
  } else {
    g.strokeStyle = '#22d3ee';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(72, h / 2 - 6, 22, 0, Math.PI * 2);
    g.stroke();
    drawCutoutSprite(g, assets.hero, 72, h / 2 - 6, 40, 40, -0.5);
    drawOutlinedText(g, 'PEARL = AUTO REPEL!', 166, h / 2 - 6, 11, '#67e8f9');
  }
}
