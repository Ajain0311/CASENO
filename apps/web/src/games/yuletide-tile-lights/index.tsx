import { useMemo } from 'react';
import { YULETIDE_TILE_LIGHTS, type YuletideTileLightsSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadYuleAssets, type YuleAssets } from './assets';
import { handleYuleFx } from './fx';
import { drawYuleScene, hitYuleCell } from './scene';

export default function YuletideTileLightsGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, YuletideTileLightsSim, Record<string, never>, YuleAssets>>(
    () => ({
      def: YULETIDE_TILE_LIGHTS,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e3a8a, #060a18 82%)',
        backdrop: 'linear-gradient(180deg, #1e3a8a, #060a18)',
        tagline: '6×6 Holiday Wire Circuit Builder • Light Surges & Frost',
        badgeText: 'Circuit Puzzle',
      },
      howToSteps: [
        { title: 'Rotate Copper Wire Tiles', caption: 'Click or tap any wire tile on the 6×6 rooftop grid to turn it 90° clockwise!' },
        { title: 'Bridge Left Bus to Right Finial', caption: 'Connect live Gold wires from the left power bus all the way to the right edge!' },
        { title: 'Melt Rising Blizzard Frost', caption: 'Completing each Circuit melts Frost cleanly—press Space anytime for a quick Melt Spark.' },
      ],
      loadAssets: loadYuleAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawYuleScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(30,58,138,0.48)', 'rgba(6,10,24,0.9)', 0, 0);
        g.strokeStyle = step >= 1 ? '#facc15' : '#64748b'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(w * 0.25, h * 0.55); g.lineTo(w * 0.55, h * 0.55); g.lineTo(w * 0.55 + Math.cos(tSec * 2) * 20, h * 0.38); g.stroke();
      },
      pointerDown: (_sim, p) => {
        const idx = hitYuleCell(p.x, p.y);
        return idx !== null ? [idx, 0, 0] : null;
      },
      keyDown: (_sim, key) => (key === ' ' ? [0, 1, 0] : null),
      onFx: (fx, fxEngine, volume) => handleYuleFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Frost', value: `${Math.round(sim.frost)}%`, tone: sim.frost > 70 ? 'bad' : 'good' },
        { label: 'Circuits', value: `${sim.circuitsCompleted}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Holiday Circuits Connected',
        statValue: `${sim.circuitsCompleted} surges`,
        tip:
          sim.frost >= 100
            ? 'Start from lit yellow Gold Bus junctions on the Left and rotate tiles toward Right Out!'
            : sim.score >= target
              ? 'Master Holiday Electrician! Rapid full-width Light Circuits build x6 combos.'
              : 'Branch T-junctions cleanly to energize more bulbs before completing the Right edge.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.frost / 180, intensity: Math.min(1, 0.4 + sim.frost / 120) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
