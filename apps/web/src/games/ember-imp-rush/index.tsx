import { useMemo } from 'react';
import { EMBER_IMP_RUSH, IMP_H, IMP_W, type EmberImpRushSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadEmberImpAssets, type EmberImpAssets } from './assets';
import { EmberImpPhaserBridge } from './scene';

export default function EmberImpRushGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, EmberImpRushSim, EmberImpAssets>>(
    () => ({
      def: EMBER_IMP_RUSH,
      theme: {
        accent: '#fb923c',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #431407, #0a0403 82%)',
        backdrop: 'linear-gradient(180deg, #431407, #0a0403)',
        tagline: '360° Volcanic Twin-Stick Arena Shooter',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Fly Free in 360°', caption: 'Steer Cinder anywhere across the volcanic kiln using WASD/Arrows or pointer drag!' },
        { title: 'Twin-Stick Fire & Upgrades', caption: 'Heat-cannons aim toward your cursor (or nearest mob). Grab Cyan Shards for Triple Spread!' },
        { title: 'Flame Dash & Bosses', caption: 'Press Space/Shift for Flame-Ring Dash through packs and shatter Kiln Core Bosses.' },
      ],
      loadAssets: loadEmberImpAssets,
      createSceneBridge: () => new EmberImpPhaserBridge(),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(67,20,7,0.55)', 'rgba(18,6,4,0.9)', 0, 0);
        const ix = w * 0.4 + Math.cos(tSec * 3) * 24;
        const iy = h * 0.55 + Math.sin(tSec * 4) * 16;
        drawCutoutSprite(g, assets.hero, ix, iy, 42, 42, 0);
        g.fillStyle = '#fde047';
        for (let b = 0; b < 3; b += 1) {
          const bx = ix + 25 + ((tSec * 120 + b * 25) % 85);
          g.beginPath();
          g.arc(bx, iy + (b - 1) * (step === 1 ? 10 : 0), 4, 0, Math.PI * 2);
          g.fill();
        }
      },
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Lv', value: `${sim.weaponLevel}`, tone: 'accent' },
        { label: 'Kills', value: `${sim.kills}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Furnace Enemies Slain',
        statValue: `${sim.kills}`,
        tip:
          sim.hearts <= 0
            ? 'Use Space/Shift Flame-Ring Dash to escape tight swarms cleanly!'
            : sim.score >= target
              ? 'Scorching mastery! Blue Ember Shards unlock Triple Spread cannons.'
              : 'Collect dropped XP shards fast to hold your x6 Inferno multiplier.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.enemies.length / 40, intensity: Math.min(1, 0.45 + sim.enemies.length * 0.04) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  // Use IMP_W / IMP_H reference so constants stay imported cleanly
  void IMP_W;
  void IMP_H;

  return <StarPhaserHost {...props} game={game} />;
}
