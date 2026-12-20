import { useMemo, useRef } from 'react';
import {
  SNOWFALL_PARCEL_HUNT,
  type SnowfallParcelHuntSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSnowfallAssets, type SnowfallAssets } from './assets';
import { handleSnowfallFx } from './fx';
import { drawSnowfallScene } from './scene';

export default function SnowfallParcelHuntGame(props: GameEngineProps) {
  const lastLogRef = useRef({ x: 220, y: 125 });

  const game = useMemo<StarClientGame<never, SnowfallParcelHuntSim, Record<string, never>, SnowfallAssets>>(
    () => ({
      def: SNOWFALL_PARCEL_HUNT,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #0c4a6e, #050b18 82%)',
        backdrop: 'linear-gradient(180deg, #0c4a6e, #050b18)',
        tagline: 'Ballistic Sleigh Delivery • Chimney Arcs & Fireworks',
        badgeText: 'Sleigh Physics',
      },
      howToSteps: [
        { title: 'Pilot the Winter Sleigh', caption: 'Steer with WASD/Arrows or pointer drag high above the snowy chalet rooftops.' },
        { title: 'Lead the Dotted Arc', caption: 'Your parcels carry forward sleigh momentum! Click/Space to release onto rooftops.' },
        { title: 'Hit Express Gold Chimneys', caption: 'Deliver into glowing Gold Chimneys for 2x points while dodging Firework rockets!' },
      ],
      loadAssets: loadSnowfallAssets,
      draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) => {
        drawSnowfallScene(g, sim, nowMs, reducedMotion, low, assets);
      },
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(12,74,110,0.45)', 'rgba(5,11,24,0.9)', 0, 0);
        const sx = w * 0.3 + (tSec * 40) % 90;
        const sy = h * 0.28;
        drawCutoutSprite(g, assets.hero, sx, sy, 48, 48);
        if (step >= 1) {
          drawCutoutSprite(g, assets.prop, sx + 22, sy + 28 + ((tSec * 65) % 85), 28, 28);
        }
      },
      pointerDown: (_sim, p) => {
        lastLogRef.current = { x: Math.round(p.x), y: Math.round(p.y) };
        return [[0, Math.round(p.x), Math.round(p.y)], [1, 0, 0]];
      },
      pointerMove: (_sim, p) => {
        const px = Math.round(p.x), py = Math.round(p.y);
        if (Math.hypot(px - lastLogRef.current.x, py - lastLogRef.current.y) >= 20) {
          lastLogRef.current = { x: px, y: py };
          return [0, px, py];
        }
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [1, 0, 0];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let vx = 0, vy = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) vx -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) vx += 1;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) vy -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) vy += 1;
        if (vx !== 0 || vy !== 0) {
          const len = Math.hypot(vx, vy);
          return [2, Math.round((vx / len) * 100 + 100), Math.round((vy / len) * 100 + 100)];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleSnowfallFx(fx, fxEngine, volume);
      },
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Parcels', value: `${sim.delivered}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Chimneys Delivered',
        statValue: `${sim.delivered} parcels`,
        tip:
          sim.hearts <= 0
            ? 'Watch rising red rocket trails below the sleigh and steer swiftly out of their vertical lane!'
            : sim.score >= target
              ? 'Master winter courier! Gold Express chimneys keep your streak soaring.'
              : 'Use the white dotted drop arc to lead moving chimneys and build your x6 combo.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.delivered * 0.025, intensity: sim.fireworks.length > 0 ? 0.72 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
