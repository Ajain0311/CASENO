import { useMemo, useRef } from 'react';
import {
  WINTER_SURPRISE_SEARCH,
  WINTER_W,
  type WinterSurpriseSearchSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadWinterAssets, type WinterAssets } from './assets';
import { handleWinterFx } from './fx';
import { drawWinterScene } from './scene';

export default function WinterSurpriseSearchGame(props: GameEngineProps) {
  const cranePosRef = useRef(WINTER_W / 2);
  const lastLogRef = useRef(WINTER_W / 2);

  const game = useMemo<StarClientGame<never, WinterSurpriseSearchSim, Record<string, never>, WinterAssets>>(
    () => ({
      def: WINTER_SURPRISE_SEARCH,
      theme: {
        accent: '#60a5fa',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e3a8a, #060b19 82%)',
        backdrop: 'linear-gradient(180deg, #1e3a8a, #060b19)',
        tagline: 'Magnetic Workshop Claw • Conveyors & Snow-Bomb Defusal',
        badgeText: 'Crane Physics',
      },
      howToSteps: [
        { title: 'Glide the Gantry Crane', caption: 'Move mouse or A/D to slide the overhead Magnetic Trolley across all 3 conveyor belts.' },
        { title: 'Snag Holiday Toys', caption: 'Click or press Space to drop the crane claw onto Toys & Gold Chests for combo chains!' },
        { title: 'Defuse Ticking Snow-Bombs', caption: 'Intercept red Snow-Bombs before they reach the belt edge—3 explosions end the shift!' },
      ],
      loadAssets: loadWinterAssets,
      draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) => {
        drawWinterScene(g, sim, nowMs, reducedMotion, low, assets);
      },
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(30,58,138,0.45)', 'rgba(6,11,25,0.9)', 0, 0);
        const cx = w * 0.5 + (step === 0 ? Math.sin(tSec * 3) * 44 : 0);
        const cy = step === 1 ? h * 0.35 + Math.abs(Math.sin(tSec * 3)) * 55 : h * 0.35;
        g.strokeStyle = '#93c5fd';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cx, 20);
        g.lineTo(cx, cy);
        g.stroke();
        drawCutoutSprite(g, assets.prop, cx, h * 0.72, 42, 42);
      },
      pointerDown: (_sim, p) => {
        const px = Math.max(70, Math.min(WINTER_W - 70, Math.round(p.x)));
        cranePosRef.current = px;
        lastLogRef.current = px;
        return [1, px, 0];
      },
      pointerMove: (_sim, p) => {
        const px = Math.max(70, Math.min(WINTER_W - 70, Math.round(p.x)));
        cranePosRef.current = px;
        if (Math.abs(px - lastLogRef.current) >= 16) {
          lastLogRef.current = px;
          return [0, px, 0];
        }
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'ArrowDown' || key === 's' || key === 'S') {
          return [1, cranePosRef.current, 0];
        }
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        if (dir !== 0) {
          cranePosRef.current = Math.max(70, Math.min(WINTER_W - 70, Math.round(cranePosRef.current + dir * 24)));
          if (Math.abs(cranePosRef.current - lastLogRef.current) >= 16) {
            lastLogRef.current = cranePosRef.current;
            return [0, cranePosRef.current, 0];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleWinterFx(fx, fxEngine, volume);
      },
      hud: (sim) => [
        { label: 'Safety', value: `${'🛡'.repeat(sim.strikes)}${'×'.repeat(Math.max(0, 3 - sim.strikes))}`, tone: sim.strikes === 1 ? 'bad' : 'good' },
        { label: 'Gifts', value: `${sim.grabbedCount}`, tone: 'accent' },
        { label: 'Defused', value: `${sim.bombsCleared}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Gifts & Bombs Secured',
        statValue: `${sim.grabbedCount} gifts • ${sim.bombsCleared} bombs`,
        tip:
          sim.strikes <= 0
            ? 'Prioritize snagging flashing red Snow-Bombs with the claw before they reach belt ends!'
            : sim.score >= target
              ? 'Master Workshop Foreman! Bomb defusals and Gold chests stack huge streaks.'
              : 'Lead moving belt items slightly ahead of the drop column so the claw meets them mid-belt.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + (sim.grabbedCount + sim.bombsCleared) * 0.02, intensity: sim.clawState !== 'idle' ? 0.78 : 0.44 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
