import { useMemo } from 'react';
import { NIGHT_CITADEL_MAZE, type NightCitadelMazeSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadNightCitadelAssets, type NightCitadelAssets } from './assets';
import { NightCitadelPhaserBridge } from './scene';

export default function NightCitadelMazeGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, NightCitadelMazeSim, NightCitadelAssets>>(
    () => ({
      def: NIGHT_CITADEL_MAZE,
      theme: {
        accent: '#c084fc',
        accentSecondary: '#fef08a',
        bgGradient: 'radial-gradient(circle at 50% 30%, #4c1d95, #070512 82%)',
        backdrop: 'linear-gradient(180deg, #4c1d95, #070512)',
        tagline: '360° Citadel Phantom Warden • Torchlight & Silver Ward Nova',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Sweep Your Violet Torchlight', caption: 'Incorporeal Citadel Wraiths take double damage inside your glowing torch cone!' },
        { title: 'Light Sealed Relic Braziers', caption: 'Ignite Braziers & banish Dusk Sentinels to grab Triple Arcane Spread Vials.' },
        { title: 'Trigger Silver Ward Nova', caption: 'Press Space / Shift when surrounded to shock-damage every phantom within 225px!' },
      ],
      loadAssets: loadNightCitadelAssets,
      createSceneBridge: () => new NightCitadelPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(76,29,149,0.52)', 'rgba(7,5,18,0.9)', 0, 0);
        const hx = w * 0.36, hy = h * 0.56;
        g.fillStyle = 'rgba(192,132,252,0.28)';
        g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, 120, -0.35 + Math.sin(tSec * 2) * 0.25, 0.35 + Math.sin(tSec * 2) * 0.25); g.closePath(); g.fill();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 52, 52);
      },
      hud: (sim) => [
        { label: 'Hearts', value: `${'💜'.repeat(sim.hearts)}${'·'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Lantern', value: `Lv.${sim.lanternLv}`, tone: 'accent' },
        { label: 'Banished', value: `${sim.banished}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Wraiths & Braziers Cleared',
        statValue: `${sim.banished} banished • ${sim.braziersLit} braziers`,
        tip:
          sim.hearts <= 0
            ? 'Keep Wraiths inside your glowing violet cone—they solidify and melt in half the shots!'
            : sim.score >= target
              ? 'Grand Citadel Warden! Triple Spread plus timed Silver Ward Novas erase whole hallways.'
              : 'Sweep toward golden Braziers early to unlock Lv.2 & Lv.3 Triple Spectral Bolts.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.wraiths.length / 40, intensity: Math.min(1, 0.4 + sim.wraiths.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
