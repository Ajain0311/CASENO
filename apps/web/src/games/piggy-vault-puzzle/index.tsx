import { useMemo, useRef } from 'react';
import { PIGGY_VAULT_PUZZLE, type PiggyVaultPuzzleSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadPiggyAssets, type PiggyAssets } from './assets';
import { handlePiggyFx } from './fx';
import { angleToAimX, drawPiggyScene, pointerToCannonAngle } from './scene';

export default function PiggyVaultPuzzleGame(props: GameEngineProps) {
  const localAngleRef = useRef(Math.PI * 0.5);

  const game = useMemo<StarClientGame<never, PiggyVaultPuzzleSim, Record<string, never>, PiggyAssets>>(
    () => ({
      def: PIGGY_VAULT_PUZZLE,
      theme: {
        accent: '#fbbf24',
        accentSecondary: '#f43f5e',
        bgGradient: 'radial-gradient(circle at 50% 30%, #3d180c, #0a0708 78%)',
        backdrop: 'linear-gradient(180deg, #3d180c, #0a0708)',
        tagline: 'Brass Bullion Ricochet & Vault Breaker',
        badgeText: 'Ballistics Puzzle',
      },
      howToSteps: [
        { title: 'Aim Bullion Cannon', caption: 'Move pointer / drag anywhere to line up your bouncing dotted shot arc.' },
        { title: 'Clear Ruby Lock Pegs', caption: 'Click/tap or press Space to blast all glowing Ruby Locks, TNT Kegs, and x2 Split Gears!' },
        { title: 'Catch Free Balls', caption: 'Time shots to land in Pip’s moving bottom cart for +1 Free Ball and crack Vaults!' },
      ],
      loadAssets: loadPiggyAssets,
      draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) => {
        drawPiggyScene(g, sim, localAngleRef.current, nowMs, reducedMotion, low, assets);
      },
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(48,22,10,0.55)', 'rgba(16,8,6,0.9)', 0, 0);
        g.fillStyle = '#f43f5e';
        g.beginPath();
        g.arc(w * 0.65, h * 0.65, 10, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fde047';
        g.setLineDash([4, 4]);
        g.beginPath();
        g.moveTo(w * 0.5, 16);
        g.lineTo(w * 0.5 + Math.sin(tSec * 2) * 45, h * 0.72);
        g.stroke();
        g.setLineDash([]);
      },
      pointerMove: (_sim, p) => {
        localAngleRef.current = pointerToCannonAngle(p.x, p.y);
        return null;
      },
      pointerDown: (_sim, p) => {
        localAngleRef.current = pointerToCannonAngle(p.x, p.y);
        return [1, angleToAimX(localAngleRef.current), 0];
      },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Enter') return [1, angleToAimX(localAngleRef.current), 0];
        return null;
      },
      tick: (_sim, _ui, keys) => {
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) {
          localAngleRef.current = Math.min(Math.PI - 0.24, localAngleRef.current + 0.045);
        }
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) {
          localAngleRef.current = Math.max(0.24, localAngleRef.current - 0.045);
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => {
        handlePiggyFx(fx, fxEngine, volume);
      },
      hud: (sim) => [
        { label: 'Balls', value: `${sim.ballsLeft}`, tone: sim.ballsLeft <= 3 ? 'bad' : 'good' },
        { label: 'Rubies', value: `${sim.rubyRemaining}`, tone: 'accent' },
        { label: 'Vaults', value: `${sim.vaultsCleared}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Vaults Cracked',
        statValue: `${sim.vaultsCleared}`,
        tip:
          sim.ballsLeft <= 0
            ? 'Bank balls off side walls to drop into TNT Kegs and reach tucked-away Ruby pegs!'
            : sim.score >= target
              ? 'Master safecracker! Catching drops in the bottom cart chains non-stop Vault clears.'
              : 'Hit green x2 Split Gears early on each board for huge multi-ball bounces.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.vaultsCleared * 0.05, intensity: sim.balls.length > 0 ? 0.8 : 0.35 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
