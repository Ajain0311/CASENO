import { CELESTIAL_QILIN_DASH, type CelestialQilinDashSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadQilinAssets, type QilinAssets } from './assets';
import { handleQilinFx } from './fx';
import { drawQilinHowToStep, drawQilinScene, hitTestQilin } from './scene';

const game: StarClientGame<TickConfigBase, CelestialQilinDashSim, { pending: number | null }, QilinAssets> = {
  def: CELESTIAL_QILIN_DASH,
  theme: {
    accent: '#fde047',
    accentSecondary: '#818cf8',
    bgGradient: 'radial-gradient(circle at 50% 25%, #271f6e, #0c0a24 75%)',
    backdrop: '#0f0c2e',
    tagline: 'Weave shattered sky arches, Sky-Vault over chasms & ring temple bells!',
    badgeText: 'Celestial Causeway',
  },
  howToSteps: [
    {
      title: 'Arch Weave',
      caption: 'Tap one of the 3 marble sky arches (or Left/Right) to steer around broken gaps.',
    },
    {
      title: 'Sky-Vault',
      caption: 'Tap the bottom Vault bar (or Space/Up) to leap over full-width red chasm spans!',
    },
    {
      title: 'Bell Harmony',
      caption: 'Vault through 3 bronze temple bells to unleash Harmony (+65) and earn Cloud-Silk Shoes!',
    },
  ],
  loadAssets: loadQilinAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ pending: null }),
  pointerDown: (_sim, p, ui) => {
    ui.pending = hitTestQilin(p.x, p.y);
  },
  keyDown: (sim, key, ui) => {
    const k = key.toLowerCase();
    if (key === ' ' || key === 'ArrowUp' || k === 'w') ui.pending = 3;
    else if (key === 'ArrowLeft' || k === 'a') ui.pending = Math.max(0, sim.lane - 1);
    else if (key === 'ArrowRight' || k === 'd') ui.pending = Math.min(2, sim.lane + 1);
    else if (key === '1' || key === '2' || key === '3') ui.pending = Number(key) - 1;
  },
  tick: (_sim, ui) => {
    if (ui.pending === null) return null;
    const next = ui.pending;
    ui.pending = null;
    return [next];
  },
  captureKeys: [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp'],
  hud: (sim) => [
    { label: 'Bells', value: sim.bellsRung, tone: 'accent' },
    { label: 'Chasms', value: sim.chasmsCleared, tone: 'good' },
    { label: 'Shoes', value: sim.hasCloudShoes ? 'ON' : '—' },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Bells & Chasms',
    statValue: `${sim.bellsRung} bells · ${sim.chasmsCleared} vaults`,
    tip:
      sim.score >= targetScore
        ? 'Radiant sprint! Ringing every bell in mid-air keeps Harmony & Cloud Shoes active.'
        : 'Time your Sky-Vault right as red chasm spans enter the lower half—and snag bronze bells mid-leap!',
  }),
  onFx: (fx, engine, volume, sim) => handleQilinFx(fx, engine, volume, sim.bellChain),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawQilinScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawQilinHowToStep,
};

export default function CelestialQilinDashGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
