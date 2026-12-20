import { useMemo } from 'react';
import { SANDSTONE_PRINCE_QUEST, type SandstonePrinceQuestSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSandstoneAssets, type SandstoneAssets } from './assets';
import { handleSandstoneFx } from './fx';
import { drawSandstoneScene } from './scene';

export default function SandstonePrinceQuestGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, SandstonePrinceQuestSim, Record<string, never>, SandstoneAssets>>(
    () => ({
      def: SANDSTONE_PRINCE_QUEST,
      theme: {
        accent: '#fb923c',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #7c2d12, #1a0a04 82%)',
        backdrop: 'linear-gradient(180deg, #7c2d12, #1a0a04)',
        tagline: 'Silk Grapple Sash Swing • Courtyard Rubies & Vaults',
        badgeText: 'Sash Swing',
      },
      howToSteps: [
        { title: 'Ride the Silk Pendulum', caption: 'Watch the sandstone courtyard sweep forward and release at the high upswing!' },
        { title: 'Vault into Rubies & Chests', caption: 'Click, tap, or press Space to vault cleanly into hovering Palace Rubies and Crown Chests.' },
        { title: 'Re-Latch Forward Rings', caption: 'Click or press Space again near an overhead Gold Ring to avoid Scorpions and Spikes!' },
      ],
      loadAssets: loadSandstoneAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawSandstoneScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(124,45,18,0.48)', 'rgba(26,10,4,0.9)', 0, 0);
        const ax = w * 0.5, ay = h * 0.24, ang = Math.sin(tSec * 3) * 0.7;
        g.strokeStyle = '#fde047'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + Math.sin(ang) * 95, ay + Math.cos(ang) * 95); g.stroke();
      },
      pointerDown: (sim) => [sim.attachedId !== null ? 1 : 0, 0, 0],
      keyDown: (sim, key) => (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W' ? [sim.attachedId !== null ? 1 : 0, 0, 0] : null),
      onFx: (fx, fxEngine, volume, sim) => handleSandstoneFx(fx, fxEngine, volume, sim.scrollX),
      hud: (sim) => [
        { label: 'Lives', value: `${'♥'.repeat(sim.lives)}${'♡'.repeat(Math.max(0, 3 - sim.lives))}`, tone: sim.lives === 1 ? 'bad' : 'good' },
        { label: 'Rubies', value: `${sim.rubiesTaken}`, tone: 'accent' },
        { label: 'Swings', value: `${sim.swings}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Palace Rubies Collected',
        statValue: `${sim.rubiesTaken} rubies • ${sim.swings} sash locks`,
        tip:
          sim.lives <= 0
            ? 'Release early on the upward arc and latch quickly once near any forward Courtyard Ring!'
            : sim.score >= target
              ? 'Prince of the Sands! Smooth consecutive sash-to-sash vaults keep x6 streaks roaring.'
              : 'Aim release trajectories through floating Crown Chests above Scorpions for double points.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + Math.min(0.6, sim.swings * 0.025), intensity: sim.attachedId === null ? 0.85 : 0.45 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
