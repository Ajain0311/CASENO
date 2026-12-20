import { useMemo, useRef } from 'react';
import { CITADEL_SIEGE_RUN, type CitadelSiegeRunSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCitadelAssets, type Citadel3DAssets } from './assets';
import { handleCitadelFx } from './fx';
import {
  drawCitadelOverlay,
  initCitadel3D,
  updateCitadel3D,
  type Citadel3DSceneState,
} from './scene';

export default function CitadelSiegeRunGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const chargeRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, CitadelSiegeRunSim, Citadel3DSceneState, Citadel3DAssets>>(
    () => ({
      def: CITADEL_SIEGE_RUN,
      theme: {
        accent: '#f59e0b',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #451a03, #090d16 82%)',
        backdrop: 'linear-gradient(180deg, #451a03, #090d16)',
        tagline: '3D Fortress Drawbridge • Gates, Trenches & Fireballs',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer the Ram', caption: 'Move pointer / drag or press A/D to guide the heavy Siege Ram across the stone bridge.' },
        { title: 'Breach Castle Gates', caption: 'Hold Space/Shift (or hold on screen) to lower the Iron Ram and shatter oak gates!' },
        { title: 'Vault Spike Trenches', caption: 'Tap W/Up or the bottom-right VAULT button to leap spiked trenches and dodge fireballs.' },
      ],
      loadAssets: loadCitadelAssets,
      init3d: initCitadel3D,
      update3d: updateCitadel3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawCitadelOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(69,26,3,0.45)', 'rgba(9,13,22,0.9)', 0, 0);
        const cx = w * 0.5 + (step === 0 ? Math.sin(tSec * 4) * 54 : 0);
        const cy = step === 2 ? h * 0.52 - Math.abs(Math.sin(tSec * 4.2)) * 36 : h * 0.58;
        if (step === 1) {
          drawCutoutSprite(g, assets.propImg, w * 0.52, h * 0.34, 96, 76);
        }
        drawCutoutSprite(g, assets.heroImg, cx, cy, 118, 98);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        chargeRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 3) {
          lastLoggedRef.current = qx;
          return [0, qx, 0];
        }
        return null;
      },
      pointerUp: () => {
        if (chargeRef.current) {
          chargeRef.current = false;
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
          if (Math.abs(qx - lastLoggedRef.current) >= 3) {
            lastLoggedRef.current = qx;
            return [0, qx, 0];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleCitadelFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight);
      },
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Breaches', value: `${sim.gatesSmashed}`, tone: 'accent' },
        { label: 'Crowns', value: `${sim.crowns}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Gates Breached',
        statValue: `${sim.gatesSmashed} gates • ${sim.crowns} crowns`,
        tip:
          sim.hearts <= 0
            ? 'Steer clear of smoking fireball craters and press Vault over spike trenches!'
            : sim.score >= target
              ? 'Fortress breached! Keep Royal Aegis chains rolling across the bridge.'
              : 'Time your Siege Charge to shatter oak portcullis gates cleanly for 90×streak.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.ramming ? 0.92 : 0.52 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
