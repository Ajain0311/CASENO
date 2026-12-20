import { useMemo, useRef } from 'react';
import { FOX_CRYSTAL_TRAIL, type FoxCrystalTrailSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadFoxAssets, type Fox3DAssets } from './assets';
import { handleFoxFx } from './fx';
import { drawFoxOverlay, initFox3D, updateFox3D, type Fox3DSceneState } from './scene';

export default function FoxCrystalTrailGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const dashRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, FoxCrystalTrailSim, Fox3DSceneState, Fox3DAssets>>(
    () => ({
      def: FOX_CRYSTAL_TRAIL,
      theme: {
        accent: '#fb923c',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #7c2d12, #130704 82%)',
        backdrop: 'linear-gradient(180deg, #7c2d12, #130704)',
        tagline: '3D Autumn Forest Ridge • Foxfire Dash & Briar Smash',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Carve the Forest Ridge', caption: 'Steer smoothly with pointer drag or A/D between crimson Briar Walls and purple Crystals.' },
        { title: 'Unleash Foxfire Dash', caption: 'Hold Space/Shift (or touch hold) to cloak the Fox in Foxfire and smash right through Briars!' },
        { title: 'Leap Fallen Logs & Thorns', caption: 'Tap W/Up or LEAP cleanly over low Fallen Logs and glowing Thorn Pits.' },
      ],
      loadAssets: loadFoxAssets,
      init3d: initFox3D,
      update3d: updateFox3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawFoxOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(124,45,18,0.45)', 'rgba(19,7,4,0.9)', 0, 0);
        drawCutoutSprite(g, assets.heroImg, w * 0.45 + Math.sin(tSec * 3.5) * 44, h * 0.56, 108, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.74, h * 0.36, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200); lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        dashRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        return null;
      },
      pointerUp: () => { if (dashRef.current) { dashRef.current = false; return [3]; } return null; },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [2];
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [1];
        return null;
      },
      keyUp: (_sim, key) => (key === ' ' || key === 'Shift' ? [3] : null),
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        if (dir !== 0) {
          steerXRef.current = Math.max(0, Math.min(1, steerXRef.current + dir * 0.045));
          const qx = Math.round(steerXRef.current * 200);
          if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleFoxFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Hearts', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Briars', value: `${sim.briarsSmashed}`, tone: 'accent' },
        { label: 'Crystals', value: `${sim.crystals}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Briars & Crystals Cleared',
        statValue: `${sim.briarsSmashed} briars • ${sim.crystals} crystals`,
        tip:
          sim.hearts <= 0
            ? 'Leap over low Fallen Logs & Thorn Pits with W/Up while weaving into purple Crystals!'
            : sim.score >= target
              ? 'Alpha Ridge Sprinter! Timed Foxfire bursts turn dense Briars into instant x6 streaks.'
              : 'Tap Foxfire Dash only right before hitting Briars so energy stays topped up.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.dashing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
