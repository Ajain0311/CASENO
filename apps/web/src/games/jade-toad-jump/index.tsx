import { useMemo } from 'react';
import { JADE_TOAD_JUMP, type JadeToadJumpSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadToadAssets, type ToadAssets } from './assets';
import { handleToadFx } from './fx';
import { computeLaunchVector, drawToadScene, type ToadUiState } from './scene';

export default function JadeToadJumpGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, JadeToadJumpSim, ToadUiState, ToadAssets>>(
    () => ({
      def: JADE_TOAD_JUMP,
      theme: {
        accent: '#34d399',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #064e3b, #02120f 78%)',
        backdrop: 'linear-gradient(180deg, #064e3b, #02120f)',
        tagline: 'Slingshot Leap & Whip-Tongue Acrobatics',
        badgeText: 'Physics Acrobat',
      },
      howToSteps: [
        { title: 'Slingshot Leap', caption: 'Pull back from Jade Toad (or drag ahead) and release to curve onto drifting Lily Rafts!' },
        { title: 'Whip-Tongue Swing', caption: 'Tap mid-air on Dragonflies or Golden Lanterns to zip forward and boost upward!' },
        { title: 'Mushroom Springs', caption: 'Bounce off pink Mushroom Caps for huge extra height—don’t splash into Koi water!' },
      ],
      loadAssets: loadToadAssets,
      initUi: () => ({ aiming: false, dragStartX: 0, dragStartY: 0, curX: 0, curY: 0 }),
      draw: (g, sim, ui, nowMs, _cfg, reducedMotion, low, assets) => {
        drawToadScene(g, sim, ui, nowMs, reducedMotion, low, assets);
      },
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(8,42,32,0.5)', 'rgba(4,18,18,0.9)', 0, 0);
        drawCutoutSprite(g, assets.prop, w * 0.25, h * 0.72, 56, 28, 0);
        drawCutoutSprite(g, assets.prop, w * 0.75, h * 0.68, 56, 28, 0);
        const arc = (tSec * 0.85) % 1;
        const tx = w * (0.25 + arc * 0.5);
        const ty = h * (0.64 - Math.sin(arc * Math.PI) * 0.36);
        if (step === 1) {
          g.strokeStyle = '#fb7185';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(tx, ty);
          g.lineTo(w * 0.55, h * 0.24);
          g.stroke();
        }
        drawCutoutSprite(g, assets.hero, tx, ty, 36, 36, 0);
      },
      pointerDown: (sim, p, ui) => {
        if (!sim.grounded) {
          return [1, Math.round(p.x), Math.round(p.y)];
        }
        ui.aiming = true;
        ui.dragStartX = p.x;
        ui.dragStartY = p.y;
        ui.curX = p.x;
        ui.curY = p.y;
        return null;
      },
      pointerMove: (_sim, p, ui) => {
        if (ui.aiming) {
          ui.curX = p.x;
          ui.curY = p.y;
        }
        return null;
      },
      pointerUp: (sim, p, ui) => {
        if (!ui.aiming) return null;
        ui.aiming = false;
        ui.curX = p.x;
        ui.curY = p.y;
        const { qx, qy } = computeLaunchVector(sim, ui);
        return [0, qx, qy];
      },
      keyDown: (sim, key) => {
        if (key === ' ') {
          if (sim.grounded) return [0, 155, 195];
          const fly = sim.flies.find((f) => !f.taken);
          return [1, Math.round(fly?.x ?? sim.toadX + 110), Math.round(fly?.y ?? sim.toadY - 80)];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handleToadFx(fx, fxEngine, volume);
      },
      hud: (sim) => [
        { label: 'Lives', value: `${'♥'.repeat(sim.lives)}${'♡'.repeat(Math.max(0, 3 - sim.lives))}`, tone: sim.lives === 1 ? 'bad' : 'good' },
        { label: 'Flies', value: `${sim.fliesCaught}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Mid-Air Snatches',
        statValue: `${sim.fliesCaught}`,
        tip:
          sim.lives <= 0
            ? 'Tap mid-air near Lanterns to extend your flight across wide river gaps!'
            : sim.score >= target
              ? 'Graceful pond acrobat! Linking lantern swings into mushroom springs sky-rockets combos.'
              : 'Whip Toad’s tongue in flight at every dragonfly to build x6 Pond Rhythm.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.leapsMade * 0.01, intensity: sim.grounded ? 0.35 : 0.72 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
