import { useMemo } from 'react';
import { FESTIVAL_BEAT_PARTY, type FestivalBeatPartySim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadFestivalBeatAssets, type FestivalBeatAssets } from './assets';
import { handleFestivalBeatFx } from './fx';
import { SAMBA_BX, SAMBA_CELL, drawFestivalBeatScene } from './scene';

export default function FestivalBeatPartyGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, FestivalBeatPartySim, Record<string, never>, FestivalBeatAssets>>(
    () => ({
      def: FESTIVAL_BEAT_PARTY,
      theme: {
        accent: '#fde047',
        accentSecondary: '#f472b6',
        bgGradient: 'radial-gradient(circle at 50% 30%, #9d174d, #160410 82%)',
        backdrop: 'linear-gradient(180deg, #9d174d, #160410)',
        tagline: 'Samba 6×12 Dancefloor Matrix • Fiesta Gravity Cascades',
        badgeText: 'Cascade 6×12',
      },
      howToSteps: [
        { title: 'Steer Dual Fiesta Pairs', caption: 'Slide falling Piñatas, Drums, Masks & Stars across the 6×12 floor with A/D.' },
        { title: 'Rotate & Align Clusters', caption: 'Press W / Up (or tap center) to spin pairs vertically or horizontally cleanly.' },
        { title: 'Unleash Samba Gravity Chains', caption: 'Link 4+ matching icons to trigger cascading chains—Space slams cleanly!' },
      ],
      loadAssets: loadFestivalBeatAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawFestivalBeatScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(157,23,77,0.46)', 'rgba(22,4,16,0.9)', 0, 0);
        drawCutoutSprite(g, assets.hero, w * 0.25, h * 0.56, 54, 54);
        g.fillStyle = '#f59e0b';
        g.beginPath(); g.arc(w * 0.56, h * 0.42 + Math.sin(tSec * 3) * 12, 13, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ec4899';
        g.beginPath(); g.arc(w * 0.68, h * 0.42 + Math.sin(tSec * 3) * 12, 13, 0, Math.PI * 2); g.fill();
      },
      pointerDown: (sim, p) => {
        if (p.y > 460) return [3, 0, 0];
        const pairPx = SAMBA_BX + (sim.pairCol + 0.5) * SAMBA_CELL;
        if (p.x < pairPx - SAMBA_CELL * 0.6) return [0, 0, 0];
        if (p.x > pairPx + SAMBA_CELL * 0.6) return [1, 0, 0];
        return [2, 0, 0];
      },
      keyDown: (_sim, key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') return [0, 0, 0];
        if (key === 'ArrowRight' || key === 'd' || key === 'D') return [1, 0, 0];
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [2, 0, 0];
        if (key === ' ' || key === 'ArrowDown' || key === 's' || key === 'S') return [3, 0, 0];
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleFestivalBeatFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Cleared', value: `${sim.clears}`, tone: 'good' },
        { label: 'Chains', value: `${sim.chains}`, tone: 'accent' },
        { label: 'Best Chain', value: `x${sim.bestStreak}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Dancefloor Icons Cleared',
        statValue: `${sim.clears} icons • ${sim.chains} chains`,
        tip:
          sim.score >= target
            ? 'Samba Maestro! Stacked two-tier cascades burst x3+ fiesta chains effortlessly.'
            : 'Pre-stage matching tokens underneath overhangs so one slam ignites a chain cascade!',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.chains * 0.04, intensity: Math.min(1, 0.38 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
