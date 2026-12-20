import { useMemo, useRef } from 'react';
import { SUNSTONE_VAULT, type SunstoneVaultSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSunstoneAssets, type Sunstone3DAssets } from './assets';
import { handleSunstoneFx } from './fx';
import { drawSunstoneOverlay, initSunstone3D, updateSunstone3D, type Sunstone3DSceneState } from './scene';

export default function SunstoneVaultGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const dashRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, SunstoneVaultSim, Sunstone3DSceneState, Sunstone3DAssets>>(
    () => ({
      def: SUNSTONE_VAULT,
      theme: {
        accent: '#facc15',
        accentSecondary: '#fb923c',
        bgGradient: 'radial-gradient(circle at 50% 30%, #78350f, #140802 82%)',
        backdrop: 'linear-gradient(180deg, #78350f, #140802)',
        tagline: '3D Aztec Causeway • Jaguar Dash & Basalt Seals',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer the Solar Causeway', caption: 'Weave smoothly with pointer drag or A/D grabbing Golden Sunstone Discs.' },
        { title: 'Unleash Jaguar Dash', caption: 'Hold Space / Shift (or touch hold) to smash Basalt Sun Seals for x6 combos!' },
        { title: 'Vault Saw Blades & Magma', caption: 'Tap W / Up or LEAP cleanly over Saw Blades and glowing Magma Trenches.' },
      ],
      loadAssets: loadSunstoneAssets,
      init3d: initSunstone3D,
      update3d: updateSunstone3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawSunstoneOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(120,53,15,0.45)', 'rgba(20,8,2,0.9)', 0, 0);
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
      onFx: (fx, fxEngine, volume) => handleSunstoneFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Seals', value: `${'☀️'.repeat(sim.seals)}${'·'.repeat(Math.max(0, 3 - sim.seals))}`, tone: sim.seals === 1 ? 'bad' : 'good' },
        { label: 'Smashed', value: `${sim.sealsSmashed}`, tone: 'accent' },
        { label: 'Sunstones', value: `${sim.discs}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Causeway Relics Claimed',
        statValue: `${sim.sealsSmashed} seals • ${sim.discs} discs`,
        tip:
          sim.seals <= 0
            ? 'Vault cleanly over spinning Saw Blades and glowing Magma Trenches with W/Up!'
            : sim.score >= target
              ? 'Sunstone Sovereign! Eclipse Solar Flares sweep full stretches at x6 multipliers.'
              : 'Tap Jaguar Dash right before Basalt Seals so energy recovers between waves.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.dashing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
