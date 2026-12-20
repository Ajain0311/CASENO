import { useMemo } from 'react';
import { F_COLS, FIESTA_TILE_PARADE, type FiestaTileParadeSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadFiestaAssets, type FiestaAssets } from './assets';
import { handleFiestaFx } from './fx';
import { drawFiestaScene, hitFiestaBoard, type FiestaUiState } from './scene';

function swapDir(a: number, b: number): number | null {
  const ar = Math.floor(a / F_COLS), ac = a % F_COLS;
  const br = Math.floor(b / F_COLS), bc = b % F_COLS;
  if (Math.abs(ar - br) + Math.abs(ac - bc) !== 1) return null;
  if (br < ar) return 0;
  if (bc > ac) return 1;
  if (br > ar) return 2;
  return 3;
}

export default function FiestaTileParadeGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, FiestaTileParadeSim, FiestaUiState, FiestaAssets>>(
    () => ({
      def: FIESTA_TILE_PARADE,
      theme: {
        accent: '#fb7185',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #881337, #0e050c 82%)',
        backdrop: 'linear-gradient(180deg, #881337, #0e050c)',
        tagline: '7×7 Carnival Match-3 Cascade • Piñata Bombs & Pressure',
        badgeText: 'Cascade Match-3',
      },
      howToSteps: [
        { title: 'Swap Fiesta Tokens', caption: 'Drag toward an adjacent tile (or click two neighbors) to align 3+ matching colors!' },
        { title: 'Forge Rockets & Piñatas', caption: 'Match 4 for Firecracker Rockets; match 5 for Color-Clearing Piñata Bombs!' },
        { title: 'Hold Back Crowd Pressure', caption: 'Cascades drain rising Parade Pressure—if Crowd Pressure reaches 100%, the fiesta ends.' },
      ],
      loadAssets: loadFiestaAssets,
      initUi: () => ({ selectedIdx: null, dragIdx: null, dragX: 0, dragY: 0 }),
      draw: (g, sim, ui, nowMs, _cfg, rm, low, assets) => drawFiestaScene(g, sim, ui, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(136,19,55,0.48)', 'rgba(14,5,12,0.9)', 0, 0);
        const cols = ['#f43f5e', '#facc15', '#38bdf8', '#22c55e'];
        for (let i = 0; i < 4; i++) {
          g.fillStyle = cols[i]!;
          g.beginPath(); g.roundRect(w * 0.25 + i * 44, h * 0.54 + (i === 2 ? Math.sin(tSec * 6) * 6 : 0), 32, 32, 8); g.fill();
        }
      },
      pointerDown: (_sim, p, ui) => {
        const hit = hitFiestaBoard(p.x, p.y);
        if (hit === null) { ui.selectedIdx = null; ui.dragIdx = null; return null; }
        ui.dragIdx = hit; ui.dragX = p.x; ui.dragY = p.y;
        if (ui.selectedIdx !== null && ui.selectedIdx !== hit) {
          const dir = swapDir(ui.selectedIdx, hit);
          const src = ui.selectedIdx; ui.selectedIdx = null; ui.dragIdx = null;
          if (dir !== null) return [src, dir, 0];
        }
        ui.selectedIdx = hit;
        return null;
      },
      pointerMove: (_sim, p, ui) => {
        if (ui.dragIdx === null) return null;
        const dx = p.x - ui.dragX, dy = p.y - ui.dragY;
        if (Math.hypot(dx, dy) >= 24) {
          const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
          const src = ui.dragIdx; ui.dragIdx = null; ui.selectedIdx = null;
          return [src, dir, 0];
        }
        return null;
      },
      keyDown: (sim, key) => {
        if (key === ' ') {
          const idx = sim.board.findIndex((c) => c.special !== 'none');
          if (idx >= 0) return [idx, 4, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleFiestaFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Pressure', value: `${Math.round(sim.pressure)}%`, tone: sim.pressure > 70 ? 'bad' : 'good' },
        { label: 'Cascades', value: `${sim.cascades}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Parade Cascades Triggered',
        statValue: `${sim.cascades} cascades`,
        tip:
          sim.pressure >= 100
            ? 'Chain swaps low in the grid to spark multi-cascades pushing Parade Pressure back!'
            : sim.score >= target
              ? 'Fiesta Superstar! Triggering 🚀 & 💥 specials clears rows and drains pressure fast.'
              : 'Press Space to detonate any glowing 🚀 Rocket or 💥 Piñata token instantly.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.pressure / 160, intensity: Math.min(1, 0.4 + sim.pressure / 120) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
