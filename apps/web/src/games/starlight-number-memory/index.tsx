import { useMemo, useRef } from 'react';
import { STARLIGHT_H, STARLIGHT_NUMBER_MEMORY, STARLIGHT_W, type StarlightNumberMemorySim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadBladeAssets, type BladeAssets } from './assets';
import { handleBladeFx } from './fx';
import { drawBladeScene, type BladeUiState } from './scene';

export default function StarlightNumberMemoryGame(props: GameEngineProps) {
  const cursorRef = useRef({ x: STARLIGHT_W / 2, y: STARLIGHT_H / 2 });

  const game = useMemo<StarClientGame<never, StarlightNumberMemorySim, BladeUiState, BladeAssets>>(
    () => ({
      def: STARLIGHT_NUMBER_MEMORY,
      theme: {
        accent: '#f59e0b',
        accentSecondary: '#a855f7',
        bgGradient: 'radial-gradient(circle at 50% 30%, #4c1d95, #060714 82%)',
        backdrop: 'linear-gradient(180deg, #4c1d95, #060714)',
        tagline: 'Quantum Starlight Blade Slicer • Multi-Cut & Void Bombs',
        badgeText: 'Blade Slicer',
      },
      howToSteps: [
        { title: 'Arc Across Flying Orbs', caption: 'Swipe pointer cleanly through ascending Violet Orbs & Golden Starlight Comets!' },
        { title: 'Wide Cleave Multi-Cuts', caption: 'Click or press Space to unleash a wide 76px Starlight Cleave catching 2+ Orbs at once.' },
        { title: 'Dodge Red Void Bombs', caption: 'Never slice spiked crimson Void Bombs—3 detonations shatter your run cleanly!' },
      ],
      loadAssets: loadBladeAssets,
      initUi: () => ({ trail: [] }),
      draw: (g, sim, ui, nowMs, _cfg, rm, low, assets) => drawBladeScene(g, sim, ui, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(76,29,149,0.45)', 'rgba(6,7,20,0.9)', 0, 0);
        g.strokeStyle = '#67e8f9'; g.lineWidth = 5;
        g.beginPath(); g.moveTo(w * 0.2, h * 0.7); g.quadraticCurveTo(w * 0.5, h * 0.25, w * 0.8, h * 0.65); g.stroke();
        drawCutoutSprite(g, assets.prop, w * 0.5, h * 0.42 + Math.sin(tSec * 4) * 8, 46, 46);
      },
      pointerDown: (_sim, p, ui) => {
        const x = Math.round(p.x), y = Math.round(p.y);
        cursorRef.current = { x, y };
        ui.trail.push({ x, y }); if (ui.trail.length > 10) ui.trail.shift();
        return [1, x, y];
      },
      pointerMove: (_sim, p, ui) => {
        const x = Math.round(p.x), y = Math.round(p.y);
        cursorRef.current = { x, y };
        ui.trail.push({ x, y }); if (ui.trail.length > 10) ui.trail.shift();
        return [0, x, y];
      },
      keyDown: (_sim, key) => (key === ' ' || key === 'Enter' ? [1, cursorRef.current.x, cursorRef.current.y] : null),
      onFx: (fx, fxEngine, volume) => handleBladeFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Void', value: `${'💣'.repeat(sim.strikes)}${'·'.repeat(Math.max(0, 3 - sim.strikes))}`, tone: sim.strikes >= 2 ? 'bad' : 'good' },
        { label: 'Sliced', value: `${sim.sliced}`, tone: 'accent' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Astral Orbs Sliced',
        statValue: `${sim.sliced} orbs`,
        tip:
          sim.strikes >= 3
            ? 'Watch launch arcs carefully and avoid sweeping across red spiked Void Bombs!'
            : sim.score >= target
              ? 'Master Starlight Blade! Comet Frenzies & Wide Cleaves hit x6 rapidly.'
              : 'Wait for cluster peaks near apex, then Click/Space Cleave multiple Orbs at once.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.sliced * 0.02, intensity: sim.frenzyMs > 0 ? 0.92 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
