import { useMemo } from 'react';
import { WYRM_CRYSTAL_CACHE, type WyrmCrystalCacheSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadWyrmCacheAssets, type WyrmCacheAssets } from './assets';
import { WyrmCachePhaserBridge } from './scene';

export default function WyrmCrystalCacheGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, WyrmCrystalCacheSim, WyrmCacheAssets>>(
    () => ({
      def: WYRM_CRYSTAL_CACHE,
      theme: {
        accent: '#34d399',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #065f46, #02150e 82%)',
        backdrop: 'linear-gradient(180deg, #065f46, #02150e)',
        tagline: '360° Jade Wyrm Cache • Dragonfrost Fan & Tail Nova',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Fly the Crystal Vault 360°', caption: 'Steer with WASD / pointer drag while firing Dragonfrost Bolts along your aim.' },
        { title: 'Loot Jade Upgrade Eggs', caption: 'Shatter Crystal Golems to drop Gold Eggs upgrading into a 3-beam Dragonfrost Fan!' },
        { title: 'Unleash Jade Tail Nova', caption: 'Press Space / Shift when surrounded to crush encroaching Sappers within 225px!' },
      ],
      loadAssets: loadWyrmCacheAssets,
      createSceneBridge: () => new WyrmCachePhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(6,95,70,0.5)', 'rgba(2,21,14,0.9)', 0, 0);
        const hx = w * 0.36, hy = h * 0.56;
        g.strokeStyle = '#67e8f9'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + Math.cos(tSec * 2) * 100, hy + Math.sin(tSec * 2) * 45); g.stroke();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 52, 52);
      },
      hud: (sim) => [
        { label: 'Scales', value: `${'🐉'.repeat(sim.scales)}${'·'.repeat(Math.max(0, 3 - sim.scales))}`, tone: sim.scales === 1 ? 'bad' : 'good' },
        { label: 'Frost', value: `Lv.${sim.frostLv}`, tone: 'accent' },
        { label: 'Slain', value: `${sim.slain}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Raiders & Golems Banished',
        statValue: `${sim.slain} slain • ${sim.eggsTaken} jade eggs`,
        tip:
          sim.scales <= 0
            ? 'Fly wide circles around Crystal Golems while scooping Upgrade Eggs!'
            : sim.score >= target
              ? 'Grand Jade Guardian! Triple Frost Fan plus Tail Novas sweep entire raids cleanly.'
              : 'Collect Gold Jade Eggs immediately to unlock Lv.2 & Lv.3 Frost Fan spread.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.foes.length / 40, intensity: Math.min(1, 0.4 + sim.foes.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
