import { useMemo } from 'react';
import {
  WYRM_H,
  WYRM_SENTINEL_TRIAL,
  WYRM_W,
  type WyrmSentinelTrialSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadWyrmAssets, type WyrmAssets } from './assets';
import { WyrmPhaserBridge } from './scene';

export default function WyrmSentinelTrialGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, WyrmSentinelTrialSim, WyrmAssets>>(
    () => ({
      def: WYRM_SENTINEL_TRIAL,
      theme: {
        accent: '#ef4444',
        accentSecondary: '#34d399',
        bgGradient: 'radial-gradient(circle at 50% 30%, #7c2d12, #090403 82%)',
        backdrop: 'linear-gradient(180deg, #7c2d12, #090403)',
        tagline: '360° Dragonfire Nest Sentinel • Evolutions & Roar Sweep',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Guard the Egg Altar', caption: 'Soar around the cavern center with WASD/Arrows or drag—never let raiders reach the 3 Gems!' },
        { title: 'Collect Emerald Scales', caption: 'Snap up glowing Dragon Scales dropped by raiders to evolve Dragonfire into a 3-way Cone!' },
        { title: 'Unleash Dragon Roar', caption: 'Press Space/Shift when winged wyverns close in for a 230px Fiery Shockwave.' },
      ],
      loadAssets: loadWyrmAssets,
      createSceneBridge: () => new WyrmPhaserBridge(),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(124,45,18,0.5)', 'rgba(9,4,3,0.9)', 0, 0);
        const hx = w * 0.36 + Math.cos(tSec * 2.5) * 20;
        const hy = h * 0.54 + Math.sin(tSec * 3) * 14;
        g.fillStyle = '#f97316';
        for (let i = 0; i < (step === 1 ? 3 : 1); i++) {
          g.beginPath();
          g.arc(hx + 34 + ((tSec * 90 + i * 24) % 80), hy + (i - 1) * 12, 5, 0, Math.PI * 2);
          g.fill();
        }
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.54, 48, 48);
      },
      hud: (sim) => [
        { label: 'Altar', value: `${'💎'.repeat(sim.gems)}${'◇'.repeat(Math.max(0, 3 - sim.gems))}`, tone: sim.gems === 1 ? 'bad' : 'good' },
        { label: 'Flame', value: `Lv.${sim.flameLv}`, tone: 'accent' },
        { label: 'Slain', value: `${sim.slain}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Raiders Incinerated',
        statValue: `${sim.slain} foes`,
        tip:
          sim.gems <= 0
            ? 'Circle tightly around the Altar Gems and trigger Space/Shift Dragon Roar on Wyverns!'
            : sim.score >= target
              ? 'Mythic Wyrm Sentinel! Triple Dragonfire dominates the cavern.'
              : 'Collect green Wyrm Scales rapidly to keep Triple Cone flame and x6 combo.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.foes.length / 36, intensity: Math.min(1, 0.45 + sim.foes.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  void WYRM_W;
  void WYRM_H;

  return <StarPhaserHost {...props} game={game} />;
}
