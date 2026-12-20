import { useMemo, useRef } from 'react';
import { CRIMSON_BULL_CHARGE, type CrimsonBullChargeSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadBullAssets, type Bull3DAssets } from './assets';
import { handleBullFx } from './fx';
import {
  drawBullOverlay,
  initBull3D,
  updateBull3D,
  type Bull3DSceneState,
} from './scene';

export default function CrimsonBullChargeGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const chargeHoldRef = useRef(false);
  const lastLoggedSteerRef = useRef(100);

  const game = useMemo<Star3DGame<never, CrimsonBullChargeSim, Bull3DSceneState, Bull3DAssets>>(
    () => ({
      def: CRIMSON_BULL_CHARGE,
      theme: {
        accent: '#f97316',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #431407, #090403 82%)',
        backdrop: 'linear-gradient(180deg, #431407, #090403)',
        tagline: '3D Canyon Stampede • Ramps, Smash & Boulders',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer Smoothly', caption: 'Move pointer / drag or press A/D to carve continuously across the 3D canyon floor.' },
        { title: 'Charge & Jump', caption: 'Hold Space/Shift (or Hold on screen) to lower Rojo’s horns and shatter timber barricades!' },
        { title: 'Hit Ramps & Survive', caption: 'Launch off orange ramps to clear granite boulders—don’t lose all 3 Hearts!' },
      ],
      loadAssets: loadBullAssets,
      init3d: initBull3D,
      update3d: updateBull3D,
      drawOverlay: drawBullOverlay,
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(124,45,18,0.45)', 'rgba(28,10,5,0.9)', 0, 0);
        g.fillStyle = '#fb923c';
        g.fillRect(0, h * 0.72, w, h * 0.28);
        const cx = w * 0.5 + (step === 0 ? Math.sin(tSec * 4) * 50 : 0);
        const cy = step === 2 ? h * 0.54 - Math.abs(Math.sin(tSec * 4)) * 34 : h * 0.62;
        drawCutoutSprite(g, assets.worldImg, cx, cy, 1, 1); // keep asset ref used cleanly
        g.fillStyle = '#991b1b';
        g.beginPath();
        g.roundRect(cx - 18, cy - 12, 36, 22, 6);
        g.fill();
        g.fillStyle = '#fef3c7';
        g.fillRect(cx - 24, cy - 14, 12, 4);
        g.fillRect(cx + 12, cy - 14, 12, 4);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        lastLoggedSteerRef.current = qx;
        // Bottom-right corner taps Jump on touch; anywhere else charges!
        if (nx > 0.74 && ny > 0.74) return [1];
        chargeHoldRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedSteerRef.current) >= 4) {
          lastLoggedSteerRef.current = qx;
          return [0, qx, 0];
        }
        return null;
      },
      pointerUp: () => {
        if (chargeHoldRef.current) {
          chargeHoldRef.current = false;
          return [3];
        }
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [2];
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [1];
        return null;
      },
      keyUp: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [3];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        if (dir !== 0) {
          steerXRef.current = Math.max(0, Math.min(1, steerXRef.current + dir * 0.045));
          const qx = Math.round(steerXRef.current * 200);
          if (Math.abs(qx - lastLoggedSteerRef.current) >= 3) {
            lastLoggedSteerRef.current = qx;
            return [0, qx, 0];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleBullFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight);
      },
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Smash', value: `${sim.smashed}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Barricades Smashed',
        statValue: `${sim.smashed}`,
        tip:
          sim.hearts <= 0
            ? 'Watch for granite boulders and hit orange ramps to vault right over them!'
            : sim.score >= target
              ? 'Unstoppable stampede! Keep Salt Lick Fury rolling cleanly.'
              : 'Smash timber walls on Charge and hit every Golden Ring to grow your combo.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 80, intensity: sim.charging ? 0.9 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
