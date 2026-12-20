import { LEOPARD_RELIC_HUNT, type LeopardRelicHuntSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { loadLeopardAssets, type LeopardAssets } from './assets';
import { handleLeopardFx } from './fx';
import { drawLeopardHowToStep, drawLeopardScene, hitTestLeopard } from './scene';

const KEY_MAP = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

const game: StarClientGame<TickConfigBase, LeopardRelicHuntSim, { pending: number | null }, LeopardAssets> = {
  def: LEOPARD_RELIC_HUNT,
  theme: {
    accent: '#fbbf24',
    accentSecondary: '#34d399',
    bgGradient: 'radial-gradient(circle at 50% 25%, #2a1e08, #061712 75%)',
    backdrop: '#07140f',
    tagline: 'Brush wet courtyard moss & strike glyphs under the golden sunbeam.',
    badgeText: 'Relic Excavation',
  },
  howToSteps: [
    {
      title: 'Brush Moss',
      caption: 'Tap overgrown stone slabs once or twice to brush away moss and reveal carved glyphs.',
    },
    {
      title: 'Sun-Lit Match',
      caption: 'Match the target glyph while the sweeping sunbeam lights its column for +50% points & +2 streak.',
    },
    {
      title: 'Paw Charm',
      caption: 'Stack 3 Sun-Lit hits to ignite the Golden Paw Charm—clearing all moss and lighting the courtyard!',
    },
  ],
  loadAssets: loadLeopardAssets,
  environmentSrc: (assets) => assets.world.src,
  initUi: () => ({ pending: null }),
  pointerDown: (sim, p, ui) => {
    if (sim.elapsedMs >= sim.nextInputMs) {
      ui.pending = hitTestLeopard(p.x, p.y);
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
    { label: 'Waves', value: sim.wavesCleared, tone: 'good' },
    { label: 'Sun-Lit', value: sim.sunLitCount, tone: 'accent' },
    { label: 'Charm', value: sim.charmActiveMs > 0 ? 'ACTIVE' : `${sim.charmCharge}/3` },
  ],
  comboOf: (sim) => ({
    combo: sim.streak,
    maxCombo: 5,
    bestCombo: sim.bestStreak,
  }),
  insightOf: (sim, targetScore) => ({
    statLabel: 'Sun-Lit Matches',
    statValue: `${sim.sunLitCount} (${sim.wavesCleared} waves)`,
    tip:
      sim.score >= targetScore
        ? 'Crisp excavation! Keep chaining Sun-Lit strikes to reach x5 streak faster.'
        : 'Wait a split second for the sunbeam to cross your glyph—Sun-Lit matches build your charm & streak twice as fast!',
  }),
  onFx: (fx, engine, volume, sim) => handleLeopardFx(fx, engine, volume, sim.streak),
  draw: (g, sim, _ui, nowMs, _cfg, reducedMotion, low, assets) =>
    drawLeopardScene(g, sim, nowMs, reducedMotion, low, assets),
  drawHowToStep: drawLeopardHowToStep,
};

export default function LeopardRelicHuntGame(props: GameEngineProps) {
  return <StarGameHost {...props} game={game} />;
}
