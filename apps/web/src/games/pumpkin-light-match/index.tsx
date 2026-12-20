import { useMemo } from 'react';
import { PUMPKIN_LIGHT_MATCH, type PumpkinLightMatchSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadPumpkinAssets, type PumpkinAssets } from './assets';
import { PumpkinPhaserBridge } from './scene';

export default function PumpkinLightMatchGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, PumpkinLightMatchSim, PumpkinAssets>>(
    () => ({
      def: PUMPKIN_LIGHT_MATCH,
      theme: {
        accent: '#f97316',
        accentSecondary: '#84cc16',
        bgGradient: 'radial-gradient(circle at 50% 30%, #7c2d12, #0b0503 82%)',
        backdrop: 'linear-gradient(180deg, #7c2d12, #0b0503)',
        tagline: '360° Hollow Harvester • Lantern Shrines & Harvest Flare',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Aim Your Jack-o-Lantern Cone', caption: 'Shadow Crows & Golems caught inside your amber beam take 2x Ember damage!' },
        { title: 'Ignite Pumpkin Shrines', caption: 'Light sealed Pumpkins to drop Candy Upgrades unlocking Lv.3 Triple Embers.' },
        { title: 'Unleash Harvest Flare', caption: 'Press Space / Shift when surrounded to blast every raider within 225px!' },
      ],
      loadAssets: loadPumpkinAssets,
      createSceneBridge: () => new PumpkinPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(124,45,18,0.52)', 'rgba(11,5,3,0.9)', 0, 0);
        const hx = w * 0.36, hy = h * 0.56;
        g.fillStyle = 'rgba(249,115,22,0.28)';
        g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, 120, -0.35 + Math.sin(tSec * 2) * 0.25, 0.35 + Math.sin(tSec * 2) * 0.25); g.closePath(); g.fill();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 52, 52);
      },
      hud: (sim) => [
        { label: 'Candles', value: `${'🕯️'.repeat(sim.candles)}${'·'.repeat(Math.max(0, 3 - sim.candles))}`, tone: sim.candles === 1 ? 'bad' : 'good' },
        { label: 'Ember', value: `Lv.${sim.emberLv}`, tone: 'accent' },
        { label: 'Slain', value: `${sim.slain}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Crows & Shrines Cleared',
        statValue: `${sim.slain} slain • ${sim.lanternsLit} pumpkins lit`,
        tip:
          sim.candles <= 0
            ? 'Sweep your amber beam across incoming Shadow Crows so every bolt strikes for 2x Ember damage!'
            : sim.score >= target
              ? 'Lord of the Hollow! Triple Ember spreads plus Harvest Flares clear full packs.'
              : 'Collect dropped Upgrade Candies right away to reach Lv.3 Triple Ember Bolts.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.foes.length / 40, intensity: Math.min(1, 0.4 + sim.foes.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
