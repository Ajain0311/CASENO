import { useMemo, useRef } from 'react';
import { EMERALD_CLOVER_CACHE, type EmeraldCloverCacheSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadEmeraldAssets, type Emerald3DAssets } from './assets';
import { handleEmeraldFx } from './fx';
import { drawEmeraldOverlay, initEmerald3D, updateEmerald3D, type Emerald3DSceneState } from './scene';

export default function EmeraldCloverCacheGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const surgeRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, EmeraldCloverCacheSim, Emerald3DSceneState, Emerald3DAssets>>(
    () => ({
      def: EMERALD_CLOVER_CACHE,
      theme: {
        accent: '#34d399',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #065f46, #02150e 82%)',
        backdrop: 'linear-gradient(180deg, #065f46, #02150e)',
        tagline: '3D Enchanted Glade Runner • Clover Surge & Rune Gates',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Carve the Emerald Glade', caption: 'Steer smoothly with pointer drag or A/D scooping 4-Leaf Clovers.' },
        { title: 'Unleash Clover Surge', caption: 'Hold Space / Shift (or touch hold) smashing through mossy Rune Gates!' },
        { title: 'Vault Fairy Rings & Thorns', caption: 'Tap W / Up or LEAP cleanly over glowing Fairy-Ring Traps and Thorns.' },
      ],
      loadAssets: loadEmeraldAssets,
      init3d: initEmerald3D,
      update3d: updateEmerald3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawEmeraldOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(6,95,70,0.45)', 'rgba(2,21,14,0.9)', 0, 0);
        drawCutoutSprite(g, assets.heroImg, w * 0.45 + Math.sin(tSec * 3.5) * 44, h * 0.56, 108, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.74, h * 0.36, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200); lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        surgeRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        return null;
      },
      pointerUp: () => { if (surgeRef.current) { surgeRef.current = false; return [3]; } return null; },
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
      onFx: (fx, fxEngine, volume) => handleEmeraldFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Hearts', value: `${'🍀'.repeat(sim.hearts)}${'·'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Gates', value: `${sim.gatesSmashed}`, tone: 'accent' },
        { label: 'Clovers', value: `${sim.clovers}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Glade Gates & Clovers Cleared',
        statValue: `${sim.gatesSmashed} gates • ${sim.clovers} clovers`,
        tip:
          sim.hearts <= 0
            ? 'Antler Vault cleanly over red Fairy-Ring Traps and Thorns with W/Up!'
            : sim.score >= target
              ? 'Champion of the Glade! Prism Shamrock boosts smash Rune Gates effortlessly.'
              : 'Engage Clover Surge right before mossy Rune Gates to conserve charge.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.surging ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
