import { PRAIRIE_BISON_RUN, type PrairieBisonRunSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadPrairieAssets, type PrairieAssets } from './assets';
import { handlePrairieFx } from './fx';
import { drawPrairieHowToStep, drawPrairieScene, hitTestPrairie } from './scene';

const game: StarClientGame<TickConfigBase, PrairieBisonRunSim, { pending: number | null }, PrairieAssets> = {
  def: PRAIRIE_BISON_RUN,
  theme: {
    accent: '#fbbf24',
    accentSecondary: '#38bdf8',
    bgGradient: 'radial-gradient(circle at 50% 25%, #78350f, #1c0b04 75%)',
    backdrop: '#1f0d05',
    tagline: 'Toggle Tight Column & Wide Stampede to rescue calves and thread boulders!',
    badgeText: 'Herd Stampede',
  },
  howToSteps: [
    {
      title: 'Steer the Herd',
      caption: 'Tap one of the 3 prairie trails (or Left/Right) to guide Dune across the crossing.',
    },
    {
      title: 'Tight vs Wide',
      caption: 'Tap Formation (or Space) to snap into Tight Column between twin boulders, or flare Wide!',
    },
    {
      title: 'Rescue Calves',
      caption: 'Wide Stampede scoops stray calves (+herd size points) and Horn Rally blasts through obstacles!',
    },
  ],
  loadAssets: loadPrairieAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ pending: null }),
  pointerDown: (_sim, p, ui) => {
    ui.pending = hitTestPrairie(p.x, p.y);
  },
  keyDown: (sim, key, ui) => {
    const k = key.toLowerCase();
    if (key === ' ' || key === 'ArrowUp' || key === 'ArrowDown' || k === 'w' || k === 's') ui.pending = 3;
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
  captureKeys: [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
  hud: (sim) => [
    { label: 'Herd', value: sim.calves, tone: 'accent' },
    { label: 'Needles', value: sim.needles, tone: 'good' },
    { label: 'Mode', value: sim.wideFormation ? 'WIDE' : 'TIGHT' },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Herd & Needles',
    statValue: `${sim.calves} bison · ${sim.needles} needles`,
    tip:
      sim.score >= targetScore
        ? 'Thunderous crossing! A 5-bison herd multiplies every cleared trail.'
        : 'Flip to Tight Column whenever twin boulders appear, then flare Wide to scoop stray calves!',
  }),
  onFx: (fx, engine, volume) => handlePrairieFx(fx, engine, volume),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawPrairieScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawPrairieHowToStep,
};

export default function PrairieBisonRunGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
