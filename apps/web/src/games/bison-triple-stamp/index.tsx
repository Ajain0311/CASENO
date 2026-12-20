import { useMemo, useRef } from 'react';
import { BISON_TRIPLE_STAMP, BTS_W, type BisonTripleStampSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadBisonStampAssets, type BisonStampAssets } from './assets';
import { handleBisonStampFx } from './fx';
import { drawBisonStampScene } from './scene';

export default function BisonTripleStampGame(props: GameEngineProps) {
  const lastDirRef = useRef(100);

  const game = useMemo<StarClientGame<never, BisonTripleStampSim, Record<string, never>, BisonStampAssets>>(
    () => ({
      def: BISON_TRIPLE_STAMP,
      theme: {
        accent: '#fb923c',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #7c2d12, #140703 82%)',
        backdrop: 'linear-gradient(180deg, #7c2d12, #140703)',
        tagline: 'Canyon Frontier Rail-Turret • Powder Kegs & Triple Stampede',
        badgeText: 'Rail Shooter',
      },
      howToSteps: [
        { title: 'Glide Along the Canyon Rail', caption: 'Move cleanly with A/D (or drag) dodging falling Powder Kegs before impact!' },
        { title: 'Lasso Bison Stamp Crates', caption: 'Click or tap floating Bison Crates to seal them—Gold Brands pay 2x!' },
        { title: 'Fire Triple Stampede Salvo', caption: 'Press Space / Shift for a 3-way Lasso burst clearing overhead kegs and crates!' },
      ],
      loadAssets: loadBisonStampAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawBisonStampScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(124,45,18,0.48)', 'rgba(20,7,3,0.9)', 0, 0);
        drawCutoutSprite(g, assets.prop, w * 0.65, h * 0.34, 42, 42);
        drawCutoutSprite(g, assets.hero, w * 0.45 + Math.sin(tSec * 2.5) * 40, h * 0.72, 48, 48);
      },
      pointerDown: (_sim, p) => [1, Math.max(0, Math.min(BTS_W, Math.round(p.x))), Math.round(p.y)],
      pointerMove: (_sim, p, dragging) => (dragging ? [0, Math.max(0, Math.min(BTS_W, Math.round(p.x))), 0] : null),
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
      onFx: (fx, fxEngine, volume) => handleBisonStampFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Stars', value: `${'⭐'.repeat(sim.stars)}${'·'.repeat(Math.max(0, 3 - sim.stars))}`, tone: sim.stars === 1 ? 'bad' : 'good' },
        { label: 'Salvo', value: sim.salvoCdMs <= 0 ? 'Ready' : `${(sim.salvoCdMs / 1000).toFixed(1)}s`, tone: 'accent' },
        { label: 'Stamped', value: `${sim.stamped}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Canyon Crates Sealed',
        statValue: `${sim.stamped} crates • ${sim.kegsCleared} kegs popped`,
        tip:
          sim.stars <= 0
            ? 'Dodge side-to-side whenever red Powder Kegs cross mid-screen or pop them mid-air!'
            : sim.score >= target
              ? 'Master Trailboss! Triple Stampede Salvos over Gold Brands maintain x6 combos.'
              : 'Target Gold Brand Crates first right as Triple Stampede comes off cooldown.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.kegs.length * 0.05, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
