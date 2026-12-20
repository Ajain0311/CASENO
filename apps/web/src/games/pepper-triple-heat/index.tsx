import { useMemo } from 'react';
import { PEPPER_TRIPLE_HEAT, type PepperTripleHeatSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadPepperAssets, type PepperAssets } from './assets';
import { PepperPhaserBridge } from './scene';

export default function PepperTripleHeatGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, PepperTripleHeatSim, PepperAssets>>(
    () => ({
      def: PEPPER_TRIPLE_HEAT,
      theme: {
        accent: '#ef4444',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #991b1b, #140404 82%)',
        backdrop: 'linear-gradient(180deg, #991b1b, #140404)',
        tagline: '360° Volcanic Skillet Arena • Salsa Magnet & Scoville Blast',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Surf the Volcanic Skillet', caption: 'Steer 360° with WASD / pointer drag scooping Searing Chilies cleanly!' },
        { title: 'Grab Golden Salsa Relics', caption: 'Ignite a 245px Magnetic Vortex pulling nearby chilies straight into your pan.' },
        { title: 'Fire Triple Scoville Blast', caption: 'Press Space / Shift when Cleavers close in to shatter-knock back blades within 190px!' },
      ],
      loadAssets: loadPepperAssets,
      createSceneBridge: () => new PepperPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(153,27,27,0.5)', 'rgba(20,4,4,0.9)', 0, 0);
        const hx = w * 0.42 + Math.cos(tSec * 2.4) * 32, hy = h * 0.54 + Math.sin(tSec * 2.4) * 18;
        g.strokeStyle = 'rgba(250,204,21,0.55)'; g.lineWidth = 2;
        g.beginPath(); g.arc(hx, hy, 54, 0, Math.PI * 2); g.stroke();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.46, 48, 48);
      },
      hud: (sim) => [
        { label: 'Mitts', value: `${'🧤'.repeat(sim.mitts)}${'·'.repeat(Math.max(0, 3 - sim.mitts))}`, tone: sim.mitts === 1 ? 'bad' : 'good' },
        { label: 'Magnet', value: sim.magnetMs > 0 ? `${(sim.magnetMs / 1000).toFixed(1)}s` : 'Ready', tone: 'accent' },
        { label: 'Chilies', value: `${sim.collected}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Chilies Seared',
        statValue: `${sim.collected} chilies • Best x${sim.bestStreak}`,
        tip:
          sim.mitts <= 0
            ? 'Hit Space / Shift right before spinning Cleavers clip your pan to knock them backward safely!'
            : sim.score >= target
              ? 'Master Volcanic Chef! Golden Salsa Vortex chains lock effortless x6 multiplier runs.'
              : 'Prioritize Gold Salsa Chilies first so nearby clusters fly right into your pan.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.cleavers.length * 0.06, intensity: Math.min(1, 0.45 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
