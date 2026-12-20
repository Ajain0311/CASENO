import { useMemo } from 'react';
import { VELOCITY_BREAKPOINT, type VelocityBreakpointSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadVelocityAssets, type VelocityAssets } from './assets';
import { handleVelocityFx } from './fx';
import { drawVelocityScene } from './scene';

export default function VelocityBreakpointGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, VelocityBreakpointSim, Record<string, never>, VelocityAssets>>(
    () => ({
      def: VELOCITY_BREAKPOINT,
      theme: {
        accent: '#818cf8',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e1b4b, #060714 82%)',
        backdrop: 'linear-gradient(180deg, #1e1b4b, #060714)',
        tagline: 'Dual-Rail Plasma Orbit Slingshot • 8x Thermal Stages',
        badgeText: 'Orbital Timing',
      },
      howToSteps: [
        { title: 'Toggle Orbital Rails', caption: 'Hold Click or Space to climb onto the Outer Ring; release to drop cleanly back to Inner Ring!' },
        { title: 'Thread Neon Velocity Gates', caption: 'Pass straight through glowing Blue/Gold Gates to crank Thermal Stage from 1x up to 8x!' },
        { title: 'Shatter Red Asteroids', caption: 'Press W / Enter / E when asteroids align ahead to blast them with a Plasma Vent wave.' },
      ],
      loadAssets: loadVelocityAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawVelocityScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(30,27,75,0.52)', 'rgba(6,7,20,0.9)', 0, 0);
        g.strokeStyle = '#818cf8'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(w * 0.5, h * 0.54, step === 0 ? 64 : 42, 0, Math.PI * 2); g.stroke();
        drawCutoutSprite(g, assets.prop, w * 0.5, h * 0.54, 46, 46, tSec);
        const r = step === 0 ? 64 : 42;
        drawCutoutSprite(g, assets.hero, w * 0.5 + Math.cos(tSec * 3) * r, h * 0.54 + Math.sin(tSec * 3) * r, 34, 34, tSec * 3 + Math.PI);
      },
      pointerDown: (_sim, p) => (p.x > 740 && p.y > 410 ? [2, 0, 0] : [0, 0, 0]),
      pointerUp: () => [1, 0, 0],
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [0, 0, 0];
        if (key === 'w' || key === 'W' || key === 'Enter' || key === 'e' || key === 'E') return [2, 0, 0];
        return null;
      },
      keyUp: (_sim, key) => (key === ' ' || key === 'Shift' ? [1, 0, 0] : null),
      onFx: (fx, fxEngine, volume) => handleVelocityFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Shields', value: `${'🛡'.repeat(sim.shields)}${'×'.repeat(Math.max(0, 3 - sim.shields))}`, tone: sim.shields === 1 ? 'bad' : 'good' },
        { label: 'Stage', value: `${sim.stage}x`, tone: 'accent' },
        { label: 'Gates', value: `${sim.gatesCleared}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.stage, maxCombo: 8, bestCombo: sim.bestStage }),
      insightOf: (sim, target) => ({
        statLabel: 'Neon Gates Threaded',
        statValue: `${sim.gatesCleared} gates • Peak ${sim.bestStage}x`,
        tip:
          sim.shields <= 0
            ? 'Switch rails cleanly or fire Plasma Vent (W/E/Enter) right before colliding with red Asteroids!'
            : sim.score >= target
              ? 'Supersonic 8x Plasma Orbit! Green Coolant Orbs repair your Core Shield.'
              : 'Keep shifting cleanly between Inner & Outer rings to catch every Neon Gate.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.stage * 0.08, intensity: sim.thrusting ? 0.85 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
