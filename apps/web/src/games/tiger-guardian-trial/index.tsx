import { useMemo, useRef } from 'react';
import { TIGER_GUARDIAN_TRIAL, type TigerGuardianTrialSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadTigerAssets, type Tiger3DAssets } from './assets';
import { handleTigerFx } from './fx';
import { drawTigerOverlay, initTiger3D, updateTiger3D, type Tiger3DSceneState } from './scene';

export default function TigerGuardianTrialGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const dashRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, TigerGuardianTrialSim, Tiger3DSceneState, Tiger3DAssets>>(
    () => ({
      def: TIGER_GUARDIAN_TRIAL,
      theme: {
        accent: '#10b981',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #064e3b, #03120b 82%)',
        backdrop: 'linear-gradient(180deg, #064e3b, #03120b)',
        tagline: '3D Bamboo Temple Gauntlet • Tiger Dash & Ward Gates',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Carve the Bamboo Gauntlet', caption: 'Steer smoothly with pointer drag or A/D sweeping glowing Guardian Talismans.' },
        { title: 'Smash Jade Ward Gates', caption: 'Hold Space / Shift (or touch hold) for Tiger Dash breaking sealed Gates for x6 combos!' },
        { title: 'Vault Trap Stakes & Pits', caption: 'Tap W / Up or LEAP cleanly over crimson Bamboo Stakes and Spike Trenches.' },
      ],
      loadAssets: loadTigerAssets,
      init3d: initTiger3D,
      update3d: updateTiger3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawTigerOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(6,78,59,0.45)', 'rgba(3,18,11,0.9)', 0, 0);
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
      onFx: (fx, fxEngine, volume) => handleTigerFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Spirits', value: `${'🐯'.repeat(sim.spirits)}${'·'.repeat(Math.max(0, 3 - sim.spirits))}`, tone: sim.spirits === 1 ? 'bad' : 'good' },
        { label: 'Doors', value: `${sim.doorsSmashed}`, tone: 'accent' },
        { label: 'Talismans', value: `${sim.talismans}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Bamboo Doors & Talismans',
        statValue: `${sim.doorsSmashed} doors • ${sim.talismans} talismans`,
        tip:
          sim.spirits <= 0
            ? 'Vault cleanly over Bamboo Stakes and Spike Trenches with W/Up!'
            : sim.score >= target
              ? 'Master Tiger Guardian! Golden Amulets grant unstoppable x6 runs.'
              : 'Tap Tiger Dash right before Jade Ward Doors so charge stays healthy.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.dashing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
