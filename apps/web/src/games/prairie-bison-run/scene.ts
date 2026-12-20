import { BISON_H, BISON_W, type PrairieBisonRunSim } from '@caseno/shared/gaming';
import {
  drawCutoutSprite,
  drawLightShafts,
  drawOutlinedText,
  drawShadowEllipse,
  drawWorldBackdrop,
} from '../star-kit/canvas-fx';
import type { BisonAssets } from './assets';

const DUNE_X = 190;

export function drawBisonScene(
  g: CanvasRenderingContext2D,
  sim: PrairieBisonRunSim,
  nowMs: number,
  reducedMotion: boolean,
  low: boolean,
  assets: BisonAssets,
): void {
  const t = reducedMotion ? 0 : nowMs / 1000;
  drawWorldBackdrop(
    g,
    assets.world,
    BISON_W,
    BISON_H,
    'rgba(78, 34, 12, 0.48)',
    'rgba(28, 12, 6, 0.90)',
    -((t * 45) % 80),
    0,
  );
  if (!low) drawLightShafts(g, BISON_W, BISON_H, t, 'rgba(251, 191, 36, 0.08)', 3);

  // Prairie Canyon Floor & Scrolling Motion Lines
  g.save();
  g.fillStyle = 'rgba(120, 53, 15, 0.25)';
  g.fillRect(0, 62, BISON_W, BISON_H - 124);
  g.strokeStyle = 'rgba(253, 224, 170, 0.35)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 62);
  g.lineTo(BISON_W, 62);
  g.moveTo(0, BISON_H - 62);
  g.lineTo(BISON_W, BISON_H - 62);
  g.stroke();

  g.strokeStyle = 'rgba(253, 186, 116, 0.14)';
  g.lineWidth = 2;
  for (let i = 0; i < 10; i += 1) {
    const lx = ((BISON_W - ((t * sim.scrollSpeed + i * 110) % (BISON_W + 120))) + BISON_W + 120) % (BISON_W + 120) - 60;
    const ly = 90 + (i % 5) * 90;
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + 42, ly);
    g.stroke();
  }
  g.restore();

  // World Entities
  for (const ent of sim.entities) {
    if (ent.hit) continue;
    drawShadowEllipse(g, ent.x, ent.y + ent.radius * 0.78, ent.radius * 0.9, 10, 0.48);

    if (ent.kind === 'boulder') {
      g.save();
      g.translate(ent.x, ent.y);
      g.fillStyle = '#57534e';
      g.strokeStyle = '#d6d3d1';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-26, 20);
      g.lineTo(-22, -16);
      g.lineTo(4, -28);
      g.lineTo(26, -12);
      g.lineTo(24, 22);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    } else if (ent.kind === 'crate') {
      g.save();
      g.fillStyle = '#b45309';
      g.strokeStyle = '#fde047';
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect(ent.x - 20, ent.y - 20, 40, 40, 6);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(ent.x - 16, ent.y - 16);
      g.lineTo(ent.x + 16, ent.y + 16);
      g.moveTo(ent.x + 16, ent.y - 16);
      g.lineTo(ent.x - 16, ent.y + 16);
      g.stroke();
      g.restore();
    } else if (ent.kind === 'dynamite') {
      g.save();
      g.fillStyle = '#dc2626';
      g.strokeStyle = '#fef08a';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(ent.x, ent.y, 18, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      drawOutlinedText(g, 'BOOM', ent.x, ent.y, 9, '#fef08a');
      g.restore();
    } else if (ent.kind === 'wagon') {
      g.save();
      g.fillStyle = '#78350f';
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(ent.x - 36, ent.y - 22, 72, 44, 10);
      g.fill();
      g.stroke();
      // Spinning wagon wheels
      for (const wx of [-22, 22]) {
        g.fillStyle = '#451a03';
        g.beginPath();
        g.arc(ent.x + wx, ent.y + 24, 9, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      drawOutlinedText(g, 'RAM!', ent.x, ent.y, 12, '#fde047');
      g.restore();
    } else if (ent.kind === 'calf') {
      drawCutoutSprite(g, assets.hero, ent.x, ent.y + Math.sin(t * 10 + ent.id) * 3, 40, 40, 0);
      drawOutlinedText(g, '+BISON', ent.x, ent.y - 26, 10, '#a7f3d0');
    }
  }

  // Living Thundering Herd (Dune + flanking calves running beside her!)
  const herdCount = sim.herd;
  const visible = sim.invulnMs <= 0 || Math.floor(t * 16) % 2 === 0;
  if (visible) {
    if (sim.rallyMs > 0 && !low) {
      g.save();
      g.strokeStyle = '#fde047';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(DUNE_X, sim.duneY, 54 + (herdCount - 1) * 10, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    for (let i = herdCount - 1; i >= 0; i -= 1) {
      const rank = i === 0 ? 0 : i % 2 === 1 ? Math.ceil(i / 2) : -Math.ceil(i / 2);
      const hx = DUNE_X - Math.abs(rank) * 28;
      const hy = sim.duneY + rank * 24 - (i === 0 ? sim.vaultZ : 0);
      const gallop = Math.sin(t * 18 + i * 1.1) * 4;
      const sz = i === 0 ? 64 : 44;

      drawShadowEllipse(g, hx, sim.duneY + rank * 24 + sz * 0.4, sz * 0.42, 10, 0.5);
      drawCutoutSprite(g, assets.hero, hx, hy + gallop, sz, sz, i === 0 ? -sim.vaultZ * 0.002 : 0);
    }

    // Golden Spinning Lasso Arc during Vault!
    if (sim.vaultZ > 4) {
      g.save();
      g.strokeStyle = '#fde047';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(DUNE_X + 12, sim.duneY - sim.vaultZ - 34, 24, 9, t * 5, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }
}
