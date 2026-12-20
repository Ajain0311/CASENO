import { useMemo } from 'react';
import { BONE_BEAT_FESTIVAL, type BoneBeatFestivalSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadBoneBeatAssets, type BoneBeatAssets } from './assets';
import { handleBoneBeatFx } from './fx';
import { drawBoneBeatScene } from './scene';

export default function BoneBeatFestivalGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, BoneBeatFestivalSim, Record<string, never>, BoneBeatAssets>>(
    () => ({
      def: BONE_BEAT_FESTIVAL,
      theme: {
        accent: '#f472b6',
        accentSecondary: '#fbbf24',
        bgGradient: 'radial-gradient(circle at 50% 30%, #581c87, #0c0416 82%)',
        backdrop: 'linear-gradient(180deg, #581c87, #0c0416)',
        tagline: 'Marigold Ribbon Grapple • Sugar Skulls & Fiesta Arcs',
        badgeText: 'Pendulum Vault',
      },
      howToSteps: [
        { title: 'Time the Fiesta Upswing', caption: 'Release on the rising forward arc (Tap / Space) to vault cleanly into hovering Skulls!' },
        { title: 'Hook Next Candle Ring', caption: 'Tap or press Space again near forward Candles to latch cleanly above floor hazards.' },
        { title: 'Avoid Calavera Drones', caption: 'Arc above oscillating drones to preserve unbroken x6 Gold Skull chains!' },
      ],
      loadAssets: loadBoneBeatAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawBoneBeatScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(88,28,135,0.46)', 'rgba(12,4,22,0.88)', 0, 0);
        const ax = w * 0.45, ay = h * 0.22;
        const ang = Math.sin(tSec * 2.6) * 0.55;
        const hx = ax + Math.sin(ang) * 58, hy = ay + Math.cos(ang) * 58;
        g.strokeStyle = '#fbbf24'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(hx, hy); g.stroke();
        drawCutoutSprite(g, assets.hero, hx, hy, 42, 42);
        drawCutoutSprite(g, assets.prop, w * 0.78, h * 0.54, 34, 34);
      },
      pointerDown: (sim) => (sim.attachedId !== null ? [1, 0, 0] : [0, 0, 0]),
      keyDown: (sim, key) => {
        if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
          return sim.attachedId !== null ? [1, 0, 0] : [0, 0, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume, sim) => handleBoneBeatFx(fx, fxEngine, volume, sim.scrollX),
      hud: (sim) => [
        { label: 'Flames', value: `${'🕯️'.repeat(sim.flames)}${'·'.repeat(Math.max(0, 3 - sim.flames))}`, tone: sim.flames === 1 ? 'bad' : 'good' },
        { label: 'Skulls', value: `${sim.skullsTaken}`, tone: 'accent' },
        { label: 'Swings', value: `${sim.swings}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Sugar Skulls Claimed',
        statValue: `${sim.skullsTaken} skulls • ${sim.swings} swings`,
        tip:
          sim.flames <= 0
            ? 'Vault just past bottom center so your forward trajectory glides clearly above Drones!'
            : sim.score >= target
              ? 'Grand Fiesta Acrobat! Clean upswings link Gold Sugar Skulls effortlessly.'
              : 'Hook onto the next forward Candle Ring early before dipping toward Bone Spikes.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.streak * 0.05, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
