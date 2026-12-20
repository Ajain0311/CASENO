import { useMemo, useRef } from 'react';
import { CELESTIAL_QILIN_DASH, type CelestialQilinDashSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadQilinAssets, type Qilin3DAssets } from './assets';
import { handleQilinFx } from './fx';
import { drawQilinOverlay, initQilin3D, updateQilin3D, type Qilin3DState } from './scene';

export default function CelestialQilinDashGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, CelestialQilinDashSim, Qilin3DState, Qilin3DAssets>>(
    () => ({
      def: CELESTIAL_QILIN_DASH,
      theme: {
        accent: '#a855f7',
        accentSecondary: '#5eead4',
        bgGradient: 'radial-gradient(circle at 50% 30%, #2e1065, #070514 82%)',
        backdrop: 'linear-gradient(180deg, #2e1065, #070514)',
        tagline: '3D Sky-Bridge & Jade Rail Grinding',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer Marble Bridge', caption: 'Move pointer / drag or press A/D to weave cleanly across the floating sky causeway.' },
        { title: 'Grind Jade Rails', caption: 'Jump onto raised cyan Jade Rails to ride smoothly across shattered sky chasms!' },
        { title: 'Double-Jump & Dash', caption: 'Tap W/Up twice to Double-Jump storm pylons; press Space/Shift for Cloud Dash!' },
      ],
      loadAssets: loadQilinAssets,
      init3d: initQilin3D,
      update3d: updateQilin3D,
      drawOverlay: drawQilinOverlay,
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(46,16,101,0.45)', 'rgba(10,8,28,0.9)', 0, 0);
        g.fillStyle = step === 1 ? '#14b8a6' : '#e2e8f0';
        g.fillRect(0, h * 0.72, w, 12);
        const qx = w * 0.5 + (step === 0 ? Math.sin(tSec * 4) * 52 : 0);
        const qy = step === 2 ? h * 0.45 - Math.abs(Math.sin(tSec * 5)) * 28 : h * 0.56;
        g.fillStyle = '#f8fafc';
        g.beginPath();
        g.roundRect(qx - 16, qy - 10, 32, 20, 6);
        g.fill();
        g.fillStyle = '#fbbf24';
        g.fillRect(qx - 4, qy - 20, 8, 12);
      },
      pointerDown: (_sim, nx, ny) => {
        if (nx > 0.74 && ny > 0.74) return [1];
        if (nx < 0.26 && ny > 0.74) return [2];
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        lastLoggedRef.current = qx;
        return [0, qx, 0];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 4) {
          lastLoggedRef.current = qx;
          return [0, qx, 0];
        }
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [1];
        if (key === ' ' || key === 'Shift') return [2];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        if (dir !== 0) {
          steerXRef.current = Math.max(0, Math.min(1, steerXRef.current + dir * 0.045));
          const qx = Math.round(steerXRef.current * 200);
          if (Math.abs(qx - lastLoggedRef.current) >= 3) {
            lastLoggedRef.current = qx;
            return [0, qx, 0];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleQilinFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight);
      },
      hud: (sim) => [
        { label: 'Seals', value: `${'◆'.repeat(sim.seals)}${'◇'.repeat(Math.max(0, 3 - sim.seals))}`, tone: sim.seals === 1 ? 'bad' : 'good' },
        { label: 'Bells', value: `${sim.bellsRung}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Bronze Bells Rung',
        statValue: `${sim.bellsRung}`,
        tip:
          sim.seals <= 0
            ? 'Jump onto the glowing Jade Rails across chasms instead of leaping blindly!'
            : sim.score >= target
              ? 'Divine sky sprint! Grinding rails accelerates your multiplier safely.'
              : 'Ring consecutive bells and double-jump over storm pylons to hold your streak.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 90, intensity: sim.grindingRail ? 0.88 : 0.45 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
