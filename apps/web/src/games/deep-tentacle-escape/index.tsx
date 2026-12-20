import { DEEP_TENTACLE_ESCAPE, type DeepTentacleEscapeSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadTentacleAssets, type TentacleAssets } from './assets';
import { handleTentacleFx } from './fx';
import { drawTentacleHowToStep, drawTentacleScene, hitTestTentacle } from './scene';

const game: StarClientGame<TickConfigBase, DeepTentacleEscapeSim, { pending: number | null }, TentacleAssets> = {
  def: DEEP_TENTACLE_ESCAPE,
  theme: {
    accent: '#22d3ee',
    accentSecondary: '#c084fc',
    bgGradient: 'radial-gradient(circle at 50% 25%, #063d5c, #030716 75%)',
    backdrop: '#03081a',
    tagline: 'Jet through abyssal currents, catch bubble vents & stun kraken arms with Ink Pulse!',
    badgeText: 'Abyssal Trench',
  },
  howToSteps: [
    {
      title: 'Jet Channels',
      caption: 'Tap any of the 4 fissure channels (or 1–4 / Left–Right) to dodge snapping tentacles.',
    },
    {
      title: 'Ink Pulse',
      caption: 'Ride cyan bubble columns to fill Ink Charge, then fire Ink Pulse (Space) to stun arms!',
    },
    {
      title: 'Abyss Pearl',
      caption: 'Grab Bioluminescent Pearls to auto-repel tentacles and score Razor Escape bonuses!',
    },
  ],
  loadAssets: loadTentacleAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ pending: null }),
  pointerDown: (_sim, p, ui) => {
    ui.pending = hitTestTentacle(p.x, p.y);
  },
  keyDown: (sim, key, ui) => {
    const k = key.toLowerCase();
    if (key === ' ' || key === 'ArrowUp' || k === 'w') ui.pending = 4;
    else if (key === 'ArrowLeft' || k === 'a') ui.pending = Math.max(0, sim.channel - 1);
    else if (key === 'ArrowRight' || k === 'd') ui.pending = Math.min(3, sim.channel + 1);
    else if (/^[1-4]$/.test(key)) ui.pending = Number(key) - 1;
  },
  tick: (_sim, ui) => {
    if (ui.pending === null) return null;
    const next = ui.pending;
    ui.pending = null;
    return [next];
  },
  captureKeys: [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp'],
  hud: (sim) => [
    { label: 'Escapes', value: sim.escapes, tone: 'good' },
    { label: 'Razor', value: sim.razorEscapes, tone: 'accent' },
    { label: 'Ink', value: sim.inkCharge >= 1000 ? 'READY' : `${Math.round(sim.inkCharge / 10)}%` },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Escapes & Ink Stuns',
    statValue: `${sim.escapes} escapes · ${sim.stunnedCount} stuns`,
    tip:
      sim.score >= targetScore
        ? 'Fluid trench swimming! Bubble columns let you chain Ink Pulses non-stop.'
        : 'Stay in bubble streams to charge Ink Pulse fast, and fire it whenever two arms block nearby channels.',
  }),
  onFx: (fx, engine, volume) => handleTentacleFx(fx, engine, volume),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawTentacleScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawTentacleHowToStep,
};

export default function DeepTentacleEscapeGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
