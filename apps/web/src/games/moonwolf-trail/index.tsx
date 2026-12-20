import { useMemo, useRef } from 'react';
import { MOONWOLF_TRAIL, WOLF_H, WOLF_W, type MoonwolfTrailSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadWolfAssets, type WolfAssets } from './assets';
import { handleWolfFx } from './fx';
import { drawWolfScene } from './scene';

export default function MoonwolfTrailGame(props: GameEngineProps) {
  const lastLogRef = useRef({ x: WOLF_W / 2, y: WOLF_H / 2 });

  const game = useMemo<StarClientGame<never, MoonwolfTrailSim, Record<string, never>, WolfAssets>>(
    () => ({
      def: MOONWOLF_TRAIL,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#5eead4',
        bgGradient: 'radial-gradient(circle at 50% 30%, #0e2e57, #050a16 78%)',
        backdrop: 'linear-gradient(180deg, #0e2e57, #050a16)',
        tagline: '360° Ice-Lake Territory Loop Carver',
        badgeText: 'Territory Chase',
      },
      howToSteps: [
        { title: 'Leave Aurora Trails', caption: 'Skate outside the Safe Sanctuary with WASD or pointer drag to carve glowing aurora lines.' },
        { title: 'Close Loops to Shatter', caption: 'Return to Sanctuary (or cross your own ribbon) around Crystals & Yetis to shatter the loop!' },
        { title: 'Protect 3 Spirit Hearts', caption: 'Don’t let Blizzard Yetis cut your exposed trail! Press Space/Shift for Howl Rush!' },
      ],
      loadAssets: loadWolfAssets,
      draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) => {
        drawWolfScene(g, sim, nowMs, reducedMotion, low, assets);
      },
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(8,32,64,0.5)', 'rgba(4,12,28,0.9)', 0, 0);
        const cx = w * 0.5, cy = h * 0.55;
        g.strokeStyle = '#38bdf8';
        g.lineWidth = 4;
        g.beginPath();
        g.ellipse(cx, cy, 52, 32, 0, 0, Math.PI * 2);
        g.stroke();
        const wx = cx + Math.cos(tSec * 3.5) * 52;
        const wy = cy + Math.sin(tSec * 3.5) * 32;
        drawCutoutSprite(g, assets.hero, wx, wy, 36, 36, 0);
      },
      pointerDown: (_sim, p) => {
        lastLogRef.current = { x: Math.round(p.x), y: Math.round(p.y) };
        return [0, Math.round(p.x), Math.round(p.y)];
      },
      pointerMove: (_sim, p) => {
        const px = Math.round(p.x), py = Math.round(p.y);
        if (Math.hypot(px - lastLogRef.current.x, py - lastLogRef.current.y) >= 24) {
          lastLogRef.current = { x: px, y: py };
          return [0, px, py];
        }
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [1, WOLF_W / 2, WOLF_H / 2];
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
        handleWolfFx(fx, fxEngine, volume);
      },
      hud: (sim) => [
        { label: 'Hearts', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Loops', value: `${sim.loopsClosed}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Aurora Loops Closed',
        statValue: `${sim.loopsClosed}`,
        tip:
          sim.hearts <= 0
            ? 'Hit Space/Shift for Howl Rush when a Yeti gets close to your aurora trail!'
            : sim.score >= target
              ? 'Alpha ice carver! Trapping Yetis inside wide loops pays huge freeze bonuses.'
              : 'Loop around 2–3 crystals at once before banking back to the Safe Sanctuary.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.loopsClosed * 0.03, intensity: sim.trail.length > 0 ? 0.78 : 0.4 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
