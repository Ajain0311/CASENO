import { EMBERWING_FLIGHT, type EmberwingFlightSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadEmberwingAssets, type EmberwingAssets } from './assets';
import { handleEmberwingFx } from './fx';
import { drawEmberwingHowToStep, drawEmberwingScene } from './scene';

const game: StarClientGame<TickConfigBase, EmberwingFlightSim, { desired: number; lastSent: number }, EmberwingAssets> = {
  def: EMBERWING_FLIGHT,
  theme: {
    accent: '#fb923c',
    accentSecondary: '#67e8f9',
    bgGradient: 'radial-gradient(circle at 50% 25%, #6e2212, #180609 75%)',
    backdrop: '#1a070a',
    tagline: 'Dive to build glider airspeed, swoop through Sky Rings & vent heat in mist!',
    badgeText: 'Forge Glider',
  },
  howToSteps: [
    {
      title: 'Dive & Swoop',
      caption: 'Hold Dive (bottom / Down) to convert altitude into speed; hold Swoop Up (top / Up) to soar!',
    },
    {
      title: 'Rings & Skims',
      caption: 'Thread golden Sky Rings and skim closely above copper stacks for Talon Skim speed boosts.',
    },
    {
      title: 'Cool Your Wings',
      caption: 'Avoid orange exhaust plumes and fly through cyan Cooling Mist & Frost Feathers!',
    },
  ],
  loadAssets: loadEmberwingAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ desired: 0, lastSent: 0 }),
  pointerDown: (_sim, p, ui) => {
    if (p.y >= 480) {
      ui.desired = p.x < 200 ? 1 : 2;
    } else {
      ui.desired = p.y < 270 ? 1 : 2;
    }
  },
  pointerMove: (_sim, p, ui) => {
    if (ui.desired !== 0) {
      if (p.y >= 480) ui.desired = p.x < 200 ? 1 : 2;
      else ui.desired = p.y < 270 ? 1 : 2;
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
    { label: 'Rings', value: sim.ringsCleared, tone: 'accent' },
    { label: 'Skims', value: sim.skims, tone: 'good' },
    { label: 'Heat', value: sim.frostMs > 0 ? 'FROST' : `${Math.round(sim.wingHeat / 10)}%` },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Rings & Skims',
    statValue: `${sim.ringsCleared} rings · ${sim.skims} skims`,
    tip:
      sim.score >= targetScore
        ? 'Soaring forge flight! Converting dives into ring swoops maximizes streak speed.'
        : 'Keep Wing Heat below 88% by hitting cyan Cooling Mist, and dive briefly before high rings.',
  }),
  onFx: (fx, engine, volume) => handleEmberwingFx(fx, engine, volume),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawEmberwingScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawEmberwingHowToStep,
};

export default function EmberwingFlightGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
