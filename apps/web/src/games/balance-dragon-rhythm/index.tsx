import { useMemo, useRef } from 'react';
import { BALANCE_DRAGON_RHYTHM, BDR_W, type BalanceDragonRhythmSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadBalanceDragonAssets, type BalanceDragonAssets } from './assets';
import { handleBalanceDragonFx } from './fx';
import { drawBalanceDragonScene } from './scene';

export default function BalanceDragonRhythmGame(props: GameEngineProps) {
  const paddleTargetRef = useRef(BDR_W / 2);

  const game = useMemo<StarClientGame<never, BalanceDragonRhythmSim, Record<string, never>, BalanceDragonAssets>>(
    () => ({
      def: BALANCE_DRAGON_RHYTHM,
      theme: {
        accent: '#34d399',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #065f46, #03140e 82%)',
        backdrop: 'linear-gradient(180deg, #065f46, #03140e)',
        tagline: 'Yin-Yang Pearl Breaker • Spirit Orbs & Harmony Wide Bar',
        badgeText: 'Jade Breaker',
      },
      howToSteps: [
        { title: 'Glide the Yin-Yang Paddle', caption: 'Track smoothly along the temple rail with pointer drag or A/D to catch Spirit Orbs!' },
        { title: 'Carve Lotus Brick Tiers', caption: 'Strike near paddle edges to launch steep rebounds clearing Gold Lotus rows cleanly.' },
        { title: 'Ignite Harmony Wide Bar', caption: 'Press Space to expand paddle span +45% whenever wide deflections drop fast!' },
      ],
      loadAssets: loadBalanceDragonAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawBalanceDragonScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(6,95,70,0.48)', 'rgba(3,20,14,0.9)', 0, 0);
        g.fillStyle = '#34d399';
        g.beginPath(); g.roundRect(w * 0.4 + Math.sin(tSec * 3) * 45, h * 0.72, 92, 16, 8); g.fill();
        g.fillStyle = '#fde047';
        g.beginPath(); g.arc(w * 0.52 + Math.cos(tSec * 4) * 40, h * 0.48, 10, 0, Math.PI * 2); g.fill();
      },
      pointerDown: (_sim, p) => {
        const x = Math.max(84, Math.min(BDR_W - 84, Math.round(p.x)));
        paddleTargetRef.current = x;
        return [0, x, 0];
      },
      pointerMove: (_sim, p) => {
        const x = Math.max(84, Math.min(BDR_W - 84, Math.round(p.x)));
        paddleTargetRef.current = x;
        return [0, x, 0];
      },
      keyDown: (_sim, key) => (key === ' ' || key === 'Shift' ? [1, Math.round(paddleTargetRef.current), 0] : null),
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        if (dir !== 0) {
          paddleTargetRef.current = Math.max(84, Math.min(BDR_W - 84, Math.round(paddleTargetRef.current + dir * 24)));
          return [0, paddleTargetRef.current, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleBalanceDragonFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Orbs', value: `${'🟢'.repeat(sim.orbs)}${'·'.repeat(Math.max(0, 3 - sim.orbs))}`, tone: sim.orbs === 1 ? 'bad' : 'good' },
        { label: 'Wave', value: `${sim.wave}`, tone: 'accent' },
        { label: 'Lotus', value: `${sim.crushed}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Temple Porcelain Cleared',
        statValue: `${sim.crushed} tiles • Wave ${sim.wave}`,
        tip:
          sim.orbs <= 0
            ? 'Activate Space Harmony Wide Bar right as sharp-angled orbs drop toward side corners!'
            : sim.score >= target
              ? 'Grand Zen Dragon! Banking Spirit Orbs behind upper rows clears waves at x6.'
              : 'Open side alleys first so Spirit Orbs bounce uninterrupted along upper Gold Lotus rows.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.wave * 0.1, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
