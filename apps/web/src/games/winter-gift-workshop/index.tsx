import { useMemo, useRef } from 'react';
import { WGW_W, WINTER_GIFT_WORKSHOP, type WinterGiftWorkshopSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadWinterWorkshopAssets, type WinterWorkshopAssets } from './assets';
import { handleWinterWorkshopFx } from './fx';
import { drawWinterWorkshopScene } from './scene';

export default function WinterGiftWorkshopGame(props: GameEngineProps) {
  const lastDirRef = useRef(100);

  const game = useMemo<StarClientGame<never, WinterGiftWorkshopSim, Record<string, never>, WinterWorkshopAssets>>(
    () => ({
      def: WINTER_GIFT_WORKSHOP,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #0c4a6e, #060d1a 82%)',
        backdrop: 'linear-gradient(180deg, #0c4a6e, #060d1a)',
        tagline: 'Toymaker Magnet Cart • Gift Crates, Nutcrackers & Ribbon Salvo',
        badgeText: 'Workshop Shooter',
      },
      howToSteps: [
        { title: 'Steer Beneath Elf Conveyors', caption: 'Move left or right with A/D (or drag) to dodge falling Nutcrackers cleanly.' },
        { title: 'Snap Magnets at Gift Crates', caption: 'Click or tap any floating crate to wrap ribbons—Gold Crates double payout!' },
        { title: 'Unleash Triple Ribbon Salvo', caption: 'Press Space / Shift for a 3-way burst clearing overhead bombs and gifts fast!' },
      ],
      loadAssets: loadWinterWorkshopAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawWinterWorkshopScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(12,74,110,0.48)', 'rgba(6,13,26,0.88)', 0, 0);
        drawCutoutSprite(g, assets.prop, w * 0.65, h * 0.34, 42, 42);
        drawCutoutSprite(g, assets.hero, w * 0.45 + Math.sin(tSec * 2.5) * 40, h * 0.72, 48, 48);
      },
      pointerDown: (_sim, p) => [1, Math.max(0, Math.min(WGW_W, Math.round(p.x))), Math.round(p.y)],
      pointerMove: (_sim, p, dragging) => (dragging ? [0, Math.max(0, Math.min(WGW_W, Math.round(p.x))), 0] : null),
      keyDown: (sim, key) => (key === ' ' || key === 'Shift' ? [2, Math.round(sim.cartX), 0] : null),
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        const q = dir < 0 ? 0 : dir > 0 ? 200 : 100;
        if (q !== lastDirRef.current) {
          lastDirRef.current = q;
          return [3, q, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleWinterWorkshopFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Bells', value: `${'🔔'.repeat(sim.bells)}${'·'.repeat(Math.max(0, 3 - sim.bells))}`, tone: sim.bells === 1 ? 'bad' : 'good' },
        { label: 'Salvo', value: sim.ribbonCdMs <= 0 ? 'Ready' : `${(sim.ribbonCdMs / 1000).toFixed(1)}s`, tone: 'accent' },
        { label: 'Packed', value: `${sim.giftsPacked}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Workshop Output',
        statValue: `${sim.giftsPacked} gifts • ${sim.bombsCleared} bonks`,
        tip:
          sim.bells <= 0
            ? 'Sweep aside as Nutcrackers drop below mid-screen and blast bombs before they land!'
            : sim.score >= target
              ? 'Master Toymaker! Chaining Gold Crates with Triple Ribbon Salvos keeps x6 combos humming.'
              : 'Focus Gold Gift Crates first whenever Space Ribbon Salvo is ready.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.bombs.length * 0.05, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
