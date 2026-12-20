import { useMemo, useRef } from 'react';
import { SUNNY_DUCK_POND, SUNNY_W, type SunnyDuckPondSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSunnyAssets, type SunnyAssets } from './assets';
import { handleSunnyFx } from './fx';
import { drawSunnyScene } from './scene';

export default function SunnyDuckPondGame(props: GameEngineProps) {
  const aimDegRef = useRef(90);
  const lastLogRef = useRef(90);

  const game = useMemo<StarClientGame<never, SunnyDuckPondSim, Record<string, never>, SunnyAssets>>(
    () => ({
      def: SUNNY_DUCK_POND,
      theme: {
        accent: '#fbbf24',
        accentSecondary: '#4ade80',
        bgGradient: 'radial-gradient(circle at 50% 30%, #78350f, #080e18 82%)',
        backdrop: 'linear-gradient(180deg, #78350f, #080e18)',
        tagline: 'Lotus Ricochet Water-Cannon • Gold Koi & Frogs',
        badgeText: 'Ricochet Aim',
      },
      howToSteps: [
        { title: 'Aim the Pier Cannon', caption: 'Move pointer across the sunlit pond (or A/D) to bend your Golden Float ricochet sightline!' },
        { title: 'Bank Off Lotus Bumpers', caption: 'Click or press Space to launch Floats off green Lotus Pads—every bounce multiplies target points!' },
        { title: 'Avoid Grumpy Bullfrogs', caption: 'Never ricochet into patrolling red Bullfrogs—3 chomps end the tournament cleanly!' },
      ],
      loadAssets: loadSunnyAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawSunnyScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(120,53,15,0.42)', 'rgba(8,14,24,0.88)', 0, 0);
        g.strokeStyle = '#fde047'; g.setLineDash([5, 5]); g.lineWidth = 2;
        g.beginPath(); g.moveTo(w * 0.5, 24); g.lineTo(w * 0.5 + Math.sin(tSec * 2) * 55, h * 0.58); g.stroke(); g.setLineDash([]);
        drawCutoutSprite(g, assets.hero, w * 0.34, h * 0.62, 46, 46);
        drawCutoutSprite(g, assets.prop, w * 0.66, h * 0.62, 46, 46);
      },
      pointerDown: (_sim, p) => {
        const deg = Math.max(15, Math.min(165, Math.round((Math.atan2(Math.max(15, p.y - 74), p.x - SUNNY_W / 2) * 180) / Math.PI)));
        aimDegRef.current = deg;
        lastLogRef.current = deg;
        return [1, deg, 0];
      },
      pointerMove: (_sim, p) => {
        const deg = Math.max(15, Math.min(165, Math.round((Math.atan2(Math.max(15, p.y - 74), p.x - SUNNY_W / 2) * 180) / Math.PI)));
        aimDegRef.current = deg;
        if (Math.abs(deg - lastLogRef.current) >= 4) {
          lastLogRef.current = deg;
          return [0, deg, 0];
        }
        return null;
      },
      keyDown: (_sim, key) => (key === ' ' || key === 'Enter' ? [1, aimDegRef.current, 0] : null),
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir += 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir -= 1;
        if (dir !== 0) {
          aimDegRef.current = Math.max(15, Math.min(165, aimDegRef.current + dir * 3));
          if (Math.abs(aimDegRef.current - lastLogRef.current) >= 4) {
            lastLogRef.current = aimDegRef.current;
            return [0, aimDegRef.current, 0];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleSunnyFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Strikes', value: `${'🐸'.repeat(sim.strikes)}${'·'.repeat(Math.max(0, 3 - sim.strikes))}`, tone: sim.strikes >= 2 ? 'bad' : 'good' },
        { label: 'Cleared', value: `${sim.ducksPopped}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Pond Targets Cleared',
        statValue: `${sim.ducksPopped} buoys`,
        tip:
          sim.strikes >= 3
            ? 'Time shots across the pond edges when red Bullfrogs swim to the opposite side!'
            : sim.score >= target
              ? 'Master Pond Ricochet! Bouncing off Lotus Bumpers first doubles target points.'
              : 'Bank off green Lotus Bumpers right into Gold Koi buoys for huge bounce combos.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.ducksPopped * 0.02, intensity: sim.floats.length > 0 ? 0.72 : 0.44 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
