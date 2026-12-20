import { useMemo, useRef } from 'react';
import { PRAIRIE_BISON_RUN, type PrairieBisonRunSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadBisonAssets, type BisonAssets } from './assets';
import { handleBisonFx } from './fx';
import { drawBisonScene } from './scene';

export default function PrairieBisonRunGame(props: GameEngineProps) {
  const steerYRef = useRef(280);
  const lastLogYRef = useRef(280);

  const game = useMemo<StarClientGame<never, PrairieBisonRunSim, Record<string, never>, BisonAssets>>(
    () => ({
      def: PRAIRIE_BISON_RUN,
      theme: {
        accent: '#f59e0b',
        accentSecondary: '#fde68a',
        bgGradient: 'radial-gradient(circle at 50% 30%, #451a03, #0d0603 78%)',
        backdrop: 'linear-gradient(180deg, #451a03, #0d0603)',
        tagline: 'Rodeo Stampede Herd-Smasher & Wagon Chase',
        badgeText: 'Stampede Action',
      },
      howToSteps: [
        { title: 'Build a Living Herd', caption: 'Steer smoothly up/down to rescue stray calves—up to 6 bison gallop in your formation!' },
        { title: 'Lasso Vault Hazards', caption: 'Click or press Space to spin a Lasso Vault right over granite boulders and dynamite!' },
        { title: 'Smash Bandit Wagons', caption: 'Charge straight into wooden crates & Bandit Wagons to smash them with full herd power!' },
      ],
      loadAssets: loadBisonAssets,
      draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) => {
        drawBisonScene(g, sim, nowMs, reducedMotion, low, assets);
      },
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(78,34,12,0.5)', 'rgba(28,12,6,0.9)', 0, 0);
        const by = step === 1 ? h * 0.56 - Math.abs(Math.sin(tSec * 4)) * 28 : h * 0.58;
        drawCutoutSprite(g, assets.hero, w * 0.34, by, 44, 44, 0);
        drawCutoutSprite(g, assets.hero, w * 0.22, by + 16, 30, 30, 0);
        g.fillStyle = '#b45309';
        g.fillRect(w * 0.66, h * 0.5 - 14, 34, 28);
      },
      pointerDown: (_sim, p) => {
        steerYRef.current = Math.round(p.y);
        lastLogYRef.current = steerYRef.current;
        return [[0, 0, steerYRef.current], [1, 0, steerYRef.current]];
      },
      pointerMove: (_sim, p) => {
        const y = Math.round(p.y);
        steerYRef.current = y;
        if (Math.abs(y - lastLogYRef.current) >= 14) {
          lastLogYRef.current = y;
          return [0, 0, y];
        }
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Enter') return [1, 0, steerYRef.current];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) dir -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) dir += 1;
        if (dir !== 0) {
          steerYRef.current = Math.max(80, Math.min(485, steerYRef.current + dir * 16));
          if (Math.abs(steerYRef.current - lastLogYRef.current) >= 10) {
            lastLogYRef.current = steerYRef.current;
            return [0, 0, steerYRef.current];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleBisonFx(fx, fxEngine, volume);
      },
      hud: (sim) => [
        { label: 'Herd', value: `${sim.herd}/6`, tone: sim.herd === 1 ? 'bad' : 'good' },
        { label: 'Wagons', value: `${sim.wagonsSmashed}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Bandit Wagons Rammed',
        statValue: `${sim.wagonsSmashed}`,
        tip:
          sim.herd <= 0
            ? 'Click or press Space right before boulders & dynamite to Lasso Vault cleanly over them!'
            : sim.score >= target
              ? 'Thunderous stampede! A 6-bison herd multiplies every smashed wagon.'
              : 'Sweep up every calf first—more bison mean bigger points every second!',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.herd * 0.05, intensity: Math.min(1, 0.4 + sim.herd * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
