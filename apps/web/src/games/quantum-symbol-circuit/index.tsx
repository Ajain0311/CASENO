import { useMemo, useRef } from 'react';
import { QUANTUM_SYMBOL_CIRCUIT, type QuantumSymbolCircuitSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadQuantumAssets, type Quantum3DAssets } from './assets';
import { handleQuantumFx } from './fx';
import { drawQuantumOverlay, initQuantum3D, updateQuantum3D, type Quantum3DSceneState } from './scene';

export default function QuantumSymbolCircuitGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const dashRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, QuantumSymbolCircuitSim, Quantum3DSceneState, Quantum3DAssets>>(
    () => ({
      def: QUANTUM_SYMBOL_CIRCUIT,
      theme: {
        accent: '#22d3ee',
        accentSecondary: '#f472b6',
        bgGradient: 'radial-gradient(circle at 50% 30%, #0e7490, #040914 82%)',
        backdrop: 'linear-gradient(180deg, #0e7490, #040914)',
        tagline: '3D Cybernetic Data Bus • Hyper Boost & Firewalls',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Carve the Fiber Bus', caption: 'Steer smoothly with pointer drag or A/D sweeping glowing Quantum Nodes.' },
        { title: 'Ignite Hyper Boost', caption: 'Hold Space / Shift (or touch hold) to breach crimson Firewall Barriers for x6 chains!' },
        { title: 'Overclock Over Arc Traps', caption: 'Tap W / Up or LEAP cleanly over high-voltage Arc Conduits and Glitch Trenches.' },
      ],
      loadAssets: loadQuantumAssets,
      init3d: initQuantum3D,
      update3d: updateQuantum3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawQuantumOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(14,116,144,0.45)', 'rgba(4,9,20,0.9)', 0, 0);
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
      onFx: (fx, fxEngine, volume) => handleQuantumFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Shields', value: `${'⚡'.repeat(sim.shields)}${'·'.repeat(Math.max(0, 3 - sim.shields))}`, tone: sim.shields === 1 ? 'bad' : 'good' },
        { label: 'Breached', value: `${sim.firewallsBroken}`, tone: 'accent' },
        { label: 'Nodes', value: `${sim.nodes}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Circuit Nodes & Firewalls',
        statValue: `${sim.firewallsBroken} breached • ${sim.nodes} nodes`,
        tip:
          sim.shields <= 0
            ? 'Jump cleanly over crimson Arc Conduits and amber Glitch Traps with W/Up!'
            : sim.score >= target
              ? 'Quantum Architect! Hyper Clock Singularity Cores lock sustained x6 chains.'
              : 'Pulse Hyper Boost right into Firewalls rather than holding boost through empty stretches.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.dashing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
