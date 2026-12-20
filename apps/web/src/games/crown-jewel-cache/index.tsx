import { useMemo, useRef } from 'react';
import { CROWN_JEWEL_CACHE, type CrownJewelCacheSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCrownAssets, type Crown3DAssets } from './assets';
import { handleCrownFx } from './fx';
import { drawCrownOverlay, initCrown3D, updateCrown3D, type Crown3DSceneState } from './scene';

export default function CrownJewelCacheGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const dashRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, CrownJewelCacheSim, Crown3DSceneState, Crown3DAssets>>(
    () => ({
      def: CROWN_JEWEL_CACHE,
      theme: {
        accent: '#facc15',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e1b4b, #070918 82%)',
        backdrop: 'linear-gradient(180deg, #1e1b4b, #070918)',
        tagline: '3D Sovereign Vault Runner • Scepter Dash & Crown Gates',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer the Royal Bridge', caption: 'Carve smoothly with pointer drag or A/D collecting Sovereign Sapphires.' },
        { title: 'Deploy Scepter Dash', caption: 'Hold Space / Shift (or touch hold) to smash gilded Crown Gates for x6 combos!' },
        { title: 'Vault Lasers & Acid Vats', caption: 'Tap W / Up or LEAP cleanly over low crimson Laser Grids and Acid Vats.' },
      ],
      loadAssets: loadCrownAssets,
      init3d: initCrown3D,
      update3d: updateCrown3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawCrownOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(30,27,75,0.45)', 'rgba(7,9,24,0.9)', 0, 0);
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
      onFx: (fx, fxEngine, volume) => handleCrownFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Seals', value: `${'👑'.repeat(sim.seals)}${'·'.repeat(Math.max(0, 3 - sim.seals))}`, tone: sim.seals === 1 ? 'bad' : 'good' },
        { label: 'Gates', value: `${sim.gatesSmashed}`, tone: 'accent' },
        { label: 'Jewels', value: `${sim.jewels}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Vault Gates & Jewels Cleared',
        statValue: `${sim.gatesSmashed} gates • ${sim.jewels} jewels`,
        tip:
          sim.seals <= 0
            ? 'Vault cleanly over low Laser Grids and Acid Vats with W/Up!'
            : sim.score >= target
              ? 'Sovereign Collector! Ruby Fever keeps bridge runs unstoppable at x6 multipliers.'
              : 'Tap Scepter Dash right before hitting Crown Gates so energy regenerates cleanly.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.dashing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
