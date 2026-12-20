import { useMemo, useRef } from 'react';
import { TRIPLE_ORBIT_CHALLENGE, type TripleOrbitChallengeSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadAstroAssets, type Astro3DAssets } from './assets';
import { handleAstroFx } from './fx';
import { drawAstroOverlay, initAstro3D, updateAstro3D, type Astro3DSceneState } from './scene';

export default function TripleOrbitChallengeGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const phaseRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, TripleOrbitChallengeSim, Astro3DSceneState, Astro3DAssets>>(
    () => ({
      def: TRIPLE_ORBIT_CHALLENGE,
      theme: {
        accent: '#facc15',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #312e81, #090d16 82%)',
        backdrop: 'linear-gradient(180deg, #312e81, #090d16)',
        tagline: '3D Astrolabe Corridor • Phase Armor & Pendulum Blades',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer the Clockwork Craft', caption: 'Move pointer / drag or press A/D down the rotating 3D Royal Astrolabe track.' },
        { title: 'Shatter Amber Seals', caption: 'Hold Space/Shift (or touch hold) for Phase Armor smashing Amber Seals cleanly!' },
        { title: 'Vault Lasers & Pendulums', caption: 'Tap W/Up or VAULT to clear crimson Laser Beams and swinging Pendulum Blades.' },
      ],
      loadAssets: loadAstroAssets,
      init3d: initAstro3D,
      update3d: updateAstro3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawAstroOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(49,46,129,0.45)', 'rgba(9,13,22,0.9)', 0, 0);
        drawCutoutSprite(g, assets.heroImg, w * 0.45 + Math.sin(tSec * 3.5) * 44, h * 0.56, 108, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.72, h * 0.36, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200); lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        phaseRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        return null;
      },
      pointerUp: () => { if (phaseRef.current) { phaseRef.current = false; return [3]; } return null; },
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
      onFx: (fx, fxEngine, volume) => handleAstroFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Seals', value: `${'♥'.repeat(sim.seals)}${'♡'.repeat(Math.max(0, 3 - sim.seals))}`, tone: sim.seals === 1 ? 'bad' : 'good' },
        { label: 'Smashed', value: `${sim.sealsSmashed}`, tone: 'accent' },
        { label: 'Jewels', value: `${sim.jewels}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Clockwork Seals Broken',
        statValue: `${sim.sealsSmashed} seals • ${sim.jewels} jewels`,
        tip:
          sim.seals <= 0
            ? 'Tap W/Up or VAULT cleanly over low crimson Laser Beams & Pendulum Blades!'
            : sim.score >= target
              ? 'Grand Clockwork Navigator! Time-Lock Aegis makes bridge runs unstoppable.'
              : 'Hold Phase Armor just as you meet Amber Seals to conserve energy and keep x6 streaks.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.phasing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
