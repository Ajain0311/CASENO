import { useMemo, useRef } from 'react';
import { RIVER_ANGLER_CHALLENGE, type RiverAnglerChallengeSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadRiverAssets, type River3DAssets } from './assets';
import { handleRiverFx } from './fx';
import { drawRiverOverlay, initRiver3D, updateRiver3D, type River3DSceneState } from './scene';

export default function RiverAnglerChallengeGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, RiverAnglerChallengeSim, River3DSceneState, River3DAssets>>(
    () => ({
      def: RIVER_ANGLER_CHALLENGE,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #075985, #06101c 82%)',
        backdrop: 'linear-gradient(180deg, #075985, #06101c)',
        tagline: '3D Canyon Rapid Skiff • Spinner Casts & King Salmon',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Carve the Rapids', caption: 'Move pointer / drag or A/D to dodge boulder shoals across the canyon river.' },
        { title: 'Cast Forward Spinner Lures', caption: 'Click or press Space to reel jumping King Salmon & Trout cleanly from up ahead!' },
        { title: 'Jump Driftwood Logs', caption: 'Tap W/Up or JUMP to vault timber logs cleanly—don’t lose all 3 Hull Hearts!' },
      ],
      loadAssets: loadRiverAssets,
      init3d: initRiver3D,
      update3d: updateRiver3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawRiverOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(7,89,133,0.45)', 'rgba(6,16,28,0.9)', 0, 0);
        const cx = w * 0.45 + Math.sin(tSec * 3.5) * 44;
        const cy = step === 2 ? h * 0.54 - Math.abs(Math.sin(tSec * 4)) * 30 : h * 0.58;
        drawCutoutSprite(g, assets.heroImg, cx, cy, 108, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.72, h * 0.38, 66, 66);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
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
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [2];
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [1];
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
        handleRiverFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight);
      },
      hud: (sim) => [
        { label: 'Hull', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Catch', value: `${sim.caught}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Fish Reeled',
        statValue: `${sim.caught} catch`,
        tip:
          sim.hearts <= 0
            ? 'Jump low timber dams with W/Up and steer clear of jagged Shoal rocks!'
            : sim.score >= target
              ? 'Master Alpine Angler! Cast Spinner hooks right as Golden Trout spawn.'
              : 'Use forward Cast-Snap bursts (Click/Space) when aligned with jumping King Salmon.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.frenzyMs > 0 ? 0.9 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
