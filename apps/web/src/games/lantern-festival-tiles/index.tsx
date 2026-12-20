import { useMemo } from 'react';
import { LANTERN_FESTIVAL_TILES, type LanternFestivalTilesSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadLanternAssets, type LanternAssets } from './assets';
import { LanternPhaserBridge } from './scene';

export default function LanternFestivalTilesGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, LanternFestivalTilesSim, LanternAssets>>(
    () => ({
      def: LANTERN_FESTIVAL_TILES,
      theme: {
        accent: '#34d399',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #064e3b, #04120c 82%)',
        backdrop: 'linear-gradient(180deg, #064e3b, #04120c)',
        tagline: 'Phaser River Festival Weaver • Match-3 Sky Salvos & Wakes',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Weave River Currents', caption: 'Steer Dragon Skiff across twilight waters using WASD/Arrows or pointer drag.' },
        { title: 'Ignite 3-Lantern Salvos', caption: 'Collect 3 identical Crimson, Gold, or Jade lanterns in your Tray for explosive Sky Salvos!' },
        { title: 'Deflect Firecracker Barges', caption: 'Press Space/Shift when red Firecracker Barges approach for a 200px Hydro Wake knockback!' },
      ],
      loadAssets: loadLanternAssets,
      createSceneBridge: () => new LanternPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(6,78,59,0.5)', 'rgba(4,18,12,0.92)', 0, 0);
        drawCutoutSprite(g, assets.hero, w * 0.38 + Math.sin(tSec * 2.5) * 20, h * 0.56, 52, 52);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 44, 44);
      },
      hud: (sim) => [
        { label: 'Hull', value: `${'♥'.repeat(sim.hulls)}${'♡'.repeat(Math.max(0, 3 - sim.hulls))}`, tone: sim.hulls === 1 ? 'bad' : 'good' },
        { label: 'Salvos', value: `${sim.salvos}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Festival Sky Salvos',
        statValue: `${sim.salvos} salvos`,
        tip:
          sim.hulls <= 0
            ? 'Hit Space/Shift Hydro Wake cleanly whenever speeding red Firecracker Barges approach!'
            : sim.score >= target
              ? 'Festival Sovereign! Matching 3-of-a-Kind Lantern Trios rockets streaks to x6.'
              : 'Collect 3 matching Crimson, Gold, or Jade lanterns back-to-back to avoid overwriting your tray.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.barges.length / 24, intensity: sim.wakeFxMs > 0 ? 0.88 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
