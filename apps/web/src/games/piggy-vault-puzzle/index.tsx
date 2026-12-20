import { PIGGY_VAULT_PUZZLE, type PiggyVaultPuzzleSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadPiggyAssets, type PiggyAssets } from './assets';
import { handlePiggyFx } from './fx';
import { drawPiggyHowToStep, drawPiggyScene, hitTestPiggy } from './scene';

const KEY_MAP = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

const game: StarClientGame<TickConfigBase, PiggyVaultPuzzleSim, { pending: number | null }, PiggyAssets> = {
  def: PIGGY_VAULT_PUZZLE,
  theme: {
    accent: '#fbbf24',
    accentSecondary: '#f97316',
    bgGradient: 'radial-gradient(circle at 50% 25%, #3d180c, #0f0907 75%)',
    backdrop: '#120a07',
    tagline: 'Balance weighted coins, x2 gears, and counterweights to crack the brass vault.',
    badgeText: 'Brass Safe Lock',
  },
  howToSteps: [
    {
      title: 'Balance Weight',
      caption: 'Drop coins onto the brass pan until the dial needle hits the exact target weight.',
    },
    {
      title: 'Combo Gears',
      caption: 'Use x2 Doubler Gears and -2 Lead Slugs to craft 3-piece Master Cracks (+28 bonus!).',
    },
    {
      title: 'Bullion Rush',
      caption: 'Crack 4 vaults to blow open the Inner Safe for a golden bullion tapping frenzy!',
    },
  ],
  loadAssets: loadPiggyAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ pending: null }),
  pointerDown: (sim, p, ui) => {
    if (sim.elapsedMs >= sim.nextInputMs) {
      ui.pending = hitTestPiggy(p.x, p.y);
    }
  },
  keyDown: (sim, key, ui) => {
    if (sim.elapsedMs < sim.nextInputMs) return;
    if (key === ' ' || key === '0') {
      ui.pending = 9;
      return;
    }
    const idx = KEY_MAP.indexOf(key);
    if (idx >= 0) ui.pending = idx;
  },
  tick: (sim, ui) => {
    if (ui.pending === null || sim.elapsedMs < sim.nextInputMs) return null;
    const next = ui.pending;
    ui.pending = null;
    return [next];
  },
  captureKeys: [' '],
  hud: (sim) => [
    { label: 'Cracked', value: sim.vaultsCracked, tone: 'good' },
    { label: 'Scale', value: `${sim.currentWeight}/${sim.targetWeight}`, tone: 'accent' },
    { label: 'Key', value: sim.keyReady ? 'READY' : `${Math.min(3, sim.streak)}/3` },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Vaults Cracked',
    statValue: `${sim.vaultsCracked} (${sim.mistakes} jams)`,
    tip:
      sim.score >= targetScore
        ? 'Master locksmith! Using 3+ slots per lock keeps your score climbing rapidly.'
        : 'Avoid overshooting the dial—check for x2 gear combos before dropping large coins!',
  }),
  onFx: (fx, engine, volume, sim) => handlePiggyFx(fx, engine, volume, sim.streak),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawPiggyScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawPiggyHowToStep,
};

export default function PiggyVaultPuzzleGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
