import { useMemo, useRef } from 'react';
import { ANCIENT_SHARK_CHASE, type AncientSharkChaseSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSharkAssets, type Shark3DAssets } from './assets';
import { handleSharkFx } from './fx';
import { drawSharkOverlay, initShark3D, updateShark3D, type Shark3DSceneState } from './scene';

export default function AncientSharkChaseGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const crushRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, AncientSharkChaseSim, Shark3DSceneState, Shark3DAssets>>(
    () => ({
      def: ANCIENT_SHARK_CHASE,
      theme: {
        accent: '#60a5fa',
        accentSecondary: '#ef4444',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e3a5f, #020617 82%)',
        backdrop: 'linear-gradient(180deg, #1e3a5f, #020617)',
        tagline: '3D Mariana Megalodon Hunt • Pod Crush & Mines',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Hunt Down the Trench', caption: 'Steer continuously with pointer / drag or A/D to weave around spiky Depth Mines.' },
        { title: 'Jaw-Crush Sub Pods', caption: 'Hold Space/Shift (or touch hold) to crush yellow Research Bathyspheres cleanly!' },
        { title: 'Breach Over Hazards', caption: 'Tap W/Up or BREACH to vault Depth Charges and scoop crimson Blood-Frenzy Orbs.' },
      ],
      loadAssets: loadSharkAssets,
      init3d: initShark3D,
      update3d: updateShark3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawSharkOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(30,58,95,0.45)', 'rgba(2,6,23,0.9)', 0, 0);
        const cx = w * 0.45 + Math.sin(tSec * 3.5) * 44;
        const cy = step === 2 ? h * 0.54 - Math.abs(Math.sin(tSec * 4)) * 32 : h * 0.58;
        drawCutoutSprite(g, assets.heroImg, cx, cy, 114, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.72, h * 0.38, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        crushRef.current = true;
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
        if (crushRef.current) { crushRef.current = false; return [3]; }
        return null;
      },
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
          if (Math.abs(qx - lastLoggedRef.current) >= 3) {
            lastLoggedRef.current = qx;
            return [0, qx, 0];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleSharkFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Pods', value: `${sim.podsCrushed}`, tone: 'accent' },
        { label: 'Tuna', value: `${sim.tunaEaten}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Sub Pods Crushed',
        statValue: `${sim.podsCrushed} pods • ${sim.tunaEaten} tuna`,
        tip:
          sim.hearts <= 0
            ? 'Hold Jaw-Crush through yellow Sub Pods and press W/Up to leap spiked Depth Mines!'
            : sim.score >= target
              ? 'Apex Mariana Megalodon! Keep Blood-Frenzy chains tearing through pods.'
              : 'Conserve Jaw Stamina between pods and snatch blue Tuna shoals to reach x6.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 90, intensity: sim.crushing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
