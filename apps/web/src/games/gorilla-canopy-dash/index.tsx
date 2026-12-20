import { useMemo } from 'react';
import {
  GORILLA_CANOPY_DASH,
  type GorillaCanopyDashSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadGorillaAssets, type GorillaAssets } from './assets';
import { handleGorillaFx } from './fx';
import { drawGorillaScene } from './scene';

export default function GorillaCanopyDashGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, GorillaCanopyDashSim, Record<string, never>, GorillaAssets>>(
    () => ({
      def: GORILLA_CANOPY_DASH,
      theme: {
        accent: '#22c55e',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #064e3b, #04120c 82%)',
        backdrop: 'linear-gradient(180deg, #064e3b, #04120c)',
        tagline: 'Pendulum Vine Physics • Momentum Arcs & Banana Chains',
        badgeText: 'Vine Physics',
      },
      howToSteps: [
        { title: 'Time the Pendulum', caption: 'Watch Kong swing forward along each vine arc toward the dotted yellow trajectory.' },
        { title: 'Tap/Space to Fling', caption: 'Tap screen or press Space/W to launch Kong high through golden Banana arcs!' },
        { title: 'Snap Next Vine', caption: 'Tap again mid-air when passing beneath the next green Canopy Vine to latch seamlessly!' },
      ],
      loadAssets: loadGorillaAssets,
      draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) => {
        drawGorillaScene(g, sim, nowMs, reducedMotion, low, assets);
      },
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(6,78,59,0.5)', 'rgba(4,18,12,0.9)', 0, 0);
        const ax = w * 0.45, ay = h * 0.22;
        const ang = step === 0 ? Math.sin(tSec * 3) * 0.65 : 0.45;
        const kx = ax + Math.sin(ang) * 74;
        const ky = ay + Math.cos(ang) * 74;
        g.strokeStyle = '#4ade80';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(kx, ky);
        g.stroke();
        drawCutoutSprite(g, assets.prop, ax, ay, 48, 36);
        drawCutoutSprite(g, assets.hero, kx, ky, 52, 52);
      },
      pointerDown: (sim) => (sim.attachedAnchorId !== null ? [1, 0, 0] : [0, 0, 0]),
      keyDown: (sim, key) => {
        if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
          return sim.attachedAnchorId !== null ? [1, 0, 0] : [0, 0, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume, sim) => {
        handleGorillaFx(fx, fxEngine, volume, sim.scrollX);
      },
      hud: (sim) => [
        { label: 'Lives', value: `${'♥'.repeat(sim.lives)}${'♡'.repeat(Math.max(0, 3 - sim.lives))}`, tone: sim.lives === 1 ? 'bad' : 'good' },
        { label: 'Fruit', value: `${sim.fruitsCollected}`, tone: 'accent' },
        { label: 'Swings', value: `${sim.swings}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Canopy Fruits Snagged',
        statValue: `${sim.fruitsCollected} fruits • ${sim.swings} vines`,
        tip:
          sim.lives <= 0
            ? 'Release forward near the upswing peak so you clear canopy mist and Giant Wasps cleanly!'
            : sim.score >= target
              ? 'King of the Canopy! Golden banana arcs build x6 streak effortlessly.'
              : 'Aim flings through Banana bunches and snap the very next green vine on the upswing.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.swings * 0.02, intensity: sim.attachedAnchorId === null ? 0.85 : 0.45 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
