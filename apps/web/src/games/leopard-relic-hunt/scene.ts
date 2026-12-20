import { LEOPARD_H, LEOPARD_W, type LeopardRelicHuntSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { LeopardAssets } from './assets';

export const GRID_ORIGIN_X = 24;
export const GRID_ORIGIN_Y = 148;
export const TILE_SIZE = 96;
export const TILE_GAP = 12;

export const GLYPH_NAMES = ['Claw', 'Sun', 'Fang', 'Eye', 'Moon', 'Leaf'] as const;
const GLYPH_COLORS = ['#ffd670', '#ffb84d', '#f5e1a4', '#6ee7b7', '#93c5fd', '#86efac'] as const;

export function tileCenter(index: number): { x: number; y: number } {
  const col = index % 3;
  const row = Math.floor(index / 3);
  const pitch = TILE_SIZE + TILE_GAP;
  return {
    x: GRID_ORIGIN_X + col * pitch + TILE_SIZE / 2,
    y: GRID_ORIGIN_Y + row * pitch + TILE_SIZE / 2,
  };
}

export function hitTestLeopard(x: number, y: number): number | null {
  // Golden Paw Charm button at top-right when tapped
  if (x >= 280 && x <= 348 && y >= 92 && y <= 136) {
    return 9;
  }
  const dx = x - GRID_ORIGIN_X;
  const dy = y - GRID_ORIGIN_Y;
  if (dx < 0 || dy < 0) return null;
  const pitch = TILE_SIZE + TILE_GAP;
  const col = Math.floor(dx / pitch);
  const row = Math.floor(dy / pitch);
  if (col >= 3 || row >= 3) return null;
  if (dx % pitch >= TILE_SIZE || dy % pitch >= TILE_SIZE) return null;
  return row * 3 + col;
}

export function drawGlyphIcon(
  g: CanvasRenderingContext2D,
  glyph: number,
  x: number,
  y: number,
  r: number,
  color: string,
): void {
  g.save();
  g.translate(x, y);
  g.strokeStyle = '#120c05';
  g.fillStyle = color;
  g.lineWidth = 2.4;
  g.lineJoin = 'round';
  g.lineCap = 'round';

  switch (glyph % 6) {
    case 0: // Leopard Claw (3 curved slashes)
      for (let i = -1; i <= 1; i += 1) {
        g.beginPath();
        g.moveTo(i * r * 0.42 - r * 0.15, -r * 0.65);
        g.quadraticCurveTo(i * r * 0.42 + r * 0.2, 0, i * r * 0.42 - r * 0.08, r * 0.68);
        g.lineTo(i * r * 0.42 - r * 0.26, r * 0.48);
        g.quadraticCurveTo(i * r * 0.42, 0, i * r * 0.42 - r * 0.15, -r * 0.65);
        g.fill();
        g.stroke();
      }
      break;
    case 1: // Sun Seal
      g.beginPath();
      g.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4;
        g.beginPath();
        g.moveTo(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54);
        g.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.stroke();
      }
      break;
    case 2: // Fang Diamond
      g.beginPath();
      g.moveTo(0, -r * 0.78);
      g.lineTo(r * 0.44, -r * 0.1);
      g.lineTo(0, r * 0.78);
      g.lineTo(-r * 0.44, -r * 0.1);
      g.closePath();
      g.fill();
      g.stroke();
      break;
    case 3: // Temple Eye
      g.beginPath();
      g.moveTo(-r * 0.78, 0);
      g.quadraticCurveTo(0, -r * 0.68, r * 0.78, 0);
      g.quadraticCurveTo(0, r * 0.68, -r * 0.78, 0);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#0f172a';
      g.beginPath();
      g.ellipse(0, 0, r * 0.16, r * 0.34, 0, 0, Math.PI * 2);
      g.fill();
      break;
    case 4: // Crescent Moon
      g.beginPath();
      g.arc(0, 0, r * 0.68, Math.PI * 0.35, Math.PI * 1.65);
      g.quadraticCurveTo(-r * 0.15, 0, Math.cos(Math.PI * 0.35) * r * 0.68, Math.sin(Math.PI * 0.35) * r * 0.68);
      g.fill();
      g.stroke();
      break;
    default: // Jungle Leaf
      g.beginPath();
      g.moveTo(0, -r * 0.76);
      g.quadraticCurveTo(r * 0.74, -r * 0.12, 0, r * 0.76);
      g.quadraticCurveTo(-r * 0.74, -r * 0.12, 0, -r * 0.76);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(0, -r * 0.55);
      g.lineTo(0, r * 0.65);
      g.stroke();
      break;
  }
  g.restore();
}

