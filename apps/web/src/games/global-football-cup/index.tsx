import { useMemo, useRef } from 'react';
import { GFC_W, GLOBAL_FOOTBALL_CUP, type GlobalFootballCupSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadGlobalFootballAssets, type GlobalFootballAssets } from './assets';
import { handleGlobalFootballFx } from './fx';
import { drawGlobalFootballScene } from './scene';

export default function GlobalFootballCupGame(props: GameEngineProps) {
  const lastDirRef = useRef(100);

  const game = useMemo<StarClientGame<never, GlobalFootballCupSim, Record<string, never>, GlobalFootballAssets>>(
    () => ({
      def: GLOBAL_FOOTBALL_CUP,
      theme: {
        accent: '#4ade80',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #14532d, #051409 82%)',
        backdrop: 'linear-gradient(180deg, #14532d, #051409)',
        tagline: 'Stadium Volley Striker • Trophy Targets & Hat-Trick Salvo',
        badgeText: 'Rail Shooter',
      },
      howToSteps: [
        { title: 'Sprint Along the Touchline', caption: 'Dash left/right with A/D (or drag) dodging falling Red Cards before foul impact!' },
        { title: 'Fire Match Ball Volleys', caption: 'Click or tap drifting Trophy Targets—Gold World Cups double score bursts!' },
        { title: 'Launch Hat-Trick Salvo', caption: 'Press Space / Shift for a 3-ball spread clearing overhead cards and targets cleanly!' },
      ],
      loadAssets: loadGlobalFootballAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawGlobalFootballScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(20,83,45,0.48)', 'rgba(5,20,9,0.9)', 0, 0);
        drawCutoutSprite(g, assets.prop, w * 0.65, h * 0.34, 42, 42);
        drawCutoutSprite(g, assets.hero, w * 0.45 + Math.sin(tSec * 2.5) * 40, h * 0.72, 48, 48);
      },
      pointerDown: (_sim, p) => [1, Math.max(0, Math.min(GFC_W, Math.round(p.x))), Math.round(p.y)],
      pointerMove: (_sim, p, dragging) => (dragging ? [0, Math.max(0, Math.min(GFC_W, Math.round(p.x))), 0] : null),
      keyDown: (sim, key) => (key === ' ' || key === 'Shift' ? [2, Math.round(sim.strikerX), 0] : null),
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        const q = dir < 0 ? 0 : dir > 0 ? 200 : 100;
        if (q !== lastDirRef.current) {
          lastDirRef.current = q;
          return [3, q, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleGlobalFootballFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Trophies', value: `${'🏆'.repeat(sim.trophies)}${'·'.repeat(Math.max(0, 3 - sim.trophies))}`, tone: sim.trophies === 1 ? 'bad' : 'good' },
        { label: 'Salvo', value: sim.salvoCdMs <= 0 ? 'Ready' : `${(sim.salvoCdMs / 1000).toFixed(1)}s`, tone: 'accent' },
        { label: 'Goals', value: `${sim.goals}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Goals & Fouls Cleared',
        statValue: `${sim.goals} goals • ${sim.cardsCleared} fouls cleared`,
        tip:
          sim.trophies <= 0
            ? 'Sidestep descending Red Cards cleanly or shatter them mid-flight with volleys!'
            : sim.score >= target
              ? 'World Cup Champion! Hat-Trick Volleys over Gold Cups keep x6 multipliers humming.'
              : 'Sweep Gold Trophy Targets first right as Hat-Trick Salvo recharges.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.cards.length * 0.05, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
