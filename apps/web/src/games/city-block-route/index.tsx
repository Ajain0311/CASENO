import { useMemo, useRef } from 'react';
import { CITY_BLOCK_ROUTE, CITY_H, CITY_W, type CityBlockRouteSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCityAssets, type CityAssets } from './assets';
import { handleCityFx } from './fx';
import { drawCityScene } from './scene';

export default function CityBlockRouteGame(props: GameEngineProps) {
  const aimRef = useRef({ x: CITY_W * 0.7, y: CITY_H * 0.45 });
  const lastVecRef = useRef({ x: 100, y: 100 });

  const game = useMemo<StarClientGame<never, CityBlockRouteSim, Record<string, never>, CityAssets>>(
    () => ({
      def: CITY_BLOCK_ROUTE,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #334155, #060913 82%)',
        backdrop: 'linear-gradient(180deg, #334155, #060913)',
        tagline: 'Neon Metro Express Grid • Live Traffic & Parcel Dispatch',
        badgeText: 'Metro Dispatch',
      },
      howToSteps: [
        { title: 'Weave Across Neon Intersections', caption: 'Steer with WASD / Arrows (or drag) to avoid rushing horizontal and vertical Barricades.' },
        { title: 'Dispatch Parcels to Drop Pads', caption: 'Click any glowing PAD / EXP Pad or aim with pointer + Space to launch high-speed Parcels!' },
        { title: 'Prioritize Gold Express Pads', caption: 'Land consecutive hits before Drop Pad timers expire to keep x6 Express multipliers blazing!' },
      ],
      loadAssets: loadCityAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) =>
        drawCityScene(g, sim, aimRef.current.x, aimRef.current.y, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(51,65,85,0.5)', 'rgba(6,9,19,0.9)', 0, 0);
        g.strokeStyle = '#38bdf8'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(w * 0.28, h * 0.54); g.lineTo(w * 0.72, h * 0.42); g.stroke();
        g.fillStyle = '#facc15';
        g.beginPath(); g.arc(w * (0.3 + ((tSec * 0.45) % 0.42)), h * (0.54 - ((tSec * 0.45) % 0.42) * 0.28), 8, 0, Math.PI * 2); g.fill();
      },
      pointerDown: (_sim, p) => {
        const x = Math.max(0, Math.min(CITY_W, Math.round(p.x)));
        const y = Math.max(0, Math.min(CITY_H, Math.round(p.y)));
        aimRef.current = { x, y };
        return [[1, x, y], [0, x, y]];
      },
      pointerMove: (_sim, p) => {
        aimRef.current = {
          x: Math.max(0, Math.min(CITY_W, Math.round(p.x))),
          y: Math.max(0, Math.min(CITY_H, Math.round(p.y))),
        };
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Enter') return [1, aimRef.current.x, aimRef.current.y];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let mx = 0, my = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) mx -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) mx += 1;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) my -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) my += 1;
        const len = Math.hypot(mx, my);
        const qx = len > 0 ? Math.round((mx / len) * 100 + 100) : 100;
        const qy = len > 0 ? Math.round((my / len) * 100 + 100) : 100;
        if (Math.hypot(qx - lastVecRef.current.x, qy - lastVecRef.current.y) >= 8) {
          lastVecRef.current = { x: qx, y: qy };
          return [2, qx, qy];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleCityFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Hulls', value: `${'🚋'.repeat(sim.hulls)}${'·'.repeat(Math.max(0, 3 - sim.hulls))}`, tone: sim.hulls === 1 ? 'bad' : 'good' },
        { label: 'Delivered', value: `${sim.delivered}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Metro Express Deliveries',
        statValue: `${sim.delivered} parcels • ${sim.hulls} hulls left`,
        tip:
          sim.hulls <= 0
            ? 'Watch lane borders for oncoming streetcars & barricades while clicking distant Drop Pads!'
            : sim.score >= target
              ? 'Master Metro Dispatcher! Firing Express Parcels across lanes builds effortless x6 combos.'
              : 'Target glowing Gold EXP pads first—worth nearly double points and safer from cross-traffic.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.trolleys.length / 22, intensity: Math.min(1, 0.4 + sim.trolleys.length * 0.08) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
