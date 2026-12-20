import { useMemo, useRef } from 'react';
import { SAVANNA_TRAIL_RIDE, type SavannaTrailRideSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSavannaAssets, type Savanna3DAssets } from './assets';
import { handleSavannaFx } from './fx';
import {
  drawSavannaOverlay,
  initSavanna3D,
  updateSavanna3D,
  type Savanna3DSceneState,
} from './scene';

export default function SavannaTrailRideGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const boostRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, SavannaTrailRideSim, Savanna3DSceneState, Savanna3DAssets>>(
    () => ({
      def: SAVANNA_TRAIL_RIDE,
      theme: {
        accent: '#fb923c',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #78350f, #0c0a09 82%)',
        backdrop: 'linear-gradient(180deg, #78350f, #0c0a09)',
        tagline: '3D Savanna Rally • Dunes, Checkpoints & Nitro',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Carve the Trail', caption: 'Move pointer / drag or press A/D to steer the Safari Buggy around boulders.' },
        { title: 'Launch Dune Ramps', caption: 'Hit orange dune ramps or press W/Up to vault thorny barriers cleanly!' },
        { title: 'Hit Compass Arches', caption: 'Hold Space/Shift (or touch hold) for Nitro Surge and string golden Checkpoints.' },
      ],
      loadAssets: loadSavannaAssets,
      init3d: initSavanna3D,
      update3d: updateSavanna3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawSavannaOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(120,53,15,0.4)', 'rgba(12,10,9,0.9)', 0, 0);
        const cx = w * 0.5 + (step === 0 ? Math.sin(tSec * 4) * 52 : 0);
        const cy = step === 1 ? h * 0.52 - Math.abs(Math.sin(tSec * 4)) * 34 : h * 0.58;
        if (step === 2) {
          drawCutoutSprite(g, assets.propImg, w * 0.66, h * 0.44, 88, 88);
        }
        drawCutoutSprite(g, assets.heroImg, cx, cy, 126, 98);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        boostRef.current = true;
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
        if (boostRef.current) {
          boostRef.current = false;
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
        handleSavannaFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight);
      },
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Gates', value: `${sim.checkpoints}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Compass Checkpoints',
        statValue: `${sim.checkpoints} arches`,
        tip:
          sim.hearts <= 0
            ? 'Dodge jagged kopje boulders and jump red barricades when no ramp is nearby!'
            : sim.score >= target
              ? 'Master of the Serengeti trail! Keep Nitro Surge chains glowing.'
              : 'Collect blue Nitro canisters and hit every Golden Compass Gate.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.boosting ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
