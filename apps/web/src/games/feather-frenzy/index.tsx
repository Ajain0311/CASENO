import { useMemo, useRef } from 'react';
import { FEATHER_FRENZY, type FeatherFrenzySim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadFeatherAssets, type Feather3DAssets } from './assets';
import { handleFeatherFx } from './fx';
import {
  drawFeatherOverlay,
  initFeather3D,
  updateFeather3D,
  type Feather3DSceneState,
} from './scene';

export default function FeatherFrenzyGame(props: GameEngineProps) {
  const steerRef = useRef({ x: 0.5, y: 0.5 });
  const lastLoggedRef = useRef({ x: 100, y: 100 });

  const game = useMemo<Star3DGame<never, FeatherFrenzySim, Feather3DSceneState, Feather3DAssets>>(
    () => ({
      def: FEATHER_FRENZY,
      theme: {
        accent: '#f43f5e',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #064e3b, #090d16 82%)',
        backdrop: 'linear-gradient(180deg, #064e3b, #090d16)',
        tagline: '3D Canopy Flight • Piñata Chains & Swoop Hoops',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Glide Free in 3D', caption: 'Move pointer / drag or press WASD / Arrows to fly through the tropical canopy.' },
        { title: 'Pop Piñata Clusters', caption: 'Strike golden Spark Balloons to detonate nearby balloons in huge chain combos!' },
        { title: 'Fiesta Swoop Dash', caption: 'Click/Space or tap SWOOP to spin invulnerably through Bamboo Windmills.' },
      ],
      loadAssets: loadFeatherAssets,
      init3d: initFeather3D,
      update3d: updateFeather3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawFeatherOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(6,78,59,0.45)', 'rgba(9,13,22,0.9)', 0, 0);
        const cx = w * 0.45 + Math.sin(tSec * 3.5) * 44;
        const cy = h * 0.52 + Math.cos(tSec * 3.5) * 24;
        if (step === 1) {
          drawCutoutSprite(g, assets.heroImg, w * 0.28, h * 0.46, 86, 86);
        }
        drawCutoutSprite(g, assets.propImg, cx, cy, 108, 108);
      },
      pointerDown: (_sim, nx, ny) => {
        steerRef.current = { x: nx, y: ny };
        const qx = Math.round(nx * 200);
        const qy = Math.round(ny * 200);
        lastLoggedRef.current = { x: qx, y: qy };
        return [[0, qx, qy], [1]];
      },
      pointerMove: (_sim, nx, ny) => {
        steerRef.current = { x: nx, y: ny };
        const qx = Math.round(nx * 200);
        const qy = Math.round(ny * 200);
        if (Math.abs(qx - lastLoggedRef.current.x) >= 3 || Math.abs(qy - lastLoggedRef.current.y) >= 3) {
          lastLoggedRef.current = { x: qx, y: qy };
          return [0, qx, qy];
        }
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [1];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let dx = 0;
        let dy = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dx -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dx += 1;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) dy -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) dy += 1;
        if (dx !== 0 || dy !== 0) {
          steerRef.current = {
            x: Math.max(0, Math.min(1, steerRef.current.x + dx * 0.042)),
            y: Math.max(0, Math.min(1, steerRef.current.y + dy * 0.042)),
          };
          const qx = Math.round(steerRef.current.x * 200);
          const qy = Math.round(steerRef.current.y * 200);
          if (Math.abs(qx - lastLoggedRef.current.x) >= 3 || Math.abs(qy - lastLoggedRef.current.y) >= 3) {
            lastLoggedRef.current = { x: qx, y: qy };
            return [0, qx, qy];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleFeatherFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight);
      },
      hud: (sim) => [
        { label: 'Plumage', value: `${'♥'.repeat(sim.armor)}${'♡'.repeat(Math.max(0, 3 - sim.armor))}`, tone: sim.armor === 1 ? 'bad' : 'good' },
        { label: 'Popped', value: `${sim.popped}`, tone: 'accent' },
        { label: 'Hoops', value: `${sim.hoops}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Piñata Balloons Popped',
        statValue: `${sim.popped} balloons • ${sim.hoops} hoops`,
        tip:
          sim.armor <= 0
            ? 'Use Fiesta Swoop (Click/Space) to barrel-roll safely past spinning Bamboo Windmills!'
            : sim.score >= target
              ? 'Sky fiesta champion! Keep Spark Balloon chain explosions rolling.'
              : 'Aim for golden Spark Balloons to pop whole clusters at once.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 90, intensity: sim.swoopMs > 0 ? 0.92 : 0.55 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
