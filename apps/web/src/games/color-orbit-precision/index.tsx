import { useMemo } from 'react';
import { COLOR_ORBIT_PRECISION, type ColorOrbitPrecisionSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadColorOrbitAssets, type ColorOrbitAssets } from './assets';
import { ColorOrbitPhaserBridge } from './scene';

const POLARITY_NAME = ['CYAN', 'AMBER', 'MAGENTA'] as const;

export default function ColorOrbitPrecisionGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, ColorOrbitPrecisionSim, ColorOrbitAssets>>(
    () => ({
      def: COLOR_ORBIT_PRECISION,
      theme: {
        accent: '#f43f5e',
        accentSecondary: '#22d3ee',
        bgGradient: 'radial-gradient(circle at 50% 30%, #312e81, #090716 82%)',
        backdrop: 'linear-gradient(180deg, #312e81, #090716)',
        tagline: 'Phaser 360° Chromatic Fighter • Polarity Shift & Prism Resonance',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Pilot Around the Chroma Core', caption: 'Steer freely with WASD/Arrows or drag toward matching colored Prism Orbs.' },
        { title: 'Shift Polarity (Space)', caption: 'Tap Space/Shift to cycle your shield between Cyan, Amber & Magenta matching Orbs!' },
        { title: 'Sync & Blast Novas', caption: 'Shifting right as matching Orbs cluster nearby detonates a 160px Prism Sync wave!' },
      ],
      loadAssets: loadColorOrbitAssets,
      createSceneBridge: () => new ColorOrbitPhaserBridge(),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(49,46,129,0.5)', 'rgba(9,7,22,0.9)', 0, 0);
        const cols = ['#22d3ee', '#f59e0b', '#f43f5e'];
        g.strokeStyle = cols[Math.floor(tSec + step) % 3]!; g.lineWidth = 4;
        g.beginPath(); g.arc(w * 0.4, h * 0.54, 34, 0, Math.PI * 2); g.stroke();
        drawCutoutSprite(g, assets.hero, w * 0.4, h * 0.54, 48, 48);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.52, 42, 42);
      },
      hud: (sim) => [
        { label: 'Shields', value: `${'🛡'.repeat(sim.shields)}${'×'.repeat(Math.max(0, 3 - sim.shields))}`, tone: sim.shields === 1 ? 'bad' : 'good' },
        { label: 'Mode', value: POLARITY_NAME[sim.polarity], tone: 'accent' },
        { label: 'Matched', value: `${sim.matched}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Chroma Orbs Synced',
        statValue: `${sim.matched} synced`,
        tip:
          sim.shields <= 0
            ? 'Flip Space/Shift early whenever a different-colored Orb drifts within range!'
            : sim.score >= target
              ? 'Master Prism Polarity! Chain-syncing nearby Orbs on flip racks up x6 streaks.'
              : 'Wait inside a cluster of same-colored Orbs and Shift into their hue for instant wave clears.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.orbs.length / 25, intensity: sim.novaFxMs > 0 ? 0.9 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
