import { useMemo, useRef } from 'react';
import { GOLDEN_CELESTIAL_SEAL, type GoldenCelestialSealSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadGoldenSealAssets, type GoldenSeal3DAssets } from './assets';
import { handleGoldenSealFx } from './fx';
import { drawGoldenSealOverlay, initGoldenSeal3D, updateGoldenSeal3D, type GoldenSeal3DSceneState } from './scene';

export default function GoldenCelestialSealGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const dashRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, GoldenCelestialSealSim, GoldenSeal3DSceneState, GoldenSeal3DAssets>>(
    () => ({
      def: GOLDEN_CELESTIAL_SEAL,
      theme: {
        accent: '#facc15',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #78350f, #0f0a04 82%)',
        backdrop: 'linear-gradient(180deg, #78350f, #0f0a04)',
        tagline: '3D Orbital Sky-Bridge • Dawn Surge & Eclipse Gates',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer the Astral Bridge', caption: 'Carve smoothly with pointer drag or A/D sweeping orbiting Golden Seals.' },
        { title: 'Ignite Dawn Surge', caption: 'Hold Space / Shift (or touch hold) to smash Eclipse Iron Gates for x6 combos!' },
        { title: 'Vault Meteor Rifts & Lasers', caption: 'Tap W / Up or LEAP cleanly over crimson Solar Lasers and Meteor Rifts.' },
      ],
      loadAssets: loadGoldenSealAssets,
      init3d: initGoldenSeal3D,
      update3d: updateGoldenSeal3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawGoldenSealOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(120,53,15,0.45)', 'rgba(15,10,4,0.9)', 0, 0);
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
      onFx: (fx, fxEngine, volume) => handleGoldenSealFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Seals', value: `${'☀️'.repeat(sim.seals)}${'·'.repeat(Math.max(0, 3 - sim.seals))}`, tone: sim.seals === 1 ? 'bad' : 'good' },
        { label: 'Smashed', value: `${sim.gatesSmashed}`, tone: 'accent' },
        { label: 'Collected', value: `${sim.collected}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Celestial Seals & Gates',
        statValue: `${sim.gatesSmashed} gates • ${sim.collected} seals`,
        tip:
          sim.seals <= 0
            ? 'Jump cleanly over Solar Lasers and Meteor Rifts with W/Up!'
            : sim.score >= target
              ? 'Astral Sovereign! Halo Fever orbs turn whole sky-bridge waves into x6 streaks.'
              : 'Pulse Dawn Surge right before Eclipse Gates to preserve charge.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.dashing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
