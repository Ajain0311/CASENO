import { useMemo, useRef } from 'react';
import { NUMBER_CONSTELLATION, type NumberConstellationSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadConstellAssets, type ConstellAssets } from './assets';
import { handleConstellFx } from './fx';
import { drawConstellScene } from './scene';

export default function NumberConstellationGame(props: GameEngineProps) {
  const lastVecRef = useRef({ x: 100, y: 100 });

  const game = useMemo<StarClientGame<never, NumberConstellationSim, Record<string, never>, ConstellAssets>>(
    () => ({
      def: NUMBER_CONSTELLATION,
      theme: {
        accent: '#818cf8',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e1b4b, #060814 82%)',
        backdrop: 'linear-gradient(180deg, #1e1b4b, #060814)',
        tagline: 'Cosmic Tether Starweaver • Triangle Supernovas & Meteors',
        badgeText: 'Tether Flight',
      },
      howToSteps: [
        { title: 'Link Glowing Stars', caption: 'Pilot the Astral Satellite across 3 Star Nodes with WASD or drag to spin Cyan Tether Lines.' },
        { title: 'Detonate Triangle Supernovas', caption: 'Every 3rd Star closes a shimmering Constellation Triangle for huge x6 combo points!' },
        { title: 'Blast Drifting Meteors', caption: 'Click or press Space to unleash a 210px Pulsar Wave wiping nearby red Meteoroids.' },
      ],
      loadAssets: loadConstellAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawConstellScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(30,27,75,0.48)', 'rgba(6,8,20,0.9)', 0, 0);
        g.strokeStyle = '#38bdf8'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(w * 0.25, h * 0.65); g.lineTo(w * 0.52, h * 0.34); g.lineTo(w * 0.75, h * 0.62); g.closePath(); g.stroke();
        drawCutoutSprite(g, assets.hero, w * 0.52 + Math.sin(tSec * 2) * 18, h * 0.34, 46, 46);
        drawCutoutSprite(g, assets.prop, w * 0.75, h * 0.62, 36, 36);
      },
      pointerDown: (sim, p) => [[0, Math.round(p.x), Math.round(p.y)], [1, Math.round(sim.px), Math.round(sim.py)]],
      pointerMove: (_sim, p) => [0, Math.round(p.x), Math.round(p.y)],
      keyDown: (sim, key) => (key === ' ' || key === 'Shift' ? [1, Math.round(sim.px), Math.round(sim.py)] : null),
      tick: (_sim, _ui, keys) => {
        let vx = 0, vy = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) vx -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) vx += 1;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) vy -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) vy += 1;
        const len = vx !== 0 || vy !== 0 ? Math.hypot(vx, vy) : 1;
        const qx = Math.round((vx / len) * 100 + 100), qy = Math.round((vy / len) * 100 + 100);
        if (qx !== lastVecRef.current.x || qy !== lastVecRef.current.y) {
          lastVecRef.current = { x: qx, y: qy };
          return [2, qx, qy];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleConstellFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Shields', value: `${'🛡'.repeat(sim.shields)}${'×'.repeat(Math.max(0, 3 - sim.shields))}`, tone: sim.shields === 1 ? 'bad' : 'good' },
        { label: 'Triangles', value: `${sim.triangles}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Constellations Woven',
        statValue: `${sim.triangles} triangles`,
        tip:
          sim.shields <= 0
            ? 'Hit Pulsar Wave (Click/Space) cleanly whenever red Meteors cross your Star flight lane!'
            : sim.score >= target
              ? 'Grand Astral Architect! Closing Golden-star triangles skyrockets scores.'
              : 'Link nearby 3-Star clusters fast to chain x6 Constellation Supernova multipliers.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.triangles * 0.03, intensity: sim.meteors.length > 4 ? 0.8 : 0.45 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
