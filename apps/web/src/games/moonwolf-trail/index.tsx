import { MOONWOLF_TRAIL, type MoonwolfTrailSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadMoonwolfAssets, type MoonwolfAssets } from './assets';
import { handleMoonwolfFx } from './fx';
import { drawMoonwolfHowToStep, drawMoonwolfScene, hitTestMoonwolf } from './scene';

const DIRECT_KEYS = '123456789qwertyu';

function adjacentDelta(pos: number, dr: number, dc: number): number | null {
  const r = Math.floor(pos / 4) + dr;
  const c = (pos % 4) + dc;
  if (r < 0 || r >= 4 || c < 0 || c >= 4) return null;
  return r * 4 + c;
}

const game: StarClientGame<TickConfigBase, MoonwolfTrailSim, { pending: number | null }, MoonwolfAssets> = {
  def: MOONWOLF_TRAIL,
  theme: {
    accent: '#38bdf8',
    accentSecondary: '#5eead4',
    bgGradient: 'radial-gradient(circle at 50% 20%, #0e2e57, #040b18 75%)',
    backdrop: '#051020',
    tagline: 'Step along adjacent lunar paw prints before whiteout gusts obscure the ridge.',
    badgeText: 'Scent Trail',
  },
  howToSteps: [
    {
      title: 'Step Adjacent',
      caption: 'Move Rime onto an adjacent snow tile matching the next lunar phase (1 → 2 → 3 → 4).',
    },
    {
      title: 'Beat the Gusts',
      caption: 'Frost gusts briefly veil unvisited glyphs—read the trail early and avoid thin cracked ice!',
    },
    {
      title: 'Aurora Beacon',
      caption: 'Step onto glowing Aurora Beacons to banish whiteouts, light the full path, and boost your howl!',
    },
  ],
  loadAssets: loadMoonwolfAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ pending: null }),
  pointerDown: (sim, p, ui) => {
    if (sim.elapsedMs >= sim.nextInputMs) {
      ui.pending = hitTestMoonwolf(p.x, p.y);
    }
  },
  keyDown: (sim, key, ui) => {
    if (sim.elapsedMs < sim.nextInputMs) return;
    const lower = key.toLowerCase();
    if (key === 'ArrowUp' || lower === 'w') ui.pending = adjacentDelta(sim.wolfPos, -1, 0);
    else if (key === 'ArrowDown' || lower === 's') ui.pending = adjacentDelta(sim.wolfPos, 1, 0);
    else if (key === 'ArrowLeft' || lower === 'a') ui.pending = adjacentDelta(sim.wolfPos, 0, -1);
    else if (key === 'ArrowRight' || lower === 'd') ui.pending = adjacentDelta(sim.wolfPos, 0, 1);
    else {
      const idx = DIRECT_KEYS.indexOf(lower);
      if (idx >= 0) ui.pending = idx;
    }
  },
  tick: (sim, ui) => {
    if (ui.pending === null || sim.elapsedMs < sim.nextInputMs) return null;
    const next = ui.pending;
    ui.pending = null;
    return [next];
  },
  captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
  hud: (sim) => [
    { label: 'Trails', value: sim.trailsCleared, tone: 'good' },
    { label: 'Step', value: `${sim.stepIndex + 1}/${sim.path.length}`, tone: 'accent' },
    { label: 'Aurora', value: sim.beaconActiveMs > 0 ? 'LIT' : '—' },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Trails Completed',
    statValue: `${sim.trailsCleared} (${sim.mistakes} slips)`,
    tip:
      sim.score >= targetScore
        ? 'Sharp tracking! Keep chaining zero-mistake trails to hold x5 Pack Resonance.'
        : 'Preview all 3–4 lunar steps right when a trail spawns so whiteout gusts never slow you down.',
  }),
  onFx: (fx, engine, volume, sim) => handleMoonwolfFx(fx, engine, volume, sim.stepIndex),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawMoonwolfScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawMoonwolfHowToStep,
};

export default function MoonwolfTrailGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
