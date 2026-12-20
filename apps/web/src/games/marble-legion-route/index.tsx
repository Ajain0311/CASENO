import { useMemo, useRef } from 'react';
import { MARBLE_LEGION_ROUTE, type MarbleLegionRouteSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadMarbleAssets, type Marble3DAssets } from './assets';
import { handleMarbleFx } from './fx';
import { drawMarbleOverlay, initMarble3D, updateMarble3D, type Marble3DSceneState } from './scene';

export default function MarbleLegionRouteGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const ramRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, MarbleLegionRouteSim, Marble3DSceneState, Marble3DAssets>>(
    () => ({
      def: MARBLE_LEGION_ROUTE,
      theme: {
        accent: '#facc15',
        accentSecondary: '#cbd5e1',
        bgGradient: 'radial-gradient(circle at 50% 30%, #312e81, #0f172a 82%)',
        backdrop: 'linear-gradient(180deg, #312e81, #0f172a)',
        tagline: '3D Aqueduct Chariot • Testudo Iron Ram & Eagles',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer the Roman Chariot', caption: 'Drag or press A/D along the grand Marble Aqueduct to claim Golden Eagles.' },
        { title: 'Deploy Testudo Iron Ram', caption: 'Hold Space/Shift (or touch hold) to shatter Timber Barricades for massive combo surges!' },
        { title: 'Vault Fire Pots & Trenches', caption: 'Tap W/Up or VAULT cleanly over low glowing Fire Pots and Ballista Trenches.' },
      ],
      loadAssets: loadMarbleAssets,
      init3d: initMarble3D,
      update3d: updateMarble3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawMarbleOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(49,46,129,0.45)', 'rgba(15,23,42,0.9)', 0, 0);
        drawCutoutSprite(g, assets.heroImg, w * 0.45 + Math.sin(tSec * 3.5) * 44, h * 0.56, 108, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.74, h * 0.36, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200); lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        ramRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        return null;
      },
      pointerUp: () => { if (ramRef.current) { ramRef.current = false; return [3]; } return null; },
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
      onFx: (fx, fxEngine, volume) => handleMarbleFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Shields', value: `${'🛡'.repeat(sim.shields)}${'·'.repeat(Math.max(0, 3 - sim.shields))}`, tone: sim.shields === 1 ? 'bad' : 'good' },
        { label: 'Crushed', value: `${sim.smashed}`, tone: 'accent' },
        { label: 'Eagles', value: `${sim.eagles}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Aqueduct Obstacles Cleared',
        statValue: `${sim.smashed} barricades • ${sim.eagles} eagles`,
        tip:
          sim.shields <= 0
            ? 'Vault over glowing Fire Pots and Ballista Trenches cleanly with W/Up!'
            : sim.score >= target
              ? 'Grand Centurion! Triumph Aegis plus chained Barricade smashes rule the aqueduct.'
              : 'Release Testudo Ram after clearing barricades to recharge fast for heavy waves.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.ramming ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
