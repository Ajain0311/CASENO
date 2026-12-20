import { useMemo, useRef } from 'react';
import { DUCKY_H, DUCKY_POND_RESCUE, DUCKY_W, type DuckyPondRescueSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadDuckyAssets, type DuckyAssets } from './assets';
import { handleDuckyFx } from './fx';
import { drawDuckyScene } from './scene';

export default function DuckyPondRescueGame(props: GameEngineProps) {
  const lastVecRef = useRef({ x: 100, y: 100 });

  const game = useMemo<StarClientGame<never, DuckyPondRescueSim, Record<string, never>, DuckyAssets>>(
    () => ({
      def: DUCKY_POND_RESCUE,
      theme: {
        accent: '#facc15',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #075985, #05101c 82%)',
        backdrop: 'linear-gradient(180deg, #075985, #05101c)',
        tagline: 'Harbor Rescue Raft • Tidal Waves & Duckling Convoys',
        badgeText: 'Wave Physics',
      },
      howToSteps: [
        { title: 'Tow Wandering Ducklings', caption: 'Steer the Harbor Raft near lost Ducklings with WASD/drag to pull them toward Center Dock.' },
        { title: 'Blast Tidal Ripples', caption: 'Click or press Space to push Ducklings cleanly dockward in soaring multi-duck combos!' },
        { title: 'Splash Snapping Turtles', caption: 'Keep Turtles away from Ducklings using Tidal Wave blasts—lose 3 Ducklings and shift ends.' },
      ],
      loadAssets: loadDuckyAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawDuckyScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(7,89,133,0.45)', 'rgba(5,16,28,0.9)', 0, 0);
        drawCutoutSprite(g, assets.prop, w * 0.5, h * 0.52, 54, 54);
        drawCutoutSprite(g, assets.hero, w * 0.28 + Math.sin(tSec * 2.5) * 20, h * 0.55, 42, 42);
      },
      pointerDown: (sim, p) => [[0, Math.round(p.x), Math.round(p.y)], [1, Math.round(sim.rx), Math.round(sim.ry)]],
      pointerMove: (_sim, p) => [0, Math.round(p.x), Math.round(p.y)],
      keyDown: (sim, key) => (key === ' ' || key === 'Shift' ? [1, Math.round(sim.rx), Math.round(sim.ry)] : null),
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
      onFx: (fx, fxEngine, volume) => handleDuckyFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Safe', value: `${'🐥'.repeat(3 - sim.lost)}${'·'.repeat(Math.max(0, sim.lost))}`, tone: sim.lost >= 2 ? 'bad' : 'good' },
        { label: 'Docked', value: `${sim.rescuedCount}`, tone: 'accent' },
        { label: 'Splashed', value: `${sim.turtlesSpashed}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Ducklings Rescued',
        statValue: `${sim.rescuedCount} ducks • ${sim.turtlesSpashed} turtles`,
        tip:
          sim.lost >= 3
            ? 'Hit Tidal Wave (Click/Space) near approaching red Snapping Turtles to splash them off the pond!'
            : sim.score >= target
              ? 'Champion Pond Guard! Surf Golden Duckling convoys straight into the Dock.'
              : 'Use Tidal Waves behind wandering Ducklings to rocket them straight into Sanctuary Dock.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.turtles.length * 0.05, intensity: Math.min(1, 0.4 + sim.turtles.length * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  void DUCKY_W;
  void DUCKY_H;

  return <StarGameHost {...props} game={game} />;
}
