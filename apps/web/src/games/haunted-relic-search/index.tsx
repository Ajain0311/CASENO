import { useMemo } from 'react';
import { HAUNTED_H, HAUNTED_RELIC_SEARCH, HAUNTED_W, type HauntedRelicSearchSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadHauntedAssets, type HauntedAssets } from './assets';
import { HauntedPhaserBridge } from './scene';

export default function HauntedRelicSearchGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, HauntedRelicSearchSim, HauntedAssets>>(
    () => ({
      def: HAUNTED_RELIC_SEARCH,
      theme: {
        accent: '#a855f7',
        accentSecondary: '#fef08a',
        bgGradient: 'radial-gradient(circle at 50% 30%, #4c1d95, #070510 82%)',
        backdrop: 'linear-gradient(180deg, #4c1d95, #070510)',
        tagline: '360° Spectral Salt-Lamp Exorcist • Caskets & Silver Bell',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Sweep Your Salt-Lamp Cone', caption: 'Incorporeal wisps solidify ONLY inside your glowing lantern cone—keep beams trained on threats!' },
        { title: 'Crack Sealed Vault Caskets', caption: 'Exorcise spirits and blast open golden Caskets—scoop Purple Vials for Triple Salt Spread.' },
        { title: 'Ring Silver Bell Nova', caption: 'Press Space/Shift when crowded to solidify and damage every ghost within 220px!' },
      ],
      loadAssets: loadHauntedAssets,
      createSceneBridge: () => new HauntedPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(76,29,149,0.55)', 'rgba(7,5,16,0.92)', 0, 0);
        const hx = w * 0.34, hy = h * 0.56;
        g.fillStyle = 'rgba(232,121,249,0.28)';
        g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, 120, -0.4 + Math.sin(tSec * 2) * 0.2, 0.4 + Math.sin(tSec * 2) * 0.2); g.closePath(); g.fill();
        drawCutoutSprite(g, assets.hero, hx, hy, 52, 52);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.5, 48, 48);
      },
      hud: (sim) => [
        { label: 'Flames', value: `${'🔥'.repeat(sim.hearts)}${'·'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Lamp', value: `Lv.${sim.lanternLv}`, tone: 'accent' },
        { label: 'Exorcised', value: `${sim.exorcised}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Spirits Exorcised',
        statValue: `${sim.exorcised} spirits • ${sim.casketsOpened} caskets`,
        tip:
          sim.hearts <= 0
            ? 'Keep moving wisps inside your glowing Salt-Lamp beam so Silver Bolts hit them cleanly!'
            : sim.score >= target
              ? 'Grand Exorcist! Bell Chimes plus Triple Salt Spread melt whole swarms.'
              : 'Collect purple Vials quickly to upgrade into Triple Spread lantern bolts.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.spirits.length / 40, intensity: Math.min(1, 0.4 + sim.spirits.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  void HAUNTED_W;
  void HAUNTED_H;

  return <StarPhaserHost {...props} game={game} />;
}
