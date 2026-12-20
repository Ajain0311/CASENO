import { useMemo } from 'react';
import { VINTAGE_SYMBOL_ALIGN, type VintageSymbolAlignSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadVintageAlignAssets, type VintageAlignAssets } from './assets';
import { handleVintageAlignFx } from './fx';
import { drawVintageAlignScene } from './scene';

export default function VintageSymbolAlignGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, VintageSymbolAlignSim, Record<string, never>, VintageAlignAssets>>(
    () => ({
      def: VINTAGE_SYMBOL_ALIGN,
      theme: {
        accent: '#fbbf24',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #713f12, #140c04 82%)',
        backdrop: 'linear-gradient(180deg, #713f12, #140c04)',
        tagline: 'Clockwork Pendulum Vault • Brass Cogs, Bells & Steam Saws',
        badgeText: 'Pendulum Vault',
      },
      howToSteps: [
        { title: 'Time the Clockwork Upswing', caption: 'Release on the rising forward arc (Tap / Space) to vault cleanly into hovering Bells!' },
        { title: 'Grapple Next Brass Cog', caption: 'Tap or press Space again as you glide near forward Cogs to latch cleanly above Steam Vents.' },
        { title: 'Clear Bobbing Steam Saws', caption: 'Thread cleanly above sweeping Steam Saws to keep x6 Chronometer chains unbroken!' },
      ],
      loadAssets: loadVintageAlignAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawVintageAlignScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(113,63,18,0.46)', 'rgba(20,12,4,0.88)', 0, 0);
        const ax = w * 0.45, ay = h * 0.22;
        const ang = Math.sin(tSec * 2.6) * 0.55;
        const hx = ax + Math.sin(ang) * 58, hy = ay + Math.cos(ang) * 58;
        g.strokeStyle = '#fde047'; g.lineWidth = 3;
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
      onFx: (fx, fxEngine, volume, sim) => handleVintageAlignFx(fx, fxEngine, volume, sim.scrollX),
      hud: (sim) => [
        { label: 'Springs', value: `${'⚙️'.repeat(sim.springs)}${'·'.repeat(Math.max(0, 3 - sim.springs))}`, tone: sim.springs === 1 ? 'bad' : 'good' },
        { label: 'Bells', value: `${sim.bellsTaken}`, tone: 'accent' },
        { label: 'Swings', value: `${sim.swings}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Clockwork Bells Claimed',
        statValue: `${sim.bellsTaken} bells • ${sim.swings} swings`,
        tip:
          sim.springs <= 0
            ? 'Vault just past bottom center so your forward arc arches safely above Steam Saws!'
            : sim.score >= target
              ? 'Grand Horologist! Rhythmic upswing releases chain endless Chronometers effortlessly.'
              : 'Hook onto the next forward Brass Cog early before drifting near the Steam Vent floor.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.streak * 0.05, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
