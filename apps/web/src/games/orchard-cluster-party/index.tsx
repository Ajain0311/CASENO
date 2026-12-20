import { useMemo, useRef } from 'react';
import { ORCHARD_CLUSTER_PARTY, ORCHARD_H, ORCHARD_W, type OrchardClusterPartySim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadOrchardAssets, type OrchardAssets } from './assets';
import { handleOrchardFx } from './fx';
import { drawOrchardScene } from './scene';

export default function OrchardClusterPartyGame(props: GameEngineProps) {
  const aimRef = useRef({ x: ORCHARD_W / 2, y: 260 });

  const game = useMemo<StarClientGame<never, OrchardClusterPartySim, Record<string, never>, OrchardAssets>>(
    () => ({
      def: ORCHARD_CLUSTER_PARTY,
      theme: {
        accent: '#f472b6',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #9d174d, #190512 82%)',
        backdrop: 'linear-gradient(180deg, #9d174d, #190512)',
        tagline: 'Ricochet Fruit Peg Pinball • Bank-Shot Combos & Waves',
        badgeText: 'Peg Pinball',
      },
      howToSteps: [
        { title: 'Aim from the Top Basket', caption: 'Move pointer across the Orchard Pegs (or press A/D) to sweep the dotted trajectory line.' },
        { title: 'Ricochet Multiple Pegs', caption: 'Click or press Space to fire a bouncy Fruit Orb chaining multiple Gold & Berry Pegs per shot!' },
        { title: 'Clear Waves for Extra Shots', caption: 'Clear all pegs in a wave to score +650 Fiesta Bonus and +4 Shots!' },
      ],
      loadAssets: loadOrchardAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) =>
        drawOrchardScene(g, sim, aimRef.current.x, aimRef.current.y, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(157,23,77,0.48)', 'rgba(25,5,18,0.9)', 0, 0);
        g.strokeStyle = '#facc15'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(w * 0.5, h * 0.2); g.lineTo(w * (0.5 + Math.sin(tSec * 2) * 0.25), h * 0.72); g.stroke();
      },
      pointerDown: (_sim, p) => {
        const x = Math.max(0, Math.min(ORCHARD_W, Math.round(p.x)));
        const y = Math.max(0, Math.min(ORCHARD_H, Math.round(p.y)));
        aimRef.current = { x, y };
        return [1, x, y];
      },
      pointerMove: (_sim, p) => {
        aimRef.current = {
          x: Math.max(0, Math.min(ORCHARD_W, Math.round(p.x))),
          y: Math.max(0, Math.min(ORCHARD_H, Math.round(p.y))),
        };
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Enter') return [1, aimRef.current.x, aimRef.current.y];
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleOrchardFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Shots', value: `${sim.shotsLeft}`, tone: sim.shotsLeft <= 3 ? 'bad' : 'good' },
        { label: 'Wave', value: `${sim.wave}`, tone: 'accent' },
        { label: 'Pegs', value: `${sim.pegsCleared}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Fruit Pegs Popped',
        statValue: `${sim.pegsCleared} pegs • Wave ${sim.wave}`,
        tip:
          sim.shotsLeft <= 0
            ? 'Bank Fruit Orbs onto high Gold Melon Pegs so gravity carries ricochets through dense lower clusters!'
            : sim.score >= target
              ? 'Master Orchard Champion! Multi-bounce Gold shots build effortless x6 multipliers.'
              : 'Aim just beside top pegs to glance sideways across horizontal clusters.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.wave * 0.1, intensity: sim.ballActive ? 0.85 : 0.4 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