export function drawLeopardScene(
  g: CanvasRenderingContext2D,
  sim: LeopardRelicHuntSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: LeopardAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    LEOPARD_W,
    LEOPARD_H,
    'rgba(22, 16, 6, 0.55)',
    'rgba(5, 22, 18, 0.88)',
    Math.sin(t * 0.35) * 14,
    0,
  );

  // Courtyard flood basin rim at bottom
  if (sim.floodLevel > 2) {
    const floodH = (sim.floodLevel / 100) * 86;
    const wGrad = g.createLinearGradient(0, LEOPARD_H - floodH, 0, LEOPARD_H);
    wGrad.addColorStop(0, 'rgba(34, 211, 238, 0.12)');
    wGrad.addColorStop(1, 'rgba(14, 116, 144, 0.45)');
    g.fillStyle = wGrad;
    g.fillRect(0, LEOPARD_H - floodH, LEOPARD_W, floodH);
  }

  // Sweeping Sunbeam Column Highlight
  const beamX = GRID_ORIGIN_X + sim.sunXNorm * (TILE_SIZE * 2 + TILE_GAP * 2) + TILE_SIZE / 2;
  const beamW = sim.charmActiveMs > 0 ? LEOPARD_W : 108;
  const beamGrad = g.createLinearGradient(beamX - beamW / 2, 120, beamX + beamW / 2, LEOPARD_H);
  beamGrad.addColorStop(0, 'rgba(255, 223, 110, 0.03)');
  beamGrad.addColorStop(0.5, sim.charmActiveMs > 0 ? 'rgba(255, 220, 95, 0.24)' : 'rgba(255, 220, 105, 0.20)');
  beamGrad.addColorStop(1, 'rgba(255, 223, 110, 0.02)');
  g.fillStyle = beamGrad;
  g.fillRect(sim.charmActiveMs > 0 ? 0 : beamX - beamW / 2, 130, beamW, LEOPARD_H - 130);

  // Top Header: Nara the Leopard + Target Relic Pedestal
  g.save();
  g.fillStyle = 'rgba(10, 15, 13, 0.78)';
  g.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(14, 12, LEOPARD_W - 28, 122, 18);
  g.fill();
  g.stroke();
  g.restore();

  drawShadowEllipse(g, 74, 116, 44, 12, 0.5);
  drawCutoutSprite(
    g,
    assets.hero,
    74,
    74 + (reducedMotion ? 0 : Math.sin(t * 2.2) * 2.5),
    108,
    108,
    reducedMotion ? 0 : Math.sin(t * 1.4) * 0.02,
    1,
    sim.charmActiveMs > 0 ? '#fde047' : '#f59e0b',
    sim.charmActiveMs > 0 ? 18 : 8,
  );

  const wanted = sim.pairGlyph >= 0 && !sim.pairMatchedFirst ? sim.targetGlyph : sim.pairGlyph >= 0 ? sim.pairGlyph : sim.targetGlyph;
  const wantedColor = GLYPH_COLORS[wanted] ?? '#ffd670';

  drawOutlinedText(
    g,
    sim.pairGlyph >= 0 ? 'TWIN RELIC SEAL' : 'TARGET GLYPH',
    212,
    30,
    12,
    '#fde68a',
  );

  // Target Glyph Medallion
  g.save();
  g.fillStyle = 'rgba(251, 191, 36, 0.14)';
  g.strokeStyle = wantedColor;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(196, 76, 30, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.restore();
  drawGlyphIcon(g, wanted, 196, 76, 22, wantedColor);
  drawOutlinedText(g, GLYPH_NAMES[wanted] ?? 'Relic', 196, 118, 12, '#fef3c7');

  // Golden Paw Charm Button / Meter
  const charmReady = sim.charmCharge >= 3;
  g.save();
  g.fillStyle = sim.charmActiveMs > 0 ? '#facc15' : charmReady ? 'rgba(250, 204, 21, 0.28)' : 'rgba(255, 255, 255, 0.06)';
  g.strokeStyle = charmReady || sim.charmActiveMs > 0 ? '#fde047' : 'rgba(255,255,255,0.18)';
  g.lineWidth = charmReady ? 2 : 1;
  g.beginPath();
  g.roundRect(272, 46, 74, 78, 14);
  g.fill();
  g.stroke();
  g.restore();
  drawOutlinedText(g, 'PAW', 309, 64, 11, sim.charmActiveMs > 0 ? '#0f172a' : '#fde68a');
  drawOutlinedText(
    g,
    sim.charmActiveMs > 0 ? 'LIT!' : charmReady ? 'TAP!' : `${sim.charmCharge}/3`,
    309,
    88,
    16,
    sim.charmActiveMs > 0 ? '#0f172a' : charmReady ? '#fef08a' : '#cbd5e1',
  );
  drawOutlinedText(g, 'CHARM', 309, 109, 10, sim.charmActiveMs > 0 ? '#0f172a' : '#94a3b8');

  // 3x3 Basalt Slabs
  for (let i = 0; i < 9; i += 1) {
    const { x, y } = tileCenter(i);
    const lit = sim.isLitBySun(i);
    const moss = sim.moss[i] ?? 0;
    const isScarab = sim.scarabs[i] ?? false;

    if (lit && !low) {
      g.save();
      g.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(x - TILE_SIZE / 2 - 2, y - TILE_SIZE / 2 - 2, TILE_SIZE + 4, TILE_SIZE + 4, 14);
      g.stroke();
      g.restore();
    }

    drawCutoutSprite(g, assets.prop, x, y, TILE_SIZE + 6, TILE_SIZE + 6);

    if (moss === 0) {
      if (isScarab) {
        // Scarab warning glyph
        g.save();
        g.fillStyle = 'rgba(225, 29, 72, 0.25)';
        g.beginPath();
        g.arc(x, y, 27, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fb7185';
        g.lineWidth = 2;
        g.stroke();
        g.restore();
        drawOutlinedText(g, 'TRAP', x, y, 13, '#fda4af');
      } else {
        const glyph = sim.glyphs[i] ?? 0;
        drawGlyphIcon(g, glyph, x, y, 25, GLYPH_COLORS[glyph] ?? '#ffd670');
      }
    } else {
      // Moss layer overlay
      g.save();
      g.fillStyle = moss === 2 ? 'rgba(22, 101, 52, 0.92)' : 'rgba(34, 139, 64, 0.78)';
      g.beginPath();
      g.roundRect(x - 36, y - 36, 72, 72, 12);
      g.fill();
      g.strokeStyle = '#86efac';
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();
      drawOutlinedText(g, moss === 2 ? 'THICK' : 'MOSS', x, y, 12, '#dcfce7');
    }

    // Subtle key number badge
    drawOutlinedText(g, String(i + 1), x + 31, y + 32, 10, 'rgba(255,255,255,0.7)');
  }

  // Firefly motes
  if (!low && !reducedMotion) {
    g.save();
    for (let i = 0; i < 14; i += 1) {
      const fx = ((i * 83 + Math.sin(t * 1.1 + i) * 28) % LEOPARD_W + LEOPARD_W) % LEOPARD_W;
      const fy = ((i * 119 - t * 18) % LEOPARD_H + LEOPARD_H) % LEOPARD_H;
      g.fillStyle = 'rgba(253, 224, 71, 0.55)';
      g.beginPath();
      g.arc(fx, fy, 1.8 + (i % 2), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
}

export function drawLeopardHowToStep(
  g: CanvasRenderingContext2D,
  stepIndex: 0 | 1 | 2,
  tSec: number,
  w: number,
  h: number,
  assets: LeopardAssets,
): void {
  g.fillStyle = '#09120e';
  g.fillRect(0, 0, w, h);

  if (stepIndex === 0) {
    // Step 1: Brush moss off slab
    drawCutoutSprite(g, assets.prop, w / 2, h / 2, 78, 78);
    const sweep = (tSec % 1.4) / 1.4;
    if (sweep < 0.55) {
      g.fillStyle = 'rgba(34, 139, 64, 0.85)';
      g.beginPath();
      g.roundRect(w / 2 - 28, h / 2 - 28, 56, 56, 10);
      g.fill();
      drawOutlinedText(g, 'MOSS', w / 2, h / 2, 11, '#dcfce7');
    } else {
      drawGlyphIcon(g, 0, w / 2, h / 2, 20, '#ffd670');
    }
    drawOutlinedText(g, 'TAP TO BRUSH MOSS', w / 2, h - 14, 11, '#bbf7d0');
  } else if (stepIndex === 1) {
    // Step 2: Sunbeam sweeps over 3 tiles
    const beamX = 50 + ((Math.sin(tSec * 2.2) + 1) / 2) * 140;
    g.fillStyle = 'rgba(253, 224, 71, 0.22)';
    g.fillRect(beamX - 24, 8, 48, h - 16);
    for (let i = 0; i < 3; i += 1) {
      const tx = 54 + i * 66;
      drawCutoutSprite(g, assets.prop, tx, h / 2 - 4, 54, 54);
      drawGlyphIcon(g, i, tx, h / 2 - 4, 14, GLYPH_COLORS[i]!);
    }
    drawOutlinedText(g, 'STRIKE INSIDE SUNBEAM (x1.5)', w / 2, h - 14, 10, '#fde68a');
  } else {
    // Step 3: Golden Paw Charm
    drawCutoutSprite(g, assets.hero, 66, h / 2, 76, 76, Math.sin(tSec * 2) * 0.04, 1, '#facc15', 14);
    drawOutlinedText(g, '3 SUN-LIT = PAW CHARM', 160, h / 2 - 8, 11, '#fde047');
    drawOutlinedText(g, 'CLEARS ALL MOSS!', 160, h / 2 + 12, 10, '#fef9c3');
  }
}
