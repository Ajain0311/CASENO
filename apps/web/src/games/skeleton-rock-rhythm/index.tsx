import { useMemo, useRef } from 'react';
import { SKELETON_ROCK_RHYTHM, SRR_H, SRR_W, type SkeletonRockRhythmSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSkeletonRockAssets, type SkeletonRockAssets } from './assets';
import { handleSkeletonRockFx } from './fx';
import { drawSkeletonRockScene } from './scene';

export default function SkeletonRockRhythmGame(props: GameEngineProps) {
  const aimRef = useRef({ x: SRR_W / 2, y: 260 });

  const game = useMemo<StarClientGame<never, SkeletonRockRhythmSim, Record<string, never>, SkeletonRockAssets>>(
    () => ({
      def: SKELETON_ROCK_RHYTHM,
      theme: {
        accent: '#c084fc',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #4c1d95, #080414 82%)',
        backdrop: 'linear-gradient(180deg, #4c1d95, #080414)',
        tagline: 'Encore Stage Ricochet • Skull Cymbals & Wave Fever',
        badgeText: 'Peg Pinball',
      },
      howToSteps: [
        { title: 'Aim the Concert Launcher', caption: 'Sweep pointer downward across hanging Skull Amps to set your dotted bank trajectory.' },
        { title: 'Ricochet Across Gold Picks', caption: 'Click or press Space firing bouncy Pick Orbs chaining multiple Stage Pegs!' },
        { title: 'Clear Stage Waves for Picks', caption: 'Breaking every stage peg awards +650 Encore Bonus and restores +4 Pick Orbs!' },
      ],
      loadAssets: loadSkeletonRockAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) =>
        drawSkeletonRockScene(g, sim, aimRef.current.x, aimRef.current.y, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(76,29,149,0.48)', 'rgba(8,4,20,0.9)', 0, 0);
        g.strokeStyle = '#c084fc'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(w * 0.5, h * 0.2); g.lineTo(w * (0.5 + Math.sin(tSec * 2) * 0.25), h * 0.72); g.stroke();
      },
      pointerDown: (_sim, p) => {
        const x = Math.max(0, Math.min(SRR_W, Math.round(p.x)));
        const y = Math.max(0, Math.min(SRR_H, Math.round(p.y)));
        aimRef.current = { x, y };
        return [1, x, y];
      },
      pointerMove: (_sim, p) => {
        aimRef.current = {
          x: Math.max(0, Math.min(SRR_W, Math.round(p.x))),
          y: Math.max(0, Math.min(SRR_H, Math.round(p.y))),
        };
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Enter') return [1, aimRef.current.x, aimRef.current.y];
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleSkeletonRockFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Picks', value: `${sim.shotsLeft}`, tone: sim.shotsLeft <= 3 ? 'bad' : 'good' },
        { label: 'Wave', value: `${sim.wave}`, tone: 'accent' },
        { label: 'Amps', value: `${sim.pegsCleared}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Stage Pegs Rocked',
        statValue: `${sim.pegsCleared} pegs • Wave ${sim.wave}`,
        tip:
          sim.shotsLeft <= 0
            ? 'Bank Gold Picks off upper amp pegs so gravity funnels chains across dense lower clusters!'
            : sim.score >= target
              ? 'Headlining Rock Legend! Sidewall caroms rack up x6 Encore waves.'
              : 'Glance off upper amp shoulders to bounce laterally across horizontal rows.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.wave * 0.1, intensity: sim.ballActive ? 0.85 : 0.4 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
