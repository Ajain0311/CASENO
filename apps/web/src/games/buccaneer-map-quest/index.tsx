import { useMemo } from 'react';
import { BUCCANEER_MAP_QUEST, type BuccaneerMapQuestSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadBuccaneerAssets, type BuccaneerAssets } from './assets';
import { BuccaneerPhaserBridge } from './scene';

export default function BuccaneerMapQuestGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, BuccaneerMapQuestSim, BuccaneerAssets>>(
    () => ({
      def: BUCCANEER_MAP_QUEST,
      theme: {
        accent: '#fbbf24',
        accentSecondary: '#ef4444',
        bgGradient: 'radial-gradient(circle at 50% 30%, #155e75, #03131b 82%)',
        backdrop: 'linear-gradient(180deg, #155e75, #03131b)',
        tagline: '360° Corsair Naval Arena • Triple Cannons & Broadside Ring',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Helm the Corsair Sloop', caption: 'Sail in 360° with WASD / drag while your Deck Cannons fire cleanly toward the cursor.' },
        { title: 'Loot Cannon Upgrade Chests', caption: 'Sink Ghost Sloops & Galleons—scoop Gold Chests for Triple Spread Cannons!' },
        { title: 'Fire Broadside Ring Nova', caption: 'Press Space or Shift when swarmed to unleash a 360° Cannon Shockwave within 225px!' },
      ],
      loadAssets: loadBuccaneerAssets,
      createSceneBridge: () => new BuccaneerPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(21,94,117,0.5)', 'rgba(3,19,27,0.9)', 0, 0);
        const sx = w * 0.36, sy = h * 0.56;
        g.strokeStyle = '#fbbf24'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(tSec * 2) * 100, sy + Math.sin(tSec * 2) * 50); g.stroke();
        drawCutoutSprite(g, assets.hero, sx, sy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 52, 52);
      },
      hud: (sim) => [
        { label: 'Hulls', value: `${'⚓'.repeat(sim.hulls)}${'·'.repeat(Math.max(0, 3 - sim.hulls))}`, tone: sim.hulls === 1 ? 'bad' : 'good' },
        { label: 'Cannons', value: `Lv.${sim.cannonLv}`, tone: 'accent' },
        { label: 'Sunk', value: `${sim.sunk}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Ghost Fleet Sunk',
        statValue: `${sim.sunk} vessels • ${sim.chestsFound} chests`,
        tip:
          sim.hulls <= 0
            ? 'Circle slow armored Ghost Galleons while picking off Sloops for Upgrade Chests!'
            : sim.score >= target
              ? 'Dread Buccaneer! Triple Cannon salvos plus Broadside Ring Novas shatter the whole armada.'
              : 'Sail quickly onto dropped Gold Chests before they sink beneath the waves.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.ghosts.length / 40, intensity: Math.min(1, 0.4 + sim.ghosts.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
