import { useMemo, useRef } from 'react';
import { CCC_W, CRYSTAL_CHAIN_CRUSHER, type CrystalChainCrusherSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCrystalCrusherAssets, type CrystalCrusherAssets } from './assets';
import { handleCrystalCrusherFx } from './fx';
import { drawCrystalCrusherScene } from './scene';

export default function CrystalChainCrusherGame(props: GameEngineProps) {
  const paddleTargetRef = useRef(CCC_W / 2);

  const game = useMemo<StarClientGame<never, CrystalChainCrusherSim, Record<string, never>, CrystalCrusherAssets>>(
    () => ({
      def: CRYSTAL_CHAIN_CRUSHER,
      theme: {
        accent: '#22d3ee',
        accentSecondary: '#f472b6',
        bgGradient: 'radial-gradient(circle at 50% 30%, #0e7490, #050914 82%)',
        backdrop: 'linear-gradient(180deg, #0e7490, #050914)',
        tagline: 'Neon Prism Breaker • Kinetic Paddle & Magnetic Overcharge',
        badgeText: 'Prism Breaker',
      },
      howToSteps: [
        { title: 'Steer the Neon Energy Paddle', caption: 'Track smoothly across the bottom rail using pointer drag or A/D to catch the Prism Orb!' },
        { title: 'Angle Sharp Prism Deflections', caption: 'Strike near the paddle edges to launch high-angle shots clearing upper Crystal rows cleanly.' },
        { title: 'Trigger Wide Magnetic Overcharge', caption: 'Press Space to expand your paddle width +50% whenever fast orbs drop wide!' },
      ],
      loadAssets: loadCrystalCrusherAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawCrystalCrusherScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(14,116,144,0.48)', 'rgba(5,9,20,0.9)', 0, 0);
        g.fillStyle = '#22d3ee';
        g.beginPath(); g.roundRect(w * 0.4 + Math.sin(tSec * 3) * 45, h * 0.72, 92, 16, 8); g.fill();
        g.fillStyle = '#fde047';
        g.beginPath(); g.arc(w * 0.52 + Math.cos(tSec * 4) * 40, h * 0.48, 10, 0, Math.PI * 2); g.fill();
      },
      pointerDown: (_sim, p) => {
        const x = Math.max(84, Math.min(CCC_W - 84, Math.round(p.x)));
        paddleTargetRef.current = x;
        return [0, x, 0];
      },
      pointerMove: (_sim, p) => {
        const x = Math.max(84, Math.min(CCC_W - 84, Math.round(p.x)));
        paddleTargetRef.current = x;
        return [0, x, 0];
      },
      keyDown: (_sim, key) => (key === ' ' || key === 'Shift' ? [1, Math.round(paddleTargetRef.current), 0] : null),
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        if (dir !== 0) {
          paddleTargetRef.current = Math.max(84, Math.min(CCC_W - 84, Math.round(paddleTargetRef.current + dir * 24)));
          return [0, paddleTargetRef.current, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleCrystalCrusherFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Cores', value: `${'💠'.repeat(sim.cores)}${'·'.repeat(Math.max(0, 3 - sim.cores))}`, tone: sim.cores === 1 ? 'bad' : 'good' },
        { label: 'Wave', value: `${sim.wave}`, tone: 'accent' },
        { label: 'Crushed', value: `${sim.crushed}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Neon Prisms Shattered',
        statValue: `${sim.crushed} blocks • Wave ${sim.wave}`,
        tip:
          sim.cores <= 0
            ? 'Hit Space right as angled fast Orbs descend near corners for Wide Magnetic catches!'
            : sim.score >= target
              ? 'Master Prism Breaker! Bank shots behind top crystal rows keep effortless x6 chains rolling.'
              : 'Aim sharp angles up side alleys to bounce the orb repeatedly above brick rows.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.wave * 0.1, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
