import { useMemo } from 'react';
import { DESERT_LANTERN_QUEST, type DesertLanternQuestSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadDesertAssets, type DesertAssets } from './assets';
import { DesertPhaserBridge } from './scene';

export default function DesertLanternQuestGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, DesertLanternQuestSim, DesertAssets>>(
    () => ({
      def: DESERT_LANTERN_QUEST,
      theme: {
        accent: '#fbbf24',
        accentSecondary: '#f43f5e',
        bgGradient: 'radial-gradient(circle at 50% 30%, #78350f, #120802 82%)',
        backdrop: 'linear-gradient(180deg, #78350f, #120802)',
        tagline: '360° Oasis Dune Arena • Sunfire Bolts & Sandstorm Nova',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Navigate Midnight Dunes', caption: 'Move in 360° with WASD / pointer drag while aiming your Sunfire Lantern toward Djinn swarms.' },
        { title: 'Ignite Sealed Gold Shrines', caption: 'Light Shrines & slay Golems to drop Oil Vials—scoop gold Vials for Triple Sunfire Spread!' },
        { title: 'Unleash Sandstorm Nova', caption: 'Press Space or Shift when surrounded to blast every Djinn and Shrine within 225px!' },
      ],
      loadAssets: loadDesertAssets,
      createSceneBridge: () => new DesertPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(120,53,15,0.5)', 'rgba(18,8,2,0.9)', 0, 0);
        const hx = w * 0.36, hy = h * 0.56;
        g.fillStyle = 'rgba(251,191,36,0.28)';
        g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, 120, -0.35 + Math.sin(tSec * 2) * 0.25, 0.35 + Math.sin(tSec * 2) * 0.25); g.closePath(); g.fill();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 52, 52);
      },
      hud: (sim) => [
        { label: 'Hearts', value: `${'🔥'.repeat(sim.hearts)}${'·'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Lantern', value: `Lv.${sim.flameLv}`, tone: 'accent' },
        { label: 'Shrines', value: `${sim.shrinesLit}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Djinn Banished & Shrines Lit',
        statValue: `${sim.slain} slain • ${sim.shrinesLit} shrines`,
        tip:
          sim.hearts <= 0
            ? 'Circle-strafe slow Sandstone Golems while blasting glowing Gold Shrines for extra Oil Vials!'
            : sim.score >= target
              ? 'Sunfire Master! Triple-spread Flame Bolts plus timed Sandstorm Novas sweep the dunes.'
              : 'Collect dropped Vials right away to upgrade your Lantern Spread early.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.foes.length / 40, intensity: Math.min(1, 0.4 + sim.foes.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
