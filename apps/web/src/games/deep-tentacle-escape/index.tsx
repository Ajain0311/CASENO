import { useMemo } from 'react';
import { DEEP_TENTACLE_ESCAPE, TENTACLE_H, TENTACLE_W, type DeepTentacleEscapeSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadTentacleAssets, type TentacleAssets } from './assets';
import { TentaclePhaserBridge } from './scene';

export default function DeepTentacleEscapeGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, DeepTentacleEscapeSim, TentacleAssets>>(
    () => ({
      def: DEEP_TENTACLE_ESCAPE,
      theme: {
        accent: '#22d3ee',
        accentSecondary: '#f43f5e',
        bgGradient: 'radial-gradient(circle at 50% 30%, #083344, #020814 82%)',
        backdrop: 'linear-gradient(180deg, #083344, #020814)',
        tagline: '360° Abyssal Kraken Boss & Bio-Shooter',
        badgeText: 'Phaser Abyss',
      },
      howToSteps: [
        { title: 'Swim Free in 360°', caption: 'Steer Inka anywhere across the deep trench using WASD/Arrows or pointer drag!' },
        { title: 'Sever Kraken Arms', caption: 'Blast the glowing yellow tentacle tips to sever Kraken arms for massive Pearl drops!' },
        { title: 'Ink Dash & Upgrades', caption: 'Press Space/Shift for Ink Cloud Dash and grab Gold Pearls for Bio-Cannon Lv3!' },
      ],
      loadAssets: loadTentacleAssets,
      createSceneBridge: () => new TentaclePhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(8,51,68,0.55)', 'rgba(2,8,20,0.9)', 0, 0);
        const sx = w * 0.42 + Math.sin(tSec * 3) * 18;
        const sy = h * 0.55;
        drawCutoutSprite(g, assets.hero, sx, sy, 42, 42, 0);
        g.strokeStyle = '#fb7185';
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(w, sy - 10);
        g.lineTo(w * 0.72, sy + Math.sin(tSec * 6) * 8);
        g.stroke();
        g.fillStyle = '#fde047';
        g.beginPath();
        g.arc(w * 0.72, sy + Math.sin(tSec * 6) * 8, 7, 0, Math.PI * 2);
        g.fill();
      },
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Arms', value: `${sim.severed}`, tone: 'accent' },
        { label: 'Cannon', value: `Lv${sim.cannonLv}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Kraken Arms Severed',
        statValue: `${sim.severed}`,
        tip:
          sim.hearts <= 0
            ? 'Aim directly at the glowing yellow tip of lunging tentacles to sever them fast!'
            : sim.score >= target
              ? 'Master of the abyss! Severed tentacles drop Golden Upgrade Pearls.'
              : 'Keep moving in wide circles around the trench while firing toward tentacle tips.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.arms.length * 0.08, intensity: Math.min(1, 0.45 + sim.arms.length * 0.12) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  void TENTACLE_W;
  void TENTACLE_H;

  return <StarPhaserHost {...props} game={game} />;
}
