import { useMemo } from 'react';
import { TROPICAL_FRUIT_CLUSTERS, type TropicalFruitClustersSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadTropicalAssets, type TropicalAssets } from './assets';
import { TropicalPhaserBridge } from './scene';

export default function TropicalFruitClustersGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, TropicalFruitClustersSim, TropicalAssets>>(
    () => ({
      def: TROPICAL_FRUIT_CLUSTERS,
      theme: {
        accent: '#facc15',
        accentSecondary: '#fb7185',
        bgGradient: 'radial-gradient(circle at 50% 30%, #047857, #031510 82%)',
        backdrop: 'linear-gradient(180deg, #047857, #031510)',
        tagline: 'Phaser Lagoon Blender • Smoothie Magnet & Citrus Pulse',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Surf the Fiesta Lagoon', caption: 'Steer smoothly with WASD / pointer drag weaving between spinning crimson Tiki Blades.' },
        { title: 'Scoop Gold Smoothies', caption: 'Grab Gold Smoothies to trigger Magnet Vortex pulling all nearby Fruit Clusters right to you!' },
        { title: 'Unleash Citrus Pulse', caption: 'Press Space / Shift when swarmed to repel nearby Tiki Blades with a Citrus Shockwave!' },
      ],
      loadAssets: loadTropicalAssets,
      createSceneBridge: () => new TropicalPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(4,120,87,0.48)', 'rgba(3,21,16,0.9)', 0, 0);
        const hx = w * 0.44 + Math.cos(tSec * 2.5) * 32, hy = h * 0.56 + Math.sin(tSec * 2.5) * 14;
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.44, 52, 52);
      },
      hud: (sim) => [
        { label: 'Shields', value: `${'🥥'.repeat(sim.shields)}${'·'.repeat(Math.max(0, 3 - sim.shields))}`, tone: sim.shields === 1 ? 'bad' : 'good' },
        { label: 'Magnet', value: sim.magnetMs > 0 ? `${Math.ceil(sim.magnetMs / 1000)}s` : 'READY', tone: sim.magnetMs > 0 ? 'accent' : 'good' },
        { label: 'Fruit', value: `${sim.collected}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Lagoon Fruit Clusters',
        statValue: `${sim.collected} clusters • ${sim.shields} shields left`,
        tip:
          sim.shields <= 0
            ? 'Hit Space / Shift cleanly right before two spinning Tiki Blades cross paths!'
            : sim.score >= target
              ? 'Master Lagoon Blender! Magnet Vortex sweeps push effortless x6 Fiesta combos.'
              : 'Collect glowing Gold Smoothies first to magnetize entire lagoon clusters.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.blades.length / 24, intensity: sim.magnetMs > 0 ? 0.9 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
