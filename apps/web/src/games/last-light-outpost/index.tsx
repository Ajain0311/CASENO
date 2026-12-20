import { useMemo } from 'react';
import {
  LAST_LIGHT_OUTPOST,
  OUTPOST_H,
  OUTPOST_W,
  type LastLightOutpostSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadOutpostAssets, type OutpostAssets } from './assets';
import { OutpostPhaserBridge } from './scene';

export default function LastLightOutpostGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, LastLightOutpostSim, OutpostAssets>>(
    () => ({
      def: LAST_LIGHT_OUTPOST,
      theme: {
        accent: '#06b6d4',
        accentSecondary: '#fef08a',
        bgGradient: 'radial-gradient(circle at 50% 30%, #083344, #040914 82%)',
        backdrop: 'linear-gradient(180deg, #083344, #040914)',
        tagline: '360° Neon Railgun Defense • Pierce Combos & EMP Nova',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Orbit the Power Core', caption: 'Move with WASD/Arrows around the glowing Outpost Core—never let drones reach it!' },
        { title: 'Line Up Railgun Pierces', caption: 'Click/tap anywhere (or hold) to blast a hyper-beam piercing every drone in one line!' },
        { title: 'Trigger EMP Nova', caption: 'Charge kills to 100% then press Space/Shift to vaporize the entire wave!' },
      ],
      loadAssets: loadOutpostAssets,
      createSceneBridge: () => new OutpostPhaserBridge(),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(8,51,68,0.55)', 'rgba(4,9,20,0.92)', 0, 0);
        const hx = w * 0.34 + Math.cos(tSec * 2) * 18;
        const hy = h * 0.54 + Math.sin(tSec * 2) * 18;
        g.strokeStyle = '#22d3ee';
        g.lineWidth = step === 1 ? 5 : 2;
        g.beginPath();
        g.moveTo(hx, hy);
        g.lineTo(w * 0.85, h * 0.44);
        g.stroke();
        drawCutoutSprite(g, assets.hero, hx, hy, 48, 48);
        drawCutoutSprite(g, assets.prop, w * 0.65, h * 0.52, 46, 46);
      },
      hud: (sim) => [
        { label: 'Core HP', value: `${'🛡'.repeat(sim.coreShields)}${'♡'.repeat(Math.max(0, 3 - sim.coreShields))}`, tone: sim.coreShields === 1 ? 'bad' : 'good' },
        { label: 'EMP', value: `${Math.min(100, Math.round(sim.empCharge))}%`, tone: sim.empCharge >= 100 ? 'accent' : 'good' },
        { label: 'Pierces', value: `${sim.multiPierces}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Multi-Drone Pierces',
        statValue: `${sim.multiPierces} rays • ${sim.kills} kills`,
        tip:
          sim.coreShields <= 0
            ? 'Position behind swarming lines so a single Railgun bolt pierces 3+ drones!'
            : sim.score >= target
              ? 'Outpost held! Keep EMP Nova ready for heavy Tank drone pushes.'
              : 'Line up shots across 2+ drones at once for massive Piercing Streak multipliers.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.drones.length / 36, intensity: Math.min(1, 0.4 + sim.drones.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  void OUTPOST_W;
  void OUTPOST_H;

  return <StarPhaserHost {...props} game={game} />;
}
