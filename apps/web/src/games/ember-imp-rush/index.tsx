import { EMBER_IMP_RUSH, type EmberImpRushSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadEmberImpAssets, type EmberImpAssets } from './assets';
import { handleEmberImpFx } from './fx';
import { drawEmberImpHowToStep, drawEmberImpScene } from './scene';

const game: StarClientGame<TickConfigBase, EmberImpRushSim, { desired: number; lastSent: number }, EmberImpAssets> = {
  def: EMBER_IMP_RUSH,
  theme: {
    accent: '#fb923c',
    accentSecondary: '#38bdf8',
    bgGradient: 'radial-gradient(circle at 50% 25%, #5c1906, #110504 75%)',
    backdrop: '#120604',
    tagline: 'Pulse twin heat-jets through iron kiln shelves & shatter porcelain pots!',
    badgeText: 'Thermal Jetpack',
  },
  howToSteps: [
    {
      title: 'Heat-Jet Thrust',
      caption: 'Hold anywhere to fire Cinder’s heat-jets upward; release to drop or hold Fast Dive.',
    },
    {
      title: 'Shatter & Skim',
      caption: 'Fly through porcelain pots to shatter them and graze shelf edges for Near-Skim sparks!',
    },
    {
      title: 'Charcoal Core',
      caption: 'Grab Blue Charcoal Cores for a 4-second Inferno Shield that blasts straight through shelves!',
    },
  ],
  loadAssets: loadEmberImpAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ desired: 0, lastSent: 0 }),
  pointerDown: (_sim, p, ui) => {
    ui.desired = p.x >= 275 && p.y >= 492 ? 2 : 1;
  },
  pointerMove: (_sim, p, ui) => {
    if (ui.desired !== 0) {
      ui.desired = p.x >= 275 && p.y >= 492 ? 2 : 1;
    }
  },
  pointerUp: (_sim, _p, ui) => {
    ui.desired = 0;
  },
  pointerCancel: (_sim, ui) => {
    ui.desired = 0;
  },
  tick: (_sim, ui, keys) => {
    const keyUp = keys.has(' ') || keys.has('ArrowUp') || keys.has('w') || keys.has('W');
    const keyDown = keys.has('ArrowDown') || keys.has('s') || keys.has('S');
    const next = ui.desired !== 0 ? ui.desired : keyUp ? 1 : keyDown ? 2 : 0;
    if (next !== ui.lastSent) {
      ui.lastSent = next;
      return [next];
    }
    return null;
  },
  captureKeys: [' ', 'ArrowUp', 'ArrowDown'],
  hud: (sim) => [
    { label: 'Pots', value: sim.potsShattered, tone: 'accent' },
    { label: 'Skims', value: sim.skims, tone: 'good' },
    { label: 'Shield', value: sim.shieldMs > 0 ? `${(sim.shieldMs / 1000).toFixed(1)}s` : '—' },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Pots & Skims',
    statValue: `${sim.potsShattered} pots · ${sim.skims} skims`,
    tip:
      sim.score >= targetScore
        ? 'Blazing kiln flight! Feathering short bursts keeps your altitude locked on pots.'
        : 'Feather quick taps instead of long burns to stay centered on fragile clay pots and snag Near-Skims.',
  }),
  onFx: (fx, engine, volume) => handleEmberImpFx(fx, engine, volume),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawEmberImpScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawEmberImpHowToStep,
};

export default function EmberImpRushGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
