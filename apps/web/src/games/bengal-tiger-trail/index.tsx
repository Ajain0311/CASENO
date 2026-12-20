import { useMemo, useRef } from 'react';
import {
  BENGAL_TIGER_TRAIL,
  TIGER_H,
  TIGER_W,
  type BengalTigerTrailSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadTigerAssets, type TigerAssets } from './assets';
import { handleTigerFx } from './fx';
import { drawTigerScene, type TigerUiState } from './scene';

export default function BengalTigerTrailGame(props: GameEngineProps) {
  const lastVecRef = useRef({ x: 100, y: 100 });
  const game = useMemo<StarClientGame<never, BengalTigerTrailSim, TigerUiState, TigerAssets>>(
    () => ({
      def: BENGAL_TIGER_TRAIL,
      theme: {
        accent: '#f97316',
        accentSecondary: '#22c55e',
        bgGradient: 'radial-gradient(circle at 50% 30%, #14532d, #06120b 82%)',
        backdrop: 'linear-gradient(180deg, #14532d, #06120b)',
        tagline: 'Stealth Foliage Cover • Aimed Pounce & Spotlights',
        badgeText: 'Stealth Ambush',
      },
      howToSteps: [
        { title: 'Hide in Green Foliage', caption: 'Creep inside emerald Bush circles to turn unseen against sweeping Ranger Spotlights!' },
        { title: 'Aim Your Lunge Pounce', caption: 'Move cursor toward roaming Drones or Relics and Click/Space to pounce at 680px/s!' },
        { title: 'Ambush From Bushes', caption: 'Strikes while stealthed score huge Ambush bonus multipliers!' },
      ],
      loadAssets: loadTigerAssets,
      initUi: () => ({ aimX: TIGER_W * 0.65, aimY: TIGER_H * 0.5 }),
      draw: (g, sim, ui, nowMs, _cfg, reducedMotion, low, assets) => {
        drawTigerScene(g, sim, ui, nowMs, reducedMotion, low, assets);
      },
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(20,83,45,0.5)', 'rgba(6,18,11,0.9)', 0, 0);
        g.fillStyle = 'rgba(34,197,94,0.45)';
        g.beginPath();
        g.arc(w * 0.3, h * 0.55, 34, 0, Math.PI * 2);
        g.fill();
        const tx = step === 1 ? w * 0.3 + Math.min(1, (tSec * 0.8) % 1) * 110 : w * 0.3;
        drawCutoutSprite(g, assets.prop, tx, h * 0.55, 48, 48);
        drawCutoutSprite(g, assets.hero, w * 0.72, h * 0.48, 52, 52);
      },
      pointerDown: (_sim, p, ui) => {
        ui.aimX = Math.round(p.x);
        ui.aimY = Math.round(p.y);
        return [1, ui.aimX, ui.aimY];
      },
      pointerMove: (_sim, p, ui) => {
        ui.aimX = Math.round(p.x);
        ui.aimY = Math.round(p.y);
        return null;
      },
      keyDown: (_sim, key, ui) => {
        if (key === ' ' || key === 'Shift') return [1, ui.aimX, ui.aimY];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        let vx = 0, vy = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) vx -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) vx += 1;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) vy -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) vy += 1;
        const len = vx !== 0 || vy !== 0 ? Math.hypot(vx, vy) : 1;
        const qx = Math.round((vx / len) * 100 + 100);
        const qy = Math.round((vy / len) * 100 + 100);
        if (qx !== lastVecRef.current.x || qy !== lastVecRef.current.y) {
          lastVecRef.current = { x: qx, y: qy };
          return [2, qx, qy];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleTigerFx(fx, fxEngine, volume);
      },
      hud: (sim) => [
        { label: 'HP', value: `${'♥'.repeat(sim.hearts)}${'♡'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Status', value: sim.isStealthed() ? 'HIDDEN' : 'EXPOSED', tone: sim.isStealthed() ? 'good' : 'accent' },
        { label: 'Ambushes', value: `${sim.ambushes}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Prey & Relics Ambushed',
        statValue: `${sim.ambushes} pounces`,
        tip:
          sim.hearts <= 0
            ? 'Wait inside green Bush cover for sweeping spotlights to pass before lunging across the clearing!'
            : sim.score >= target
              ? 'Apex Bengal phantom! Ambushing directly from bushes keeps stealth bonuses flowing.'
              : 'Chain swift bush-to-bush lunges onto Drones and Golden Relics to reach x6 streak.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.ambushes * 0.025, intensity: sim.pounceMs > 0 ? 0.9 : 0.45 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
