import { useMemo } from 'react';
import { TWIN_ORBIT_TIMING, type TwinOrbitTimingSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadTwinAssets, type TwinAssets } from './assets';
import { handleTwinFx } from './fx';
import { drawTwinScene } from './scene';

export default function TwinOrbitTimingGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, TwinOrbitTimingSim, Record<string, never>, TwinAssets>>(
    () => ({
      def: TWIN_ORBIT_TIMING,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #0c4a6e, #060814 82%)',
        backdrop: 'linear-gradient(180deg, #0c4a6e, #060814)',
        tagline: 'Counter-Rotating Binary Rings • Sync Gates & Flares',
        badgeText: 'Binary Orbit',
      },
      howToSteps: [
        { title: 'Flip Opposing Spins', caption: 'Hold Click/Space to hop to the Outer Ring spinning Counter-Clockwise; release to drop Inner!' },
        { title: 'Dock Through Neon Gates', caption: 'Thread luminous Cyan Gates cleanly to ratchet Binary Sync Stage from 1x up to 8x.' },
        { title: 'Shatter Red Solar Flares', caption: 'Press W / E / Enter (or tap bottom-right) to blast nearby Solar Flares along your rail!' },
      ],
      loadAssets: loadTwinAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawTwinScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(12,74,110,0.48)', 'rgba(6,8,20,0.9)', 0, 0);
        const r = step === 0 ? 64 : 40;
        g.strokeStyle = '#38bdf8'; g.lineWidth = 2.5; g.beginPath(); g.arc(w * 0.5, h * 0.54, r, 0, Math.PI * 2); g.stroke();
        drawCutoutSprite(g, assets.prop, w * 0.5, h * 0.54, 48, 48);
        const ang = step === 0 ? -tSec * 3 : tSec * 3;
        drawCutoutSprite(g, assets.hero, w * 0.5 + Math.cos(ang) * r, h * 0.54 + Math.sin(ang) * r, 34, 34, ang);
      },
      pointerDown: (_sim, p) => (p.x > 740 && p.y > 410 ? [2, 0, 0] : [0, 0, 0]),
      pointerUp: () => [1, 0, 0],
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [0, 0, 0];
        if (key === 'w' || key === 'W' || key === 'Enter' || key === 'e' || key === 'E') return [2, 0, 0];
        return null;
      },
      keyUp: (_sim, key) => (key === ' ' || key === 'Shift' ? [1, 0, 0] : null),
      onFx: (fx, fxEngine, volume) => handleTwinFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Hull', value: `${'🛡'.repeat(sim.hulls)}${'×'.repeat(Math.max(0, 3 - sim.hulls))}`, tone: sim.hulls === 1 ? 'bad' : 'good' },
        { label: 'Sync', value: `${sim.stage}x`, tone: 'accent' },
        { label: 'Docks', value: `${sim.docks}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.stage, maxCombo: 8, bestCombo: sim.bestStage }),
      insightOf: (sim, target) => ({
        statLabel: 'Binary Gates Docked',
        statValue: `${sim.docks} docks • Peak ${sim.bestStage}x`,
        tip:
          sim.hulls <= 0
            ? 'Flip rails early or trigger W/E Polarity Pulse whenever a red Solar Flare closes in!'
            : sim.score >= target
              ? 'Master Binary Pilot! Switching rotation directions right into Gold Gates keeps 8x steady.'
              : 'Wait for Cyan Docks ahead and swap rings quickly to reverse toward close gates.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.stage * 0.08, intensity: sim.outerRail ? 0.85 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
