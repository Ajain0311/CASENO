import { useMemo } from 'react';
import { GRID_COLS, LEOPARD_RELIC_HUNT, type LeopardRelicHuntSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadLeopardAssets, type LeopardAssets } from './assets';
import { handleLeopardFx } from './fx';
import { cellCenter, drawLeopardScene, hitTestBoard, type LeopardUiState } from './scene';

function swapDir(a: number, b: number): number | null {
  const ar = Math.floor(a / GRID_COLS), ac = a % GRID_COLS;
  const br = Math.floor(b / GRID_COLS), bc = b % GRID_COLS;
  if (Math.abs(ar - br) + Math.abs(ac - bc) !== 1) return null;
  if (br < ar) return 0;
  if (bc > ac) return 1;
  if (br > ar) return 2;
  return 3;
}

export default function LeopardRelicHuntGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, LeopardRelicHuntSim, LeopardUiState, LeopardAssets>>(
    () => ({
      def: LEOPARD_RELIC_HUNT,
      theme: {
        accent: '#fbbf24',
        accentSecondary: '#34d399',
        bgGradient: 'radial-gradient(circle at 50% 30%, #2a1e08, #070b14 78%)',
        backdrop: 'linear-gradient(180deg, #1b281c, #070b14)',
        tagline: '7×7 Match-3 Cascade Blaster & Flood Survival',
        badgeText: 'Cascade Match-3',
      },
      howToSteps: [
        { title: 'Swap Carved Gems', caption: 'Drag a gem toward a neighbor (or click two adjacent gems) to match 3+ in a row.' },
        { title: 'Forge Bombs & Idols', caption: 'Match 4 for Sun-Burst Cross Bombs; match 5 for Color-Wipe Claw Idols!' },
        { title: 'Drain Rising Flood', caption: 'Keep waterfall cascades rolling—if courtyard floodwater reaches 100%, the temple submerges.' },
      ],
      loadAssets: loadLeopardAssets,
      initUi: () => ({ selectedIdx: null, dragStartIdx: null, dragStartX: 0, dragStartY: 0 }),
      draw: (g, sim, ui, nowMs, _cfg, reducedMotion, low, assets) => {
        drawLeopardScene(g, sim, ui, nowMs, reducedMotion, low, assets);
      },
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(20,24,14,0.5)', 'rgba(6,10,8,0.9)', 0, 0);
        const colors = ['#f59e0b', '#10b981', '#ef4444', '#f59e0b'];
        for (let i = 0; i < 4; i += 1) {
          const x = w * 0.25 + i * 44;
          const y = h * 0.55 + (step === 1 && i === 2 ? Math.sin(tSec * 6) * 6 : 0);
          g.fillStyle = colors[i]!;
          g.beginPath();
          g.roundRect(x - 16, y - 16, 32, 32, 8);
          g.fill();
        }
      },
      pointerDown: (_sim, p, ui) => {
        const hit = hitTestBoard(p.x, p.y);
        if (hit === null) {
          ui.selectedIdx = null;
          ui.dragStartIdx = null;
          return null;
        }
        ui.dragStartIdx = hit;
        ui.dragStartX = p.x;
        ui.dragStartY = p.y;
        if (ui.selectedIdx !== null && ui.selectedIdx !== hit) {
          const dir = swapDir(ui.selectedIdx, hit);
          const src = ui.selectedIdx;
          ui.selectedIdx = null;
          ui.dragStartIdx = null;
          if (dir !== null) return [src, dir, 0];
        }
        ui.selectedIdx = hit;
        return null;
      },
      pointerMove: (_sim, p, ui) => {
        if (ui.dragStartIdx === null) return null;
        const dx = p.x - ui.dragStartX;
        const dy = p.y - ui.dragStartY;
        if (Math.hypot(dx, dy) >= 24) {
          const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
          const src = ui.dragStartIdx;
          ui.dragStartIdx = null;
          ui.selectedIdx = null;
          return [src, dir, 0];
        }
        return null;
      },
      pointerUp: (_sim, _p, ui) => {
        ui.dragStartIdx = null;
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleLeopardFx(fx, fxEngine, volume);
      },
      hud: (sim) => [
        { label: 'Flood', value: `${Math.round(sim.floodLevel)}%`, tone: sim.floodLevel > 75 ? 'bad' : 'good' },
        { label: 'Cascades', value: `${sim.cascades}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Waterfall Cascades',
        statValue: `${sim.cascades}`,
        tip:
          sim.floodLevel >= 100
            ? 'Swap gems low on the board to trigger bigger cascading drops and drain floodwater!'
            : sim.score >= target
              ? 'Master excavator! Pairing 5-match Claw Idols with Fever drains flood instantly.'
              : 'Look for 4-in-a-row Sun Bombs near the bottom to kick off multi-stage cascades.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.floodLevel / 140, intensity: Math.min(1, 0.35 + sim.floodLevel / 120) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  void cellCenter;

  return <StarGameHost {...props} game={game} />;
}
