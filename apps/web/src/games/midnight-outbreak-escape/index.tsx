import { useMemo } from 'react';
import {
  MIDNIGHT_OUTBREAK_ESCAPE,
  OUTBREAK_H,
  OUTBREAK_W,
  type MidnightOutbreakEscapeSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadOutbreakAssets, type OutbreakAssets } from './assets';
import { OutbreakPhaserBridge } from './scene';

export default function MidnightOutbreakEscapeGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, MidnightOutbreakEscapeSim, OutbreakAssets>>(
    () => ({
      def: MIDNIGHT_OUTBREAK_ESCAPE,
      theme: {
        accent: '#a855f7',
        accentSecondary: '#fef08a',
        bgGradient: 'radial-gradient(circle at 50% 30%, #3b0764, #070510 82%)',
        backdrop: 'linear-gradient(180deg, #3b0764, #070510)',
        tagline: '360° Subway Torchlight Survival • Flashbang & Silver Rounds',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Navigate the Blackout', caption: 'Move freely in 360° with WASD/Arrows or pointer drag to kite swarms!' },
        { title: 'Shine Flashlight & Fire', caption: 'Aim your torchlight toward threats—auto-silver rounds upgrade with Purple Crates.' },
        { title: 'UV Flashbang Blast', caption: 'Press Space/Shift when surrounded to unleash a 210px UV Shockwave.' },
      ],
      loadAssets: loadOutbreakAssets,
      createSceneBridge: () => new OutbreakPhaserBridge(),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(59,7,100,0.62)', 'rgba(7,5,16,0.94)', 0, 0);
        const hx = w * 0.36 + Math.cos(tSec * 2.5) * 18;
        const hy = h * 0.56 + Math.sin(tSec * 3) * 14;
        g.save();
        g.fillStyle = 'rgba(254,240,138,0.28)';
        g.beginPath();
        g.moveTo(hx, hy);
        g.arc(hx, hy, 120, -0.35 + (step === 1 ? Math.sin(tSec * 3) * 0.25 : 0), 0.35);
        g.closePath();
        g.fill();
        g.restore();
        drawCutoutSprite(g, assets.hero, hx, hy, 52, 52);
        drawCutoutSprite(g, assets.prop, w * 0.7, h * 0.5, 48, 48);
      },
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Weapon', value: `Lv.${sim.weaponLv}`, tone: 'accent' },
        { label: 'Kills', value: `${sim.kills}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Outbreak Swarm Cleared',
        statValue: `${sim.kills} infected`,
        tip:
          sim.hearts <= 0
            ? 'Trigger Space/Shift UV Flashbang before brute walkers pin you in a corner!'
            : sim.score >= target
              ? 'Subway cleared! Keep Flashlight spreads locked onto purple Upgrade Crates.'
              : 'Collect green MedKits and purple Weapon Crates to stay at triple-spread.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.mobs.length / 40, intensity: Math.min(1, 0.4 + sim.mobs.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  void OUTBREAK_W;
  void OUTBREAK_H;

  return <StarPhaserHost {...props} game={game} />;
}
