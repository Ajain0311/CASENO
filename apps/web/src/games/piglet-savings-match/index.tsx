import { useMemo } from 'react';
import { PIGLET_SAVINGS_MATCH, type PigletSavingsMatchSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadPigletSavingsAssets, type PigletSavingsAssets } from './assets';
import { handlePigletSavingsFx } from './fx';
import { VAULT_BX, VAULT_CELL, drawPigletSavingsScene } from './scene';

export default function PigletSavingsMatchGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, PigletSavingsMatchSim, Record<string, never>, PigletSavingsAssets>>(
    () => ({
      def: PIGLET_SAVINGS_MATCH,
      theme: {
        accent: '#facc15',
        accentSecondary: '#f472b6',
        bgGradient: 'radial-gradient(circle at 50% 30%, #831843, #12050e 82%)',
        backdrop: 'linear-gradient(180deg, #831843, #12050e)',
        tagline: 'Treasury 6×12 Vault Matrix • Gravity Cascades & Piggy Jackpots',
        badgeText: 'Cascade Matrix',
      },
      howToSteps: [
        { title: 'Steer Dual Savings Pairs', caption: 'Slide falling Coins, Notes, Bars & Crowns across the 6×12 vault with A/D or side taps.' },
        { title: 'Rotate & Align Clusters', caption: 'Press W / Up (or tap center) to spin pairs vertically or horizontally before locking.' },
        { title: 'Trigger Multi-Step Chains', caption: 'Link 4+ matching tokens to detonate cascading gravity chains—Space slams cleanly!' },
      ],
      loadAssets: loadPigletSavingsAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawPigletSavingsScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(131,24,67,0.46)', 'rgba(18,5,14,0.9)', 0, 0);
        drawCutoutSprite(g, assets.hero, w * 0.25, h * 0.56, 54, 54);
        g.fillStyle = '#f59e0b';
        g.beginPath(); g.arc(w * 0.56, h * 0.42 + Math.sin(tSec * 3) * 12, 13, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#10b981';
        g.beginPath(); g.arc(w * 0.68, h * 0.42 + Math.sin(tSec * 3) * 12, 13, 0, Math.PI * 2); g.fill();
      },
      pointerDown: (sim, p) => {
        if (p.y > 460) return [3, 0, 0];
        const pairPx = VAULT_BX + (sim.pairCol + 0.5) * VAULT_CELL;
        if (p.x < pairPx - VAULT_CELL * 0.6) return [0, 0, 0];
        if (p.x > pairPx + VAULT_CELL * 0.6) return [1, 0, 0];
        return [2, 0, 0];
      },
      keyDown: (_sim, key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') return [0, 0, 0];
        if (key === 'ArrowRight' || key === 'd' || key === 'D') return [1, 0, 0];
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [2, 0, 0];
        if (key === ' ' || key === 'ArrowDown' || key === 's' || key === 'S') return [3, 0, 0];
        return null;
      },
      onFx: (fx, fxEngine, volume) => handlePigletSavingsFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Cleared', value: `${sim.clears}`, tone: 'good' },
        { label: 'Chains', value: `${sim.chains}`, tone: 'accent' },
        { label: 'Best Chain', value: `x${sim.bestStreak}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Vault Tokens Cleared',
        statValue: `${sim.clears} tokens • ${sim.chains} chains`,
        tip:
          sim.score >= target
            ? 'Vault Master! Staggering two matching pairs before detonating unlocks massive x3+ cascades.'
            : 'Pre-stack matching tokens underneath so one slam triggers a 2-step or 3-step gravity chain!',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.chains * 0.04, intensity: Math.min(1, 0.38 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
