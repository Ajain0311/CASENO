import { useMemo, useRef } from 'react';
import { CORAL_CROWN_EXPEDITION, type CoralCrownExpeditionSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCoralAssets, type Coral3DAssets } from './assets';
import { handleCoralFx } from './fx';
import { drawCoralOverlay, initCoral3D, updateCoral3D, type Coral3DSceneState } from './scene';

export default function CoralCrownExpeditionGame(props: GameEngineProps) {
  const steerRef = useRef({ x: 0.5, y: 0.5 });
  const lastLoggedRef = useRef({ x: 100, y: 100 });

  const game = useMemo<Star3DGame<never, CoralCrownExpeditionSim, Coral3DSceneState, Coral3DAssets>>(
    () => ({
      def: CORAL_CROWN_EXPEDITION,
      theme: {
        accent: '#06b6d4',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #083344, #040914 82%)',
        backdrop: 'linear-gradient(180deg, #083344, #040914)',
        tagline: '3D Abyssal Bathysphere • Sonar Blasts & Crowns',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Pilot in Full 3D', caption: 'Move pointer / drag or WASD/Arrows to weave past glowing Crimson Coral Pillars.' },
        { title: 'Sonar Blast Sea Mines', caption: 'Click or press Space/Shift to emit a Sonar Shockwave shattering spiky Sea Mines ahead!' },
        { title: 'Hunt Crowns & Hydro-Rings', caption: 'Dive through Cyan Hydro Rings for Nitro Turbo and snatch Royal Gold Crowns.' },
      ],
      loadAssets: loadCoralAssets,
      init3d: initCoral3D,
      update3d: updateCoral3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawCoralOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(8,51,68,0.45)', 'rgba(4,9,20,0.9)', 0, 0);
        const cx = w * 0.4 + Math.sin(tSec * 3.5) * 35;
        const cy = h * 0.54 + Math.cos(tSec * 3.5) * 20;
        drawCutoutSprite(g, assets.heroImg, cx, cy, 108, 92);
        if (step >= 1) drawCutoutSprite(g, assets.propImg, w * 0.72, h * 0.48, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerRef.current = { x: nx, y: ny };
        const qx = Math.round(nx * 200), qy = Math.round(ny * 200);
        lastLoggedRef.current = { x: qx, y: qy };
        return [[0, qx, qy], [1]];
      },
      pointerMove: (_sim, nx, ny) => {
        steerRef.current = { x: nx, y: ny };
        const qx = Math.round(nx * 200), qy = Math.round(ny * 200);
        if (Math.abs(qx - lastLoggedRef.current.x) >= 3 || Math.abs(qy - lastLoggedRef.current.y) >= 3) {
          lastLoggedRef.current = { x: qx, y: qy };
          return [0, qx, qy];
        }
        return null;
      },
      keyDown: (_sim, key) => (key === ' ' || key === 'Shift' ? [1] : null),
      tick: (_sim, _ui, keys) => {
        let dx = 0, dy = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dx -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dx += 1;
        if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) dy -= 1;
        if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) dy += 1;
        if (dx !== 0 || dy !== 0) {
          steerRef.current = { x: Math.max(0, Math.min(1, steerRef.current.x + dx * 0.042)), y: Math.max(0, Math.min(1, steerRef.current.y + dy * 0.042)) };
          const qx = Math.round(steerRef.current.x * 200), qy = Math.round(steerRef.current.y * 200);
          if (Math.abs(qx - lastLoggedRef.current.x) >= 3 || Math.abs(qy - lastLoggedRef.current.y) >= 3) {
            lastLoggedRef.current = { x: qx, y: qy };
            return [0, qx, qy];
          }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleCoralFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Hull', value: `${'♥'.repeat(sim.hull)}${'♡'.repeat(Math.max(0, 3 - sim.hull))}`, tone: sim.hull === 1 ? 'bad' : 'good' },
        { label: 'Crowns', value: `${sim.crowns}`, tone: 'accent' },
        { label: 'Pearls', value: `${sim.pearls}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Relics Recovered',
        statValue: `${sim.crowns} crowns • ${sim.pearls} pearls`,
        tip:
          sim.hull <= 0
            ? 'Trigger Sonar Blast (Click/Space) when spiked Sea Mines enter the trench ahead!'
            : sim.score >= target
              ? 'Abyssal treasure legend! Chain Cyan Hydro Rings for invincible runs.'
              : 'Collect Royal Crowns and Pearls consecutively to climb toward x6 streaks.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.turboMs > 0 ? 0.9 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
