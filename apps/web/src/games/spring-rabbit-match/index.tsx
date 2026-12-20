import { useMemo } from 'react';
import { SPRING_RABBIT_MATCH, type SpringRabbitMatchSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSpringRabbitAssets, type SpringRabbitAssets } from './assets';
import { handleSpringRabbitFx } from './fx';
import { drawSpringRabbitScene } from './scene';

export default function SpringRabbitMatchGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, SpringRabbitMatchSim, Record<string, never>, SpringRabbitAssets>>(
    () => ({
      def: SPRING_RABBIT_MATCH,
      theme: {
        accent: '#f472b6',
        accentSecondary: '#4ade80',
        bgGradient: 'radial-gradient(circle at 50% 30%, #14532d, #06180e 82%)',
        backdrop: 'linear-gradient(180deg, #14532d, #06180e)',
        tagline: 'Meadow Blossom Ribbon Swing • Carrots, Bouquets & Hornet Vaults',
        badgeText: 'Pendulum Swing',
      },
      howToSteps: [
        { title: 'Time the Forward Upswing', caption: 'Release on the rising forward arc (Tap / Space) to vault cleanly through hovering Blooms!' },
        { title: 'Chain Next Meadow Ring', caption: 'Tap or press Space again as you glide near the next blossom ring to latch automatically.' },
        { title: 'Avoid Hornets & Brambles', caption: 'Stay airborne above meadow thorns and arc over bobbing Hornets for x6 combos!' },
      ],
      loadAssets: loadSpringRabbitAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawSpringRabbitScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(20,83,45,0.44)', 'rgba(6,24,14,0.86)', 0, 0);
        const ax = w * 0.45, ay = h * 0.22;
        const ang = Math.sin(tSec * 2.6) * 0.55;
        const hx = ax + Math.sin(ang) * 58, hy = ay + Math.cos(ang) * 58;
        g.strokeStyle = '#f9a8d4'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(hx, hy); g.stroke();
        drawCutoutSprite(g, assets.hero, hx, hy, 42, 42);
        drawCutoutSprite(g, assets.prop, w * 0.78, h * 0.54, 34, 34);
      },
      pointerDown: (sim) => (sim.attachedId !== null ? [1, 0, 0] : [0, 0, 0]),
      keyDown: (sim, key) => {
        if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
          return sim.attachedId !== null ? [1, 0, 0] : [0, 0, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume, sim) => handleSpringRabbitFx(fx, fxEngine, volume, sim.scrollX),
      hud: (sim) => [
        { label: 'Lives', value: `${'🌸'.repeat(sim.lives)}${'·'.repeat(Math.max(0, 3 - sim.lives))}`, tone: sim.lives === 1 ? 'bad' : 'good' },
        { label: 'Blooms', value: `${sim.bloomsTaken}`, tone: 'accent' },
        { label: 'Swings', value: `${sim.swings}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Meadow Blooms Vaulted',
        statValue: `${sim.bloomsTaken} blooms • ${sim.swings} swings`,
        tip:
          sim.lives <= 0
            ? 'Release just past bottom dead center so your upward arc threads safely above Hornets!'
            : sim.score >= target
              ? 'Champion Spring Hare! High upswing releases link endless Golden Carrots cleanly.'
              : 'Latch onto forward Blossom Rings early so you never dip near the Bramble floor.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.streak * 0.05, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
