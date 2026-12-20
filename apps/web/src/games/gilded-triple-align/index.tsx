import { useMemo } from 'react';
import { GILDED_TRIPLE_ALIGN, type GildedTripleAlignSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadGildedAlignAssets, type GildedAlignAssets } from './assets';
import { handleGildedAlignFx } from './fx';
import { GILDED_BX, GILDED_CELL, drawGildedAlignScene } from './scene';

export default function GildedTripleAlignGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, GildedTripleAlignSim, Record<string, never>, GildedAlignAssets>>(
    () => ({
      def: GILDED_TRIPLE_ALIGN,
      theme: {
        accent: '#facc15',
        accentSecondary: '#10b981',
        bgGradient: 'radial-gradient(circle at 50% 30%, #78350f, #0d0904 82%)',
        backdrop: 'linear-gradient(180deg, #78350f, #0d0904)',
        tagline: 'Art-Deco 6×12 Bullion Matrix • Gravity Cascades & Jackpot Chains',
        badgeText: 'Cascade 6×12',
      },
      howToSteps: [
        { title: 'Steer Dual Bullion Pairs', caption: 'Slide falling 7-Crests, Emeralds, Stars & Crowns across the 6×12 vault with A/D.' },
        { title: 'Rotate to Prep Clusters', caption: 'Press W / Up (or tap center) to spin pairs vertically or horizontally before locking.' },
        { title: 'Trigger Multi-Step Chains', caption: 'Link 4+ identical emblems to detonate gravity chains—Space slams instantly!' },
      ],
      loadAssets: loadGildedAlignAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawGildedAlignScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(120,53,15,0.46)', 'rgba(13,9,4,0.9)', 0, 0);
        drawCutoutSprite(g, assets.hero, w * 0.25, h * 0.56, 54, 54);
        g.fillStyle = '#f59e0b';
        g.beginPath(); g.arc(w * 0.56, h * 0.42 + Math.sin(tSec * 3) * 12, 13, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#10b981';
        g.beginPath(); g.arc(w * 0.68, h * 0.42 + Math.sin(tSec * 3) * 12, 13, 0, Math.PI * 2); g.fill();
      },
      pointerDown: (sim, p) => {
        if (p.y > 460) return [3, 0, 0];
        const pairPx = GILDED_BX + (sim.pairCol + 0.5) * GILDED_CELL;
        if (p.x < pairPx - GILDED_CELL * 0.6) return [0, 0, 0];
        if (p.x > pairPx + GILDED_CELL * 0.6) return [1, 0, 0];
        return [2, 0, 0];
      },
      keyDown: (_sim, key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') return [0, 0, 0];
        if (key === 'ArrowRight' || key === 'd' || key === 'D') return [1, 0, 0];
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [2, 0, 0];
        if (key === ' ' || key === 'ArrowDown' || key === 's' || key === 'S') return [3, 0, 0];
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleGildedAlignFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Cleared', value: `${sim.clears}`, tone: 'good' },
        { label: 'Chains', value: `${sim.chains}`, tone: 'accent' },
        { label: 'Best Chain', value: `x${sim.bestStreak}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Bullion Tokens Aligned',
        statValue: `${sim.clears} tokens • ${sim.chains} chains`,
        tip:
          sim.score >= target
            ? 'Grand Treasury Curator! Staggered secondary drops unleash unstoppable x3+ gravity cascades.'
            : 'Pre-stack matching tokens below overhanging pairs so clearing one triggers a chain reaction!',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.chains * 0.04, intensity: Math.min(1, 0.38 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
