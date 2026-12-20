import { useMemo } from 'react';
import { POLAR_COMPASS_BOARD, type PolarCompassBoardSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadPolarAssets, type PolarAssets } from './assets';
import { PolarPhaserBridge } from './scene';

export default function PolarCompassBoardGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, PolarCompassBoardSim, PolarAssets>>(
    () => ({
      def: POLAR_COMPASS_BOARD,
      theme: {
        accent: '#7dd3fc',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #0369a1, #041220 82%)',
        backdrop: 'linear-gradient(180deg, #0369a1, #041220)',
        tagline: 'Phaser Arctic Icebreaker • Aurora Magnets & Thermal Pulse',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Pilot Against Arctic Gales', caption: 'Steer with WASD / pointer drag around jagged drifting Icebergs toward Compass Beacons.' },
        { title: 'Trigger Aurora Magnet Rush', caption: 'Scoop Gold Aurora Beacons to magnetize nearby Compass pickups right to your hull!' },
        { title: 'Fire Thermal Ice Shatter', caption: 'Press Space or Shift to blast nearby drifting Icebergs and gain instant safety clearance.' },
      ],
      loadAssets: loadPolarAssets,
      createSceneBridge: () => new PolarPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(3,105,161,0.48)', 'rgba(4,18,32,0.9)', 0, 0);
        const hx = w * 0.44 + Math.cos(tSec * 2.5) * 32, hy = h * 0.56 + Math.sin(tSec * 2.5) * 14;
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.44, 52, 52);
      },
      hud: (sim) => [
        { label: 'Hulls', value: `${'🧊'.repeat(sim.hulls)}${'·'.repeat(Math.max(0, 3 - sim.hulls))}`, tone: sim.hulls === 1 ? 'bad' : 'good' },
        { label: 'Magnet', value: sim.magnetMs > 0 ? `${Math.ceil(sim.magnetMs / 1000)}s` : 'READY', tone: sim.magnetMs > 0 ? 'accent' : 'good' },
        { label: 'Beacons', value: `${sim.collected}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Compass Beacons Salvaged',
        statValue: `${sim.collected} beacons • ${sim.hulls} hulls left`,
        tip:
          sim.hulls <= 0
            ? 'Hit Space/Shift early whenever two drifting Icebergs pinch your lane!'
            : sim.score >= target
              ? 'Master Polar Captain! Magnet Rush sweeps turn dense clusters into x6 streaks.'
              : 'Prioritize glowing Gold Aurora Beacons to magnetize surrounding pickups.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.bergs.length / 24, intensity: sim.magnetMs > 0 ? 0.9 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
