import { useMemo, useRef } from 'react';
import { RETRO_TRIPLE_ALIGN, RTA_W, type RetroTripleAlignSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadRetroAlignAssets, type RetroAlignAssets } from './assets';
import { handleRetroAlignFx } from './fx';
import { drawRetroAlignScene } from './scene';

export default function RetroTripleAlignGame(props: GameEngineProps) {
  const paddleTargetRef = useRef(RTA_W / 2);

  const game = useMemo<StarClientGame<never, RetroTripleAlignSim, Record<string, never>, RetroAlignAssets>>(
    () => ({
      def: RETRO_TRIPLE_ALIGN,
      theme: {
        accent: '#ec4899',
        accentSecondary: '#22d3ee',
        bgGradient: 'radial-gradient(circle at 50% 30%, #701a75, #090314 82%)',
        backdrop: 'linear-gradient(180deg, #701a75, #090314)',
        tagline: 'Synthwave CRT Breaker • 7-Bit Laser Orbs & Overdrive Bar',
        badgeText: 'Neon Breaker',
      },
      howToSteps: [
        { title: 'Steer the Synth Paddle', caption: 'Glide smoothly along the bottom CRT rail using pointer drag or A/D to catch the Laser Orb!' },
        { title: 'Bank Behind Upper Rows', caption: 'Clip paddle edges to fire steep diagonal shots shattering Armored Gold 7-Bit bricks.' },
        { title: 'Trigger Overdrive Wide Bar', caption: 'Press Space to expand paddle width +45% whenever rapid orbs drop near edges!' },
      ],
      loadAssets: loadRetroAlignAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawRetroAlignScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(112,26,117,0.48)', 'rgba(9,3,20,0.9)', 0, 0);
        g.fillStyle = '#ec4899';
        g.beginPath(); g.roundRect(w * 0.4 + Math.sin(tSec * 3) * 45, h * 0.72, 92, 16, 8); g.fill();
        g.fillStyle = '#fde047';
        g.beginPath(); g.arc(w * 0.52 + Math.cos(tSec * 4) * 40, h * 0.48, 10, 0, Math.PI * 2); g.fill();
      },
      pointerDown: (_sim, p) => {
        const x = Math.max(84, Math.min(RTA_W - 84, Math.round(p.x)));
        paddleTargetRef.current = x;
        return [0, x, 0];
      },
      pointerMove: (_sim, p) => {
        const x = Math.max(84, Math.min(RTA_W - 84, Math.round(p.x)));
        paddleTargetRef.current = x;
        return [0, x, 0];
      },
      keyDown: (_sim, key) => (key === ' ' || key === 'Shift' ? [1, Math.round(paddleTargetRef.current), 0] : null),
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        if (dir !== 0) {
          paddleTargetRef.current = Math.max(84, Math.min(RTA_W - 84, Math.round(paddleTargetRef.current + dir * 24)));
          return [0, paddleTargetRef.current, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleRetroAlignFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Orbs', value: `${'🟣'.repeat(sim.orbs)}${'·'.repeat(Math.max(0, 3 - sim.orbs))}`, tone: sim.orbs === 1 ? 'bad' : 'good' },
        { label: 'Wave', value: `${sim.wave}`, tone: 'accent' },
        { label: 'Broken', value: `${sim.crushed}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'CRT Bricks Shattered',
        statValue: `${sim.crushed} blocks • Wave ${sim.wave}`,
        tip:
          sim.orbs <= 0
            ? 'Hit Space right as wide edge rebounds drop to trigger your +45% Overdrive Bar!'
            : sim.score >= target
              ? 'Synthwave Champion! Trapping orbs above the upper tier builds seamless x6 clears.'
              : 'Carve out side lanes first so Laser Orbs ricochet cleanly across the ceiling.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.wave * 0.1, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
