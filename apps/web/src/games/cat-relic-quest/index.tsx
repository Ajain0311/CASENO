import { useMemo } from 'react';
import { CAT_RELIC_QUEST, type CatRelicQuestSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCatAssets, type CatAssets } from './assets';
import { CatPhaserBridge } from './scene';

export default function CatRelicQuestGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, CatRelicQuestSim, CatAssets>>(
    () => ({
      def: CAT_RELIC_QUEST,
      theme: {
        accent: '#facc15',
        accentSecondary: '#c084fc',
        bgGradient: 'radial-gradient(circle at 50% 30%, #581c87, #0a0514 82%)',
        backdrop: 'linear-gradient(180deg, #581c87, #0a0514)',
        tagline: '360° Bastet Moonblade Arena • Sphinx Shrines & Claw Nova',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Sweep Your Moonbeam Cone', caption: 'Shadow Scarabs solidify inside your golden beam taking double Moonbolt damage!' },
        { title: 'Light Sealed Sphinx Shrines', caption: 'Clear Shrines & Statues to drop Relics upgrading into Lv.3 Triple Moonbolts.' },
        { title: 'Trigger Bastet Claw Nova', caption: 'Press Space / Shift when surrounded to slash every raider within 225px!' },
      ],
      loadAssets: loadCatAssets,
      createSceneBridge: () => new CatPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(88,28,135,0.52)', 'rgba(10,5,20,0.9)', 0, 0);
        const hx = w * 0.36, hy = h * 0.56;
        g.fillStyle = 'rgba(250,204,21,0.28)';
        g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, 120, -0.35 + Math.sin(tSec * 2) * 0.25, 0.35 + Math.sin(tSec * 2) * 0.25); g.closePath(); g.fill();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 52, 52);
      },
      hud: (sim) => [
        { label: 'Lives', value: `${'🐾'.repeat(sim.lives)}${'·'.repeat(Math.max(0, 3 - sim.lives))}`, tone: sim.lives === 1 ? 'bad' : 'good' },
        { label: 'Moonbolt', value: `Lv.${sim.moonLv}`, tone: 'accent' },
        { label: 'Slain', value: `${sim.slain}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Scarabs & Shrines Cleared',
        statValue: `${sim.slain} slain • ${sim.shrinesLit} shrines`,
        tip:
          sim.lives <= 0
            ? 'Sweep beams over approaching Scarabs so they solidify and burst cleanly!'
            : sim.score >= target
              ? 'Grand Guardian of Bastet! Triple Moonbolts plus Claw Novas melt whole waves.'
              : 'Collect Relic Drops immediately to upgrade into Lv.3 Triple Moonbolts.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.foes.length / 40, intensity: Math.min(1, 0.4 + sim.foes.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
