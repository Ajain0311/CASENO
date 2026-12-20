import { useMemo } from 'react';
import { CORAL_CIRCUIT_TRIALS, type CoralCircuitTrialsSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCoralCircuitAssets, type CoralCircuitAssets } from './assets';
import { CoralCircuitPhaserBridge } from './scene';

export default function CoralCircuitTrialsGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, CoralCircuitTrialsSim, CoralCircuitAssets>>(
    () => ({
      def: CORAL_CIRCUIT_TRIALS,
      theme: {
        accent: '#22d3ee',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #155e75, #04121a 82%)',
        backdrop: 'linear-gradient(180deg, #155e75, #04121a)',
        tagline: '360° Reef Turbine Arena • Nautilus Magnet & Tidal Pulse',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Surf Reef Currents in 360°', caption: 'Steer smoothly with WASD / pointer drag collecting glowing Neon Pearls!' },
        { title: 'Grab Abyssal Conches', caption: 'Trigger a 245px Magnetic Vortex pulling nearby pearls right to your diver.' },
        { title: 'Unleash Tidal Pulse', caption: 'Press Space / Shift when Venom Spines close in to knock back hazards within 190px!' },
      ],
      loadAssets: loadCoralCircuitAssets,
      createSceneBridge: () => new CoralCircuitPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(21,94,117,0.5)', 'rgba(4,18,26,0.9)', 0, 0);
        const hx = w * 0.42 + Math.cos(tSec * 2.4) * 32, hy = h * 0.54 + Math.sin(tSec * 2.4) * 18;
        g.strokeStyle = 'rgba(34,211,238,0.55)'; g.lineWidth = 2;
        g.beginPath(); g.arc(hx, hy, 54, 0, Math.PI * 2); g.stroke();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.46, 48, 48);
      },
      hud: (sim) => [
        { label: 'Bubbles', value: `${'🫧'.repeat(sim.bubbles)}${'·'.repeat(Math.max(0, 3 - sim.bubbles))}`, tone: sim.bubbles === 1 ? 'bad' : 'good' },
        { label: 'Magnet', value: sim.magnetMs > 0 ? `${(sim.magnetMs / 1000).toFixed(1)}s` : 'Ready', tone: 'accent' },
        { label: 'Pearls', value: `${sim.collected}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Neon Pearls Gathered',
        statValue: `${sim.collected} pearls • Best x${sim.bestStreak}`,
        tip:
          sim.bubbles <= 0
            ? 'Hit Space / Shift right before drifting Venom Spines reach you to repel them safely!'
            : sim.score >= target
              ? 'Master Reef Guardian! Abyssal Conch magnets carry effortless x6 sweeps.'
              : 'Prioritize Abyssal Conches immediately so nearby Pearls funnel cleanly.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.spines.length * 0.06, intensity: Math.min(1, 0.45 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
