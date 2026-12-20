import { useMemo, useRef } from 'react';
import { CAVERN_GOLD_RUSH, CAVERN_H, CAVERN_W, type CavernGoldRushSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCavernAssets, type CavernAssets } from './assets';
import { handleCavernFx } from './fx';
import { drawCavernScene } from './scene';

export default function CavernGoldRushGame(props: GameEngineProps) {
  const aimRef = useRef({ x: CAVERN_W * 0.5, y: 150 });
  const lastDirRef = useRef(100);

  const game = useMemo<StarClientGame<never, CavernGoldRushSim, Record<string, never>, CavernAssets>>(
    () => ({
      def: CAVERN_GOLD_RUSH,
      theme: {
        accent: '#fbbf24',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #713f12, #120a02 82%)',
        backdrop: 'linear-gradient(180deg, #713f12, #120a02)',
        tagline: 'Sonic Pickaxe Ore Cart • Gold Veins & Seismic Drill',
        badgeText: 'Mine Cart',
      },
      howToSteps: [
        { title: 'Roll Across Cavern Rails', caption: 'Steer your Ore Cart smoothly with A/D (or drag) dodging crashing Cave Boulders!' },
        { title: 'Throw Sonic Pickaxes', caption: 'Click gleaming Gold & Sapphire Ore Seams (or aim + fire) to burst multi-hit nuggets!' },
        { title: 'Fire Seismic 3-Way Drill', caption: 'Press Space when falling Boulders pile up to fire a 3-way vertical Sonic Pickaxe volley!' },
      ],
      loadAssets: loadCavernAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) =>
        drawCavernScene(g, sim, aimRef.current.x, aimRef.current.y, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(113,63,18,0.48)', 'rgba(18,10,2,0.9)', 0, 0);
        g.strokeStyle = '#fbbf24'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(w * 0.45, h * 0.72); g.lineTo(w * 0.65, h * 0.3 + Math.sin(tSec * 4) * 16); g.stroke();
      },
      pointerDown: (_sim, p) => {
        const x = Math.max(0, Math.min(CAVERN_W, Math.round(p.x)));
        const y = Math.max(0, Math.min(CAVERN_H, Math.round(p.y)));
        aimRef.current = { x, y };
        return [[1, x, y], [0, x, 0]];
      },
      pointerMove: (_sim, p) => {
        aimRef.current = {
          x: Math.max(0, Math.min(CAVERN_W, Math.round(p.x))),
          y: Math.max(0, Math.min(CAVERN_H, Math.round(p.y))),
        };
        return null;
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [2, Math.round(CAVERN_W / 2), 0];
        if (key === 'w' || key === 'W' || key === 'ArrowUp') return [1, aimRef.current.x, aimRef.current.y];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        const qx = dir < 0 ? 0 : dir > 0 ? 200 : 100;
        if (qx !== lastDirRef.current) {
          lastDirRef.current = qx;
          return [3, qx, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleCavernFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Wheels', value: `${'⚙'.repeat(sim.wheels)}${'·'.repeat(Math.max(0, 3 - sim.wheels))}`, tone: sim.wheels === 1 ? 'bad' : 'good' },
        { label: 'Veins', value: `${sim.seamsMined}`, tone: 'accent' },
        { label: 'Rocks', value: `${sim.rocksCrushed}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Ore Seams & Boulders Mined',
        statValue: `${sim.seamsMined} veins • ${sim.rocksCrushed} boulders`,
        tip:
          sim.wheels <= 0
            ? 'Dodge falling Cave Boulders first, or shoot Pickaxes straight up to shatter them!'
            : sim.score >= target
              ? 'Master Gold Miner! Shattering falling rocks keeps x6 streak multipliers unbroken.'
              : 'Prioritize sparkling Gold Ore Veins over blue seams—worth nearly double points.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.rocks.length / 18, intensity: Math.min(1, 0.4 + sim.rocks.length * 0.08) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
