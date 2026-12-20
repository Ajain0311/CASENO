import { useMemo } from 'react';
import { EIGHT_ARMED_REEF_RESCUE, type EightArmedReefRescueSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadOctoAssets, type OctoAssets } from './assets';
import { handleOctoFx } from './fx';
import { drawOctoScene } from './scene';

export default function EightArmedReefRescueGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, EightArmedReefRescueSim, Record<string, never>, OctoAssets>>(
    () => ({
      def: EIGHT_ARMED_REEF_RESCUE,
      theme: {
        accent: '#f43f5e',
        accentSecondary: '#22d3ee',
        bgGradient: 'radial-gradient(circle at 50% 30%, #134e4a, #051018 82%)',
        backdrop: 'linear-gradient(180deg, #134e4a, #051018)',
        tagline: 'Tentacle-Whip Slingshot • Fish Cages & Reef Eels',
        badgeText: 'Tentacle Physics',
      },
      howToSteps: [
        { title: 'Time the Underwater Swing', caption: 'Watch the Reef Octopus swing along Barnacle anchors toward the dotted blue launch arc.' },
        { title: 'Jet-Whip Through Cages', caption: 'Tap/Space on the upswing to fling straight through locked Clownfish Nets & Gold Cages!' },
        { title: 'Latch Forward Reef Rocks', caption: 'Tap again mid-swim near the next Barnacle Anchor while dodging patrolling Moray Eels.' },
      ],
      loadAssets: loadOctoAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawOctoScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(19,78,74,0.45)', 'rgba(5,16,24,0.9)', 0, 0);
        const ax = w * 0.45, ay = h * 0.24, ang = Math.sin(tSec * 3) * 0.65;
        const ox = ax + Math.sin(ang) * 72, oy = ay + Math.cos(ang) * 72;
        g.strokeStyle = '#fb7185'; g.lineWidth = 4; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ox, oy); g.stroke();
        drawCutoutSprite(g, assets.hero, ox, oy, 48, 48);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.56, 44, 44);
      },
      pointerDown: (sim) => (sim.attachedId !== null ? [1, 0, 0] : [0, 0, 0]),
      keyDown: (sim, key) => (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W' ? (sim.attachedId !== null ? [1, 0, 0] : [0, 0, 0]) : null),
      onFx: (fx, fxEngine, volume, sim) => handleOctoFx(fx, fxEngine, volume, sim.scrollX),
      hud: (sim) => [
        { label: 'Lives', value: `${'♥'.repeat(sim.lives)}${'♡'.repeat(Math.max(0, 3 - sim.lives))}`, tone: sim.lives === 1 ? 'bad' : 'good' },
        { label: 'Freed', value: `${sim.freedCount}`, tone: 'accent' },
        { label: 'Whips', value: `${sim.whips}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Fish Cages Smashed',
        statValue: `${sim.freedCount} cages • ${sim.whips} whips`,
        tip:
          sim.lives <= 0
            ? 'Release forward near the upper arc to glide cleanly above trench spikes and Moray Eels!'
            : sim.score >= target
              ? 'Master Reef Guardian! Double cage whips build x6 multipliers rapidly.'
              : 'Aim flings cleanly through hanging Cages and snap forward Barnacle anchors early.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.whips * 0.02, intensity: sim.attachedId === null ? 0.85 : 0.45 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
