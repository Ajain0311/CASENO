import { useMemo, useRef } from 'react';
import { THUNDER_CROWN_TRIAL, type ThunderCrownTrialSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadThunderAssets, type Thunder3DAssets } from './assets';
import { handleThunderFx } from './fx';
import { drawThunderOverlay, initThunder3D, updateThunder3D, type Thunder3DSceneState } from './scene';

export default function ThunderCrownTrialGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const dashRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, ThunderCrownTrialSim, Thunder3DSceneState, Thunder3DAssets>>(
    () => ({
      def: THUNDER_CROWN_TRIAL,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e3a8a, #050918 82%)',
        backdrop: 'linear-gradient(180deg, #1e3a8a, #050918)',
        tagline: '3D Storm Spire Skyway • Lightning Dash & Tempest Pillars',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer the Storm Skyway', caption: 'Carve smoothly with pointer drag or A/D sweeping glowing Royal Bolts.' },
        { title: 'Unleash Lightning Dash', caption: 'Hold Space / Shift (or touch hold) to shatter Tempest Pillars for x6 chains!' },
        { title: 'Vault Arcs & Storm Trenches', caption: 'Tap W / Up or LEAP cleanly over orange Arc Tripwires and Crimson Trenches.' },
      ],
      loadAssets: loadThunderAssets,
      init3d: initThunder3D,
      update3d: updateThunder3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawThunderOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(30,58,138,0.45)', 'rgba(5,9,24,0.9)', 0, 0);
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
      onFx: (fx, fxEngine, volume) => handleThunderFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Crowns', value: `${'⚡'.repeat(sim.crowns)}${'·'.repeat(Math.max(0, 3 - sim.crowns))}`, tone: sim.crowns === 1 ? 'bad' : 'good' },
        { label: 'Pillars', value: `${sim.pillarsSmashed}`, tone: 'accent' },
        { label: 'Bolts', value: `${sim.bolts}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Tempest Pillars & Bolts',
        statValue: `${sim.pillarsSmashed} pillars • ${sim.bolts} bolts`,
        tip:
          sim.crowns <= 0
            ? 'Vault cleanly over orange Arc Tripwires and Storm Trenches with W/Up!'
            : sim.score >= target
              ? 'Lord of the Storm! Thunder Crown Fever melts full waves effortlessly.'
              : 'Pulse Lightning Dash right before Tempest Pillars to keep charge brimming.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.dashing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
