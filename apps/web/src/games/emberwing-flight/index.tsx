import { useMemo, useRef } from 'react';
import { EMBERWING_FLIGHT, type EmberwingFlightSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadWingAssets, type Wing3DAssets } from './assets';
import { handleWingFx } from './fx';
import { drawWingOverlay, initWing3D, updateWing3D, type Wing3DState } from './scene';

export default function EmberwingFlightGame(props: GameEngineProps) {
  const aimXRef = useRef(0.5);
  const aimYRef = useRef(0.45);
  const lastLogRef = useRef({ x: 100, y: 90 });

  const game = useMemo<Star3DGame<never, EmberwingFlightSim, Wing3DState, Wing3DAssets>>(
    () => ({
      def: EMBERWING_FLIGHT,
      theme: {
        accent: '#f97316',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #431407, #0a0403 82%)',
        backdrop: 'linear-gradient(180deg, #431407, #0a0403)',
        tagline: '3D Molten Canyon Dogfight & Ring Flight',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Free 3D Bank & Dive', caption: 'Steer freely in 3D space! Swoop low over lava for Turbo Airspeed bursts.' },
        { title: 'Fire Solar Missiles', caption: 'Click or press F to blow glowing Obsidian Turrets off canyon arches!' },
        { title: 'Barrel Roll & Rings', caption: 'Press Space/Shift to Barrel-Roll smash hazards and fly cleanly through Sky Rings.' },
      ],
      loadAssets: loadWingAssets,
      init3d: initWing3D,
      update3d: updateWing3D,
      drawOverlay: drawWingOverlay,
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(124,45,18,0.4)', 'rgba(20,6,3,0.9)', 0, 0);
        g.strokeStyle = '#fde047';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(w * 0.65, h * 0.45, 22, 0, Math.PI * 2);
        g.stroke();
        const bx = w * 0.35 + (step === 0 ? Math.sin(tSec * 3) * 28 : 0);
        const by = h * 0.5 + Math.cos(tSec * 4) * 16;
        g.fillStyle = '#fb923c';
        g.beginPath();
        g.moveTo(bx + 18, by);
        g.lineTo(bx - 16, by - 14);
        g.lineTo(bx - 10, by);
        g.lineTo(bx - 16, by + 14);
        g.closePath();
        g.fill();
      },
      pointerDown: (_sim, nx, ny) => {
        if (nx > 0.75 && ny > 0.75) return [1];
        if (nx > 0.52 && nx <= 0.75 && ny > 0.75) return [2];
        aimXRef.current = nx;
        aimYRef.current = ny;
        const qx = Math.round(nx * 200);
        const qy = Math.round(ny * 200);
        lastLogRef.current = { x: qx, y: qy };
        return [[0, qx, qy], [1]];
      },
      pointerMove: (_sim, nx, ny) => {
        aimXRef.current = nx;
        aimYRef.current = ny;
        const qx = Math.round(nx * 200);
        const qy = Math.round(ny * 200);
        if (Math.hypot(qx - lastLogRef.current.x, qy - lastLogRef.current.y) >= 6) {
          lastLogRef.current = { x: qx, y: qy };
          return [0, qx, qy];
        }
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [2];
        if (key === 'f' || key === 'F' || key === 'Enter') return [1];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let dx = 0;
        let dy = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dx -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dx += 1;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) dy -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) dy += 1;
        if (dx !== 0 || dy !== 0) {
          aimXRef.current = Math.max(0, Math.min(1, aimXRef.current + dx * 0.04));
          aimYRef.current = Math.max(0, Math.min(1, aimYRef.current + dy * 0.04));
          const qx = Math.round(aimXRef.current * 200);
          const qy = Math.round(aimYRef.current * 200);
          if (Math.hypot(qx - lastLogRef.current.x, qy - lastLogRef.current.y) >= 4) {
            lastLogRef.current = { x: qx, y: qy };
            return [0, qx, qy];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleWingFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight);
      },
      hud: (sim) => [
        { label: 'Armor', value: `${'◆'.repeat(sim.armor)}${'◇'.repeat(Math.max(0, 3 - sim.armor))}`, tone: sim.armor === 1 ? 'bad' : 'good' },
        { label: 'Rings', value: `${sim.ringsCleared}`, tone: 'accent' },
        { label: 'Kills', value: `${sim.turretsDestroyed}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Turrets Blasted',
        statValue: `${sim.turretsDestroyed}`,
        tip:
          sim.armor <= 0
            ? 'Barrel Roll grants instant invulnerability—spin right through turrets!'
            : sim.score >= target
              ? 'Supersonic flight! Diving near the lava boosts speed and ring rewards.'
              : 'Blast turrets ahead of your path with missiles and fly through every ring.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.airspeed / 80, intensity: sim.birdY < 3.6 ? 0.9 : 0.55 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
