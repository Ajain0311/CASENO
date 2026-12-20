import { useMemo, useRef } from 'react';
import { BRIGHT_STAR_CONSTELLATIONS, type BrightStarConstellationsSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadBrightAssets, type Bright3DAssets } from './assets';
import { handleBrightFx } from './fx';
import { drawBrightOverlay, initBright3D, updateBright3D, type Bright3DSceneState } from './scene';

export default function BrightStarConstellationsGame(props: GameEngineProps) {
  const steerRef = useRef({ x: 0.5, y: 0.5 });
  const lastLoggedRef = useRef({ x: 100, y: 100 });

  const game = useMemo<Star3DGame<never, BrightStarConstellationsSim, Bright3DSceneState, Bright3DAssets>>(
    () => ({
      def: BRIGHT_STAR_CONSTELLATIONS,
      theme: {
        accent: '#22d3ee',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #0c4a6e, #040914 82%)',
        backdrop: 'linear-gradient(180deg, #0c4a6e, #040914)',
        tagline: '3D Hyperspace Starfighter • Quasar Warp Gates & Ion Cannons',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Dive in Hyperspace 3D', caption: 'Move pointer / drag or press WASD/Arrows to thread luminous Constellation Gates.' },
        { title: 'Twin Ion Pulse', caption: 'Click or press Space/Shift to blast ahead—shattering Rogue Asteroids cleanly!' },
        { title: 'Catch Starlight Overdrive', caption: 'Dive through Violet Star Crystals for supersonic invulnerable warp!' },
      ],
      loadAssets: loadBrightAssets,
      init3d: initBright3D,
      update3d: updateBright3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawBrightOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(12,74,110,0.45)', 'rgba(4,9,20,0.9)', 0, 0);
        drawCutoutSprite(g, assets.heroImg, w * 0.42 + Math.sin(tSec * 3.5) * 40, h * 0.54, 108, 92);
        drawCutoutSprite(g, assets.propImg, w * 0.72, h * 0.42, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerRef.current = { x: nx, y: ny };
        const qx = Math.round(nx * 200), qy = Math.round(ny * 200);
        lastLoggedRef.current = { x: qx, y: qy };
        return [[0, qx, qy], [1]];
      },
      pointerMove: (_sim, nx, ny) => {
        steerRef.current = { x: nx, y: ny };
        const qx = Math.round(nx * 200), qy = Math.round(ny * 200);
        if (Math.abs(qx - lastLoggedRef.current.x) >= 3 || Math.abs(qy - lastLoggedRef.current.y) >= 3) {
          lastLoggedRef.current = { x: qx, y: qy };
          return [0, qx, qy];
        }
        return null;
      },
      keyDown: (_sim, key) => (key === ' ' || key === 'Shift' ? [1] : null),
      tick: (_sim, _ui, keys) => {
        let dx = 0, dy = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dx -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dx += 1;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) dy -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) dy += 1;
        if (dx !== 0 || dy !== 0) {
          steerRef.current = { x: Math.max(0, Math.min(1, steerRef.current.x + dx * 0.042)), y: Math.max(0, Math.min(1, steerRef.current.y + dy * 0.042)) };
          const qx = Math.round(steerRef.current.x * 200), qy = Math.round(steerRef.current.y * 200);
          if (Math.abs(qx - lastLoggedRef.current.x) >= 3 || Math.abs(qy - lastLoggedRef.current.y) >= 3) {
            lastLoggedRef.current = { x: qx, y: qy };
            return [0, qx, qy];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleBrightFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Hull', value: `${'♥'.repeat(sim.hull)}${'♡'.repeat(Math.max(0, 3 - sim.hull))}`, tone: sim.hull === 1 ? 'bad' : 'good' },
        { label: 'Gates', value: `${sim.gates}`, tone: 'accent' },
        { label: 'Shattered', value: `${sim.rocksBlasted}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Warp Gates Threaded',
        statValue: `${sim.gates} gates • ${sim.rocksBlasted} blasted`,
        tip:
          sim.hull <= 0
            ? 'Fire Twin Ion Cannons (Click/Space) cleanly before grey Rogue Asteroids cross your lane!'
            : sim.score >= target
              ? 'Hyperspace Ace! Gold Quasars & Overdrive keep streaks locked at x6.'
              : 'Thread every cyan Warp Gate cleanly without missing to climb toward x6 streaks.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 90, intensity: sim.overdriveMs > 0 ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
