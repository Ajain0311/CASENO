import { JADE_TOAD_JUMP, type JadeToadJumpSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadToadAssets, type ToadAssets } from './assets';
import { handleToadFx } from './fx';
import { drawToadHowToStep, drawToadScene, hitTestToad } from './scene';

const game: StarClientGame<TickConfigBase, JadeToadJumpSim, { pending: number | null }, ToadAssets> = {
  def: JADE_TOAD_JUMP,
  theme: {
    accent: '#34d399',
    accentSecondary: '#fde047',
    bgGradient: 'radial-gradient(circle at 50% 25%, #0c4a32, #041612 75%)',
    backdrop: '#041a14',
    tagline: 'Hop across sinking lotus pads & snap golden dragonflies mid-air!',
    badgeText: 'Pond Rhythm',
  },
  howToSteps: [
    {
      title: 'Keep Hopping',
      caption: 'Tap a lane with a lotus pad before your current pad sinks beneath the pond!',
    },
    {
      title: 'Tongue Snap',
      caption: 'Tap Tongue Snap (or Space) when a golden dragonfly flies overhead—extra bonus mid-air!',
    },
    {
      title: 'Koi & Dew',
      caption: 'Hop off orange koi ripples just in time for Koi Dodge points, and catch Lotus Dew!',
    },
  ],
  loadAssets: loadToadAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ pending: null }),
  pointerDown: (_sim, p, ui) => {
    ui.pending = hitTestToad(p.x, p.y);
  },
  keyDown: (sim, key, ui) => {
    const k = key.toLowerCase();
    if (key === ' ') ui.pending = 4;
    else if (key === 'ArrowUp' || k === 'w') ui.pending = 3;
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
    { label: 'Hops', value: sim.hops, tone: 'good' },
    { label: 'Flies', value: sim.fliesCaught, tone: 'accent' },
    { label: 'Dew', value: sim.dewMs > 0 ? `${(sim.dewMs / 1000).toFixed(1)}s` : '—' },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Hops & Dragonflies',
    statValue: `${sim.hops} hops · ${sim.fliesCaught} flies`,
    tip:
      sim.score >= targetScore
        ? 'Smooth pond rhythm! Mid-air tongue snaps keep your score way ahead of target.'
        : 'Watch for golden dragonflies while jumping—mid-air tongue snaps add +18 bonus per combo!',
  }),
  onFx: (fx, engine, volume) => handleToadFx(fx, engine, volume),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawToadScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawToadHowToStep,
};

export default function JadeToadJumpGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
