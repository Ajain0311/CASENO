import { useMemo } from 'react';
import { MOONLIGHT_BINGO_GRID, type MoonlightBingoGridSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadMoonlightAssets, type MoonlightAssets } from './assets';
import { handleMoonlightFx } from './fx';
import { drawMoonlightScene, hitMoonlightAction } from './scene';

export default function MoonlightBingoGridGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, MoonlightBingoGridSim, Record<string, never>, MoonlightAssets>>(
    () => ({
      def: MOONLIGHT_BINGO_GRID,
      theme: {
        accent: '#c084fc',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e1b4b, #060918 82%)',
        backdrop: 'linear-gradient(180deg, #1e1b4b, #060918)',
        tagline: '6×12 Lunar Matrix Cascade • Chain Combos & Hard Slams',
        badgeText: 'Matrix Cascade',
      },
      howToSteps: [
        { title: 'Steer & Rotate Falling Pairs', caption: 'Move A/D (or tap left/right) and rotate with W/Up to align matching Moonlight Gems!' },
        { title: 'Connect 4+ Matching Symbols', caption: 'Link 4 or more same-colored Moons, Stars, Suns or Blossoms orthogonally to shatter!' },
        { title: 'Chain Gravity Cascades', caption: 'Hit Space / Down (or tap bottom slam) for bonus drop points and trigger x6 Gravity Chains!' },
      ],
      loadAssets: loadMoonlightAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawMoonlightScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(30,27,75,0.5)', 'rgba(6,9,24,0.9)', 0, 0);
        for (let i = 0; i < 4; i++) {
          g.fillStyle = step >= 1 ? '#facc15' : '#7c3aed';
          g.beginPath();
          g.roundRect(w * 0.32 + i * 38, h * 0.56 + (i === 0 ? Math.sin(tSec * 4) * 10 : 0), 32, 32, 7);
          g.fill();
        }
      },
      pointerDown: (sim, p) => hitMoonlightAction(p.x, p.y, sim),
      keyDown: (_sim, key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') return [0, 0, 0];
        if (key === 'ArrowRight' || key === 'd' || key === 'D') return [1, 0, 0];
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [2, 0, 0];
        if (key === ' ' || key === 'ArrowDown' || key === 's' || key === 'S') return [3, 0, 0];
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleMoonlightFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Clears', value: `${sim.clears}`, tone: 'accent' },
        { label: 'Chains', value: `${sim.chains}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Lunar Matrix Gems Cleared',
        statValue: `${sim.clears} gems • ${sim.chains} cascades`,
        tip:
          sim.clears === 0
            ? 'Drop matching colors onto existing stacks—4 touching horizontally or vertically burst cleanly!'
            : sim.score >= target
              ? 'Master Lunar Architect! Multi-step gravity cascades lock in x6 chain bonuses effortlessly.'
              : 'Stage an upper pair above a 3-stack before hard-dropping to trigger a double gravity chain.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + Math.min(0.6, sim.chains * 0.04), intensity: Math.min(1, 0.35 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
