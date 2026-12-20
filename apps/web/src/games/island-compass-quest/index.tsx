import { useMemo, useRef } from 'react';
import { ISLAND_COMPASS_QUEST, type IslandCompassQuestSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadIslandAssets, type Island3DAssets } from './assets';
import { handleIslandFx } from './fx';
import { drawIslandOverlay, initIsland3D, updateIsland3D, type Island3DSceneState } from './scene';

export default function IslandCompassQuestGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const surgeRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, IslandCompassQuestSim, Island3DSceneState, Island3DAssets>>(
    () => ({
      def: ISLAND_COMPASS_QUEST,
      theme: {
        accent: '#22d3ee',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #0e7490, #04141d 82%)',
        backdrop: 'linear-gradient(180deg, #0e7490, #04141d)',
        tagline: '3D Caribbean Reef Channel • Tailwind Surge & Doubloons',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Helm the Reef Catamaran', caption: 'Steer smoothly with pointer drag or A/D through channel buoys toward Gold Doubloons.' },
        { title: 'Trigger Tailwind Surge', caption: 'Hold Space/Shift (or touch hold) to smash Floating Crates right in your wake!' },
        { title: 'Wave-Leap Kegs & Sandbars', caption: 'Tap W/Up or LEAP cleanly over floating Crimson Powder Kegs and yellow Coral Sandbars.' },
      ],
      loadAssets: loadIslandAssets,
      init3d: initIsland3D,
      update3d: updateIsland3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawIslandOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(14,116,144,0.45)', 'rgba(4,20,29,0.9)', 0, 0);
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
      onFx: (fx, fxEngine, volume) => handleIslandFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Hulls', value: `${'⚓'.repeat(sim.hulls)}${'·'.repeat(Math.max(0, 3 - sim.hulls))}`, tone: sim.hulls === 1 ? 'bad' : 'good' },
        { label: 'Crates', value: `${sim.cratesBroken}`, tone: 'accent' },
        { label: 'Coins', value: `${sim.doubloons}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Channel Crates & Doubloons',
        statValue: `${sim.cratesBroken} crates • ${sim.doubloons} doubloons`,
        tip:
          sim.hulls <= 0
            ? 'Wave-Leap over floating Powder Kegs and yellow Coral Sandbars with W/Up!'
            : sim.score >= target
              ? 'Master Reef Navigator! Tailwind Compass charges give uninterrupted Crate-smash streaks.'
              : 'Engage Tailwind Surge right as you line up Supply Crates to preserve charge.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.surging ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
