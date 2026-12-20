import { useMemo, useRef } from 'react';
import { GOLDEN_WYRM_QUEST, type GoldenWyrmQuestSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadWyrm3DAssets, type Wyrm3DAssets } from './assets';
import { handleWyrm3DFx } from './fx';
import { drawWyrmOverlay, initWyrm3D, updateWyrm3D, type Wyrm3DSceneState } from './scene';

export default function GoldenWyrmQuestGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const breathRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, GoldenWyrmQuestSim, Wyrm3DSceneState, Wyrm3DAssets>>(
    () => ({
      def: GOLDEN_WYRM_QUEST,
      theme: {
        accent: '#fb923c',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #7c2d12, #140502 82%)',
        backdrop: 'linear-gradient(180deg, #7c2d12, #140502)',
        tagline: '3D Volcanic Dragon Cavern • Wyrmfire & Obsidian Melt',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Bank the Golden Wyrm', caption: 'Steer smoothly with pointer drag or A/D through treasure arches claiming Gold Hoards.' },
        { title: 'Melt Obsidian Vault Gates', caption: 'Hold Space / Shift (or touch hold) to breathe Wyrmfire and shatter tall Obsidian Gates!' },
        { title: 'Soar Crystal Spires & Lava', caption: 'Tap W / Up or SOAR cleanly over low Crystal Spires and glowing Magma Flows.' },
      ],
      loadAssets: loadWyrm3DAssets,
      init3d: initWyrm3D,
      update3d: updateWyrm3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawWyrmOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(124,45,18,0.45)', 'rgba(20,5,2,0.9)', 0, 0);
        drawCutoutSprite(g, assets.heroImg, w * 0.45 + Math.sin(tSec * 3.5) * 44, h * 0.56, 108, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.74, h * 0.36, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200); lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        breathRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        return null;
      },
      pointerUp: () => { if (breathRef.current) { breathRef.current = false; return [3]; } return null; },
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
      onFx: (fx, fxEngine, volume) => handleWyrm3DFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Scales', value: `${'🐉'.repeat(sim.scales)}${'·'.repeat(Math.max(0, 3 - sim.scales))}`, tone: sim.scales === 1 ? 'bad' : 'good' },
        { label: 'Melted', value: `${sim.gatesMelted}`, tone: 'accent' },
        { label: 'Hoards', value: `${sim.hoards}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Obsidian Gates & Hoards',
        statValue: `${sim.gatesMelted} gates • ${sim.hoards} hoards`,
        tip:
          sim.scales <= 0
            ? 'Soar cleanly over Crystal Spires & Magma Flows with W/Up!'
            : sim.score >= target
              ? 'Elder Golden Wyrm! Timed Wyrmfire bursts turn heavy gates into x6 treasure streaks.'
              : 'Release Wyrmfire after melting an Obsidian Gate to regenerate flame energy rapidly.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.breathing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
