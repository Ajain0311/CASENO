import { BULL_W, CRIMSON_BULL_CHARGE, type CrimsonBullChargeSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadBullAssets, type BullAssets } from './assets';
import { handleBullFx } from './fx';
import { drawBullHowToStep, drawBullScene } from './scene';

function trackFromX(x: number): number {
  const rel = (x - (BULL_W / 2 - 190)) / 380;
  return Math.max(0, Math.min(4, Math.floor(rel * 5)));
}

const game: StarClientGame<
  TickConfigBase,
  CrimsonBullChargeSim,
  { desiredTrack: number; lastTrack: number; ptrCharge: boolean; lastCharge: boolean },
  BullAssets
> = {
  def: CRIMSON_BULL_CHARGE,
  theme: {
    accent: '#f97316',
    accentSecondary: '#facc15',
    bgGradient: 'radial-gradient(circle at 50% 25%, #6b240c, #160905 75%)',
    backdrop: '#1a0a05',
    tagline: 'Hold Charge to smash timber barricades; release to weave around granite pillars.',
    badgeText: 'Canyon Stampede',
  },
  howToSteps: [
    {
      title: '5-Track Weave',
      caption: 'Tap or drag across the 5 canyon trails (or press 1–5 / Left–Right) to line up Rojo.',
    },
    {
      title: 'Charge & Smash',
      caption: 'Hold the Charge pedal (or Space/Up) to smash wooden fences for +42! Release to steer around stone.',
    },
    {
      title: 'Golden Salt Lick',
      caption: 'Collect Golden Salt Licks for 4 seconds of unstoppable granite-shattering rage!',
    },
  ],
  loadAssets: loadBullAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ desiredTrack: 2, lastTrack: 2, ptrCharge: false, lastCharge: false }),
  pointerDown: (_sim, p, ui) => {
    if (p.y >= 474 && p.x >= 205) {
      ui.ptrCharge = true;
    } else {
      ui.desiredTrack = trackFromX(p.x);
    }
  },
  pointerMove: (_sim, p, ui) => {
    if (p.y < 474 && !ui.ptrCharge) {
      ui.desiredTrack = trackFromX(p.x);
    }
  },
  pointerUp: (_sim, _p, ui) => {
    ui.ptrCharge = false;
  },
  pointerCancel: (_sim, ui) => {
    ui.ptrCharge = false;
  },
  keyDown: (sim, key, ui) => {
    const k = key.toLowerCase();
    if (key === 'ArrowLeft' || k === 'a') ui.desiredTrack = Math.max(0, sim.targetTrack - 1);
    else if (key === 'ArrowRight' || k === 'd') ui.desiredTrack = Math.min(4, sim.targetTrack + 1);
    else if (/^[1-5]$/.test(key)) ui.desiredTrack = Number(key) - 1;
  },
  tick: (_sim, ui, keys) => {
    const out: [number][] = [];
    if (ui.desiredTrack !== ui.lastTrack) {
      ui.lastTrack = ui.desiredTrack;
      out.push([ui.desiredTrack]);
    }
    const wantCharge = ui.ptrCharge || keys.has(' ') || keys.has('ArrowUp') || keys.has('w') || keys.has('W');
    if (wantCharge !== ui.lastCharge) {
      ui.lastCharge = wantCharge;
      out.push([wantCharge ? 5 : 6]);
    }
    return out.length > 0 ? out : null;
  },
  captureKeys: [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp'],
  hud: (sim) => [
    { label: 'Smashed', value: sim.smashed, tone: 'accent' },
    { label: 'Gates', value: sim.banners, tone: 'good' },
    { label: 'Horn', value: sim.saltLickMs > 0 ? 'MAX' : `${Math.round(sim.chargeEnergy / 10)}%` },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Fences Smashed',
    statValue: `${sim.smashed} (${sim.banners} gates)`,
    tip:
      sim.score >= targetScore
        ? 'Fierce stampede! Timing your charge right before timber fences saves stamina for tight turns.'
        : 'Release Charge right after smashing timber so Rojo corners sharply past granite boulders.',
  }),
  onFx: (fx, engine, volume) => handleBullFx(fx, engine, volume),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawBullScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawBullHowToStep,
};

export default function CrimsonBullChargeGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
