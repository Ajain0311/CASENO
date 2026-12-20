import { useMemo, useRef } from 'react';
import { TRACKER_H, TRACKER_W, WILDLIFE_TRACKER_CHALLENGE, type WildlifeTrackerChallengeSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadTrackerAssets, type TrackerAssets } from './assets';
import { handleTrackerFx } from './fx';
import { drawTrackerScene, type TrackerUiState } from './scene';

export default function WildlifeTrackerChallengeGame(props: GameEngineProps) {
  const lastVecRef = useRef({ x: 100, y: 100 });

  const game = useMemo<StarClientGame<never, WildlifeTrackerChallengeSim, TrackerUiState, TrackerAssets>>(
    () => ({
      def: WILDLIFE_TRACKER_CHALLENGE,
      theme: {
        accent: '#22c55e',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #14532d, #05110a 82%)',
        backdrop: 'linear-gradient(180deg, #14532d, #05110a)',
        tagline: 'Conservation Drone Recon • Camera Lock & Nets',
        badgeText: 'Drone Safari',
      },
      howToSteps: [
        { title: 'Lock Wildlife Photos', caption: 'Hover inside green Tracks for 0.42s with WASD or drag to snap high-value Wildlife IDs!' },
        { title: 'Net Fleeing Poachers', caption: 'Aim cursor toward crimson Poacher Drones & Click/Space to fire Cyan Tranquilizer Nets.' },
        { title: 'Catch Thermal Rings', caption: 'Fly through golden Thermal Bolts for supersonic Drone Turbo surges.' },
      ],
      loadAssets: loadTrackerAssets,
      initUi: () => ({ aimX: TRACKER_W * 0.7, aimY: TRACKER_H * 0.5 }),
      draw: (g, sim, ui, nowMs, _cfg, rm, low, assets) => drawTrackerScene(g, sim, ui, nowMs, rm, low, assets),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(20,83,45,0.45)', 'rgba(5,17,10,0.9)', 0, 0);
        const cx = w * 0.36 + Math.sin(tSec * 2) * 20;
        g.strokeStyle = '#4ade80'; g.lineWidth = 2; g.beginPath(); g.arc(cx, h * 0.55, 42, 0, Math.PI * 2); g.stroke();
        drawCutoutSprite(g, assets.hero, cx, h * 0.55, 48, 48);
        if (step >= 0) drawCutoutSprite(g, assets.prop, w * 0.68, h * 0.52, 46, 46);
      },
      pointerDown: (_sim, p, ui) => {
        ui.aimX = Math.round(p.x); ui.aimY = Math.round(p.y);
        return [[0, ui.aimX, ui.aimY], [1, ui.aimX, ui.aimY]];
      },
      pointerMove: (_sim, p, ui) => {
        ui.aimX = Math.round(p.x); ui.aimY = Math.round(p.y);
        return null;
      },
      keyDown: (_sim, key, ui) => (key === ' ' || key === 'Shift' ? [1, ui.aimX, ui.aimY] : null),
      tick: (_sim, _ui, keys) => {
        let vx = 0, vy = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) vx -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) vx += 1;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) vy -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) vy += 1;
        const len = vx !== 0 || vy !== 0 ? Math.hypot(vx, vy) : 1;
        const qx = Math.round((vx / len) * 100 + 100), qy = Math.round((vy / len) * 100 + 100);
        if (qx !== lastVecRef.current.x || qy !== lastVecRef.current.y) {
          lastVecRef.current = { x: qx, y: qy };
          return [2, qx, qy];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleTrackerFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Shield', value: `${'🛡'.repeat(sim.shields)}${'×'.repeat(Math.max(0, 3 - sim.shields))}`, tone: sim.shields === 1 ? 'bad' : 'good' },
        { label: 'Photos', value: `${sim.photos}`, tone: 'accent' },
        { label: 'Netted', value: `${sim.netted}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Species Logged & Netted',
        statValue: `${sim.photos} photos • ${sim.netted} poachers`,
        tip:
          sim.shields <= 0
            ? 'Net approaching crimson Poacher Drones early with Click/Space before they collide with your craft!'
            : sim.score >= target
              ? 'Champion Conservationist! Alternating Photos and Netted Poachers locks x6 combo.'
              : 'Hover steadily over Paw-Track spots for 0.42s to lock high-multiplier Wildlife snaps.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.photos * 0.02, intensity: sim.boostMs > 0 ? 0.88 : 0.45 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
