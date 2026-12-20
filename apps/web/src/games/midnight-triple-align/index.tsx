import { useMemo, useRef } from 'react';
import { MIDNIGHT_TRIPLE_ALIGN, type MidnightTripleAlignSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadMidnightAssets, type Midnight3DAssets } from './assets';
import { handleMidnightFx } from './fx';
import { drawMidnightOverlay, initMidnight3D, updateMidnight3D, type Midnight3DSceneState } from './scene';

export default function MidnightTripleAlignGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const dashRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, MidnightTripleAlignSim, Midnight3DSceneState, Midnight3DAssets>>(
    () => ({
      def: MIDNIGHT_TRIPLE_ALIGN,
      theme: {
        accent: '#c084fc',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #4c1d95, #070412 82%)',
        backdrop: 'linear-gradient(180deg, #4c1d95, #070412)',
        tagline: '3D Midnight Clocktower Express • Eclipse Dash & Belfry Seals',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Carve the Gothic Skyline', caption: 'Steer smoothly across rooftop ridges with pointer drag or A/D sweeping Lunar Crests.' },
        { title: 'Blast Iron Belfry Seals', caption: 'Hold Space / Shift (or touch hold) for Eclipse Dash smashing sealed Iron Gates for x6 chains!' },
        { title: 'Vault Brass Scythes & Chasms', caption: 'Tap W / Up or LEAP cleanly over spinning Brass Scythes and Eclipse Chasms.' },
      ],
      loadAssets: loadMidnightAssets,
      init3d: initMidnight3D,
      update3d: updateMidnight3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawMidnightOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(76,29,149,0.45)', 'rgba(7,4,18,0.9)', 0, 0);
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
      onFx: (fx, fxEngine, volume) => handleMidnightFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Moons', value: `${'🌙'.repeat(sim.moons)}${'·'.repeat(Math.max(0, 3 - sim.moons))}`, tone: sim.moons === 1 ? 'bad' : 'good' },
        { label: 'Smashed', value: `${sim.gatesSmashed}`, tone: 'accent' },
        { label: 'Crests', value: `${sim.crests}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Clocktower Crests & Gates',
        statValue: `${sim.gatesSmashed} gates • ${sim.crests} crests`,
        tip:
          sim.moons <= 0
            ? 'Vault cleanly over spinning Brass Scythes and Eclipse Chasms with W/Up!'
            : sim.score >= target
              ? 'Master of Midnight! Blood-Moon Eclipse Surges shatter Belfries effortlessly at x6 chains.'
              : 'Tap Eclipse Dash right before Belfry Seals so energy regenerates cleanly.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.dashing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
