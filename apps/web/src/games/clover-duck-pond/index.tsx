import { useMemo } from 'react';
import { CLOVER_DUCK_POND, type CloverDuckPondSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCloverAssets, type CloverAssets } from './assets';
import { CloverPhaserBridge } from './scene';

export default function CloverDuckPondGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, CloverDuckPondSim, CloverAssets>>(
    () => ({
      def: CLOVER_DUCK_POND,
      theme: {
        accent: '#34d399',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #065f46, #04120c 82%)',
        backdrop: 'linear-gradient(180deg, #065f46, #04120c)',
        tagline: 'Phaser Top-Down Stream Skiff • 4-Leaf Magnet & Splash',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Ride the Pond Currents', caption: 'Steer against gentle water drift using WASD/Arrows or pointer drag!' },
        { title: 'Trigger Rainbow Magnet', caption: 'Scoop glowing Gold 4-Leaf Clovers to magnetize Clovers and swim invulnerably!' },
        { title: 'Hydro-Splash Snapping Pike', caption: 'Press Space/Shift when Pike close in to stun and knock them backward.' },
      ],
      loadAssets: loadCloverAssets,
      createSceneBridge: () => new CloverPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(6,95,70,0.5)', 'rgba(4,18,12,0.9)', 0, 0);
        const hx = w * 0.4 + Math.cos(tSec * 2.8) * 32;
        const hy = h * 0.56 + Math.sin(tSec * 3.5) * 16;
        drawCutoutSprite(g, assets.hero, hx, hy, 52, 52);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 42, 42);
      },
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Clovers', value: `${sim.cloversFound}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Clovers Gathered',
        statValue: `${sim.cloversFound} clovers`,
        tip:
          sim.hearts <= 0
            ? 'Hit Space/Shift Hydro-Splash whenever red Pike swim close to your duck!'
            : sim.score >= target
              ? 'Lucky Clover Master! Golden 4-Leaf magnets make gathering streaks effortless.'
              : 'Prioritize glowing Golden 4-Leaf Clovers to ignite Rainbow Magnet Rush.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.pikes.length / 20, intensity: sim.rainbowMs > 0 ? 0.85 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
