import { useMemo, useRef } from 'react';
import { TCA_H, TCA_W, TWIN_CRYSTAL_ALIGNMENT, type TwinCrystalAlignmentSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadTwinCrystalAssets, type TwinCrystalAssets } from './assets';
import { handleTwinCrystalFx } from './fx';
import { drawTwinCrystalScene } from './scene';

export default function TwinCrystalAlignmentGame(props: GameEngineProps) {
  const aimRef = useRef({ x: TCA_W / 2, y: 260 });

  const game = useMemo<StarClientGame<never, TwinCrystalAlignmentSim, Record<string, never>, TwinCrystalAssets>>(
    () => ({
      def: TWIN_CRYSTAL_ALIGNMENT,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#c084fc',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e3a8a, #060918 82%)',
        backdrop: 'linear-gradient(180deg, #1e3a8a, #060918)',
        tagline: 'Ricochet Prism Cannon • Twin Crystal Pegs & Wave Fever',
        badgeText: 'Peg Pinball',
      },
      howToSteps: [
        { title: 'Aim the Prism Turret', caption: 'Sweep pointer downward across the Crystal Cavern to orient your dotted bank line.' },
        { title: 'Chain Gold Twin Pegs', caption: 'Click or press Space to fire bouncing Amethyst Orbs through dense prism rows!' },
        { title: 'Clear Constellations for Orbs', caption: 'Breaking every peg in a wave awards +650 Bonus and restores +4 Orbs!' },
      ],
      loadAssets: loadTwinCrystalAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) =>
        drawTwinCrystalScene(g, sim, aimRef.current.x, aimRef.current.y, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(30,58,138,0.48)', 'rgba(6,9,24,0.9)', 0, 0);
        g.strokeStyle = '#38bdf8'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(w * 0.5, h * 0.2); g.lineTo(w * (0.5 + Math.sin(tSec * 2) * 0.25), h * 0.72); g.stroke();
      },
      pointerDown: (_sim, p) => {
        const x = Math.max(0, Math.min(TCA_W, Math.round(p.x)));
        const y = Math.max(0, Math.min(TCA_H, Math.round(p.y)));
        aimRef.current = { x, y };
        return [1, x, y];
      },
      pointerMove: (_sim, p) => {
        aimRef.current = {
          x: Math.max(0, Math.min(TCA_W, Math.round(p.x))),
          y: Math.max(0, Math.min(TCA_H, Math.round(p.y))),
        };
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Enter') return [1, aimRef.current.x, aimRef.current.y];
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleTwinCrystalFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Orbs', value: `${sim.shotsLeft}`, tone: sim.shotsLeft <= 3 ? 'bad' : 'good' },
        { label: 'Wave', value: `${sim.wave}`, tone: 'accent' },
        { label: 'Crystals', value: `${sim.pegsCleared}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Crystal Pegs Shattered',
        statValue: `${sim.pegsCleared} pegs • Wave ${sim.wave}`,
        tip:
          sim.shotsLeft <= 0
            ? 'Bank shots off upper Gold Twin Pegs so gravity funnels bounces across lower crystal rows!'
            : sim.score >= target
              ? 'Prism Virtuoso! Side-wall caroms stack x6 streaks cleanly every wave.'
              : 'Glance off upper crystal shoulders to sweep horizontally across the grid.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.wave * 0.1, intensity: sim.ballActive ? 0.85 : 0.4 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
