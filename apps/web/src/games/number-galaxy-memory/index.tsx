import { useMemo } from 'react';
import { NUMBER_GALAXY_MEMORY, type NumberGalaxyMemorySim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadGalaxyAssets, type GalaxyAssets } from './assets';
import { GalaxyPhaserBridge } from './scene';

export default function NumberGalaxyMemoryGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, NumberGalaxyMemorySim, GalaxyAssets>>(
    () => ({
      def: NUMBER_GALAXY_MEMORY,
      theme: {
        accent: '#a855f7',
        accentSecondary: '#fef08a',
        bgGradient: 'radial-gradient(circle at 50% 30%, #4c1d95, #070514 82%)',
        backdrop: 'linear-gradient(180deg, #4c1d95, #070514)',
        tagline: 'Phaser 360° Nebula Echolocation • Rune Reveals & Stuns',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Sonar-Reveal Astral Runes', caption: 'Dim runes pay double once revealed by your pulsing 290px Sonar Echo Wave!' },
        { title: 'Trigger Echo Pulses (Space)', caption: 'Press Space/Shift to reveal hidden galaxies around you AND stun chasing Void Wraiths.' },
        { title: 'Chain Homing Strikes', caption: 'Collecting any Nebula Rune damages nearby Wraiths cleanly while ramping your x6 streak.' },
      ],
      loadAssets: loadGalaxyAssets,
      createSceneBridge: () => new GalaxyPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(76,29,149,0.5)', 'rgba(7,5,20,0.92)', 0, 0);
        g.strokeStyle = 'rgba(192,132,252,0.55)'; g.lineWidth = 3;
        g.beginPath(); g.arc(w * 0.4, h * 0.54, 40 + (tSec * 40) % 60, 0, Math.PI * 2); g.stroke();
        drawCutoutSprite(g, assets.hero, w * 0.4, h * 0.54, 52, 52);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.5, 44, 44);
      },
      hud: (sim) => [
        { label: 'Hull', value: `${'♥'.repeat(sim.hulls)}${'♡'.repeat(Math.max(0, 3 - sim.hulls))}`, tone: sim.hulls === 1 ? 'bad' : 'good' },
        { label: 'Runes', value: `${sim.runesCollected}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Nebula Runes Synced',
        statValue: `${sim.runesCollected} runes`,
        tip:
          sim.hulls <= 0
            ? 'Tap Space/Shift Echo Pulse early to stun crimson Void Wraiths before they touch your ship!'
            : sim.score >= target
              ? 'Galactic Navigator! Echo-revealed Runes plus x6 chains soar past targets.'
              : 'Pulse Sonar Echo before sweeping through dimmed Runes for nearly double score per pickup.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.wraiths.length / 24, intensity: sim.echoFxMs > 0 ? 0.88 : 0.46 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
