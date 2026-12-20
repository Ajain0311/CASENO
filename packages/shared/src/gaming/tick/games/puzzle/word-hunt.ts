import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface WordHuntConfig extends TickConfigBase {
  letterPoints: number;
  longWordBonus: number;
  levelBonus: number;
  missPenalty: number;
}

export const WORD_HUNT_N = 10;
export const WORD_HUNT_BREAK_MS = 1300;

/** Original list of everyday English words (3–8 letters) used to build the grids. */
export const WORD_HUNT_WORDS: readonly string[] = (
  'APPLE BREAD CHAIR DANCE EAGLE FLAME GRAPE HOUSE ISLAND JUICE KITE LEMON MANGO NIGHT OCEAN PIANO QUEEN RIVER ' +
  'SNAKE TIGER UMBRELLA VALLEY WATER YELLOW ZEBRA ANCHOR BASKET CANDLE DESERT ENGINE FOREST GARDEN HAMMER ' +
  'JACKET KETTLE LADDER MARKET NEEDLE ORANGE PENCIL RABBIT SADDLE TABLET VIOLIN WINDOW BRIDGE CASTLE DRAGON ' +
  'FINGER GOLDEN HELMET INSECT JUNGLE LIZARD MIRROR NAPKIN PARROT ROCKET SILVER TICKET TURTLE WALNUT ' +
  'BEACH CLOUD STORM RAIN SNOW WIND SUNNY FROST THUNDER BREEZE PLANET COMET GALAXY ORBIT MOON STAR SPACE ' +
  'TRAIN PLANE TRUCK BOAT SHIP WAGON BICYCLE SCOOTER TRACTOR SUBWAY TAXI ROAD STREET TUNNEL HARBOR ' +
  'CARROT POTATO TOMATO ONION PEPPER GARLIC CELERY PEACH PLUM CHERRY MELON BERRY LIME OLIVE PEAR ' +
  'CHEESE BUTTER HONEY SUGAR COOKIE MUFFIN NOODLE PASTA PIZZA SALAD SOUP TOAST WAFFLE CEREAL YOGURT ' +
  'HORSE SHEEP GOAT MOUSE OTTER PANDA KOALA CAMEL LLAMA BISON MOOSE WHALE SHARK SQUID CRAB FROG ' +
  'OWL HAWK ROBIN SWAN GOOSE DUCK RAVEN FALCON PIGEON PUFFIN BEAVER BADGER FERRET HAMSTER ' +
  'RED BLUE GREEN PURPLE PINK BROWN BLACK WHITE GRAY CORAL AMBER IVORY INDIGO ' +
  'HAPPY BRAVE CALM CLEVER EAGER FUNNY GENTLE JOLLY KIND LUCKY PROUD QUIET SWIFT WISE BRIGHT ' +
  'JUMP SWIM CLIMB RUN WALK SING READ WRITE PAINT DRAW COOK BAKE BUILD PLANT GROW LAUGH SMILE ' +
  'BOOK PAGE STORY POEM LETTER NOTE PAPER MAP GLOBE CLOCK WATCH LAMP CANVAS BRUSH CHALK ' +
  'DOOR WALL ROOF FLOOR STAIRS KITCHEN GARAGE ATTIC CELLAR PORCH FENCE GATE PATH YARD ' +
  'SHIRT SKIRT DRESS SCARF GLOVE SOCK BOOT SHOE HAT CAP BELT POCKET BUTTON ZIPPER ' +
  'MUSIC DRUM FLUTE GUITAR TRUMPET CELLO HARP BANJO SONG TUNE RHYTHM CHORUS ' +
  'SOCCER TENNIS HOCKEY GOLF RUGBY CHESS PUZZLE GAME MEDAL TROPHY TEAM COACH GOAL SCORE ' +
  'TREE LEAF ROOT BRANCH FLOWER TULIP DAISY ROSE LILY MAPLE OAK PINE CEDAR WILLOW CACTUS FERN ' +
  'STONE ROCK SAND CLAY METAL GLASS WOOD IRON COPPER CRYSTAL PEARL MARBLE ' +
  'SPRING SUMMER AUTUMN WINTER MORNING EVENING SUNSET SUNRISE WEEKEND HOLIDAY ' +
  'FRIEND FAMILY SISTER BROTHER COUSIN UNCLE AUNT PARENT TEACHER DOCTOR FARMER BAKER PILOT ' +
  'CIRCLE SQUARE TRIANGLE SPHERE CUBE ARROW SPIRAL STRIPE DOT LINE ' +
  'MOUNTAIN HILL CANYON MEADOW PRAIRIE LAGOON CORAL REEF GLACIER VOLCANO CAVE CLIFF SHORE COAST ' +
  'LANTERN COMPASS TELESCOPE MAGNET BATTERY ROBOT GADGET SIGNAL RADAR PIXEL SCREEN ' +
  'BLANKET PILLOW CURTAIN CARPET SOFA SHELF DRAWER BUCKET SPOON FORK PLATE BOWL CUP JAR'
)
  .split(' ')
  .filter((w, i, all) => w.length >= 3 && w.length <= WORD_HUNT_N && all.indexOf(w) === i);

const DIRS: [number, number][] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
  [-1, 0],
  [0, -1],
  [-1, -1],
  [-1, 1],
];

export interface WordHuntPlaced {
  word: string;
  start: number;
  end: number;
  found: boolean;
}

/**
 * Word search. Each grid hides words (from an original list) in straight lines; later grids
 * use diagonals and reversed words. Input: a = 0, x = first cell, y = last cell of a swipe.
 */
export class WordHuntSim extends TickSimBase {
  letters: string[] = [];
  words: WordHuntPlaced[] = [];
  level = 0;
  found = 0;
  misses = 0;
  breakMs = 0;
  lastLevelGain = 0;
  private levelStart = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: WordHuntConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:word-hunt`);
    this.build();
  }

  private build(): void {
    this.level += 1;
    const N = WORD_HUNT_N;
    const dirCount = this.level === 1 ? 2 : this.level === 2 ? 4 : 8;
    const want = Math.min(10, 5 + this.level);
    const grid = new Array<string>(N * N).fill('');
    const placed: WordHuntPlaced[] = [];
    const used = new Set<string>();
    for (let tries = 0; tries < 400 && placed.length < want; tries += 1) {
      const word = WORD_HUNT_WORDS[Math.floor(this.rng() * WORD_HUNT_WORDS.length)]!;
      if (used.has(word) || word.length > (this.level === 1 ? 7 : N)) continue;
      const [dx, dy] = DIRS[Math.floor(this.rng() * dirCount)]!;
      const x0 = Math.floor(this.rng() * N);
      const y0 = Math.floor(this.rng() * N);
      const x1 = x0 + dx * (word.length - 1);
      const y1 = y0 + dy * (word.length - 1);
      if (x1 < 0 || y1 < 0 || x1 >= N || y1 >= N) continue;
      let ok = true;
      for (let k = 0; k < word.length && ok; k += 1) {
        const c = grid[(y0 + dy * k) * N + x0 + dx * k];
        if (c !== '' && c !== word[k]) ok = false;
      }
      if (!ok) continue;
      for (let k = 0; k < word.length; k += 1) grid[(y0 + dy * k) * N + x0 + dx * k] = word[k]!;
      used.add(word);
      placed.push({ word, start: y0 * N + x0, end: y1 * N + x1, found: false });
    }
    const AZ = 'ABCDEFGHIJKLMNOPRSTUWY';
    for (let i = 0; i < grid.length; i += 1) if (grid[i] === '') grid[i] = AZ[Math.floor(this.rng() * AZ.length)]!;
    this.letters = grid;
    this.words = placed.sort((a, b) => a.word.localeCompare(b.word));
    this.levelStart = this.elapsedMs;
    this.emit('grid', this.level, placed.length);
  }

  /** Cells of a straight swipe from a to b (8 directions), or null. */
  line(a: number, b: number): number[] | null {
    const N = WORD_HUNT_N;
    if (a < 0 || b < 0 || a >= N * N || b >= N * N || a === b) return null;
    const dx = (b % N) - (a % N);
    const dy = Math.floor(b / N) - Math.floor(a / N);
    if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return null;
    const len = Math.max(Math.abs(dx), Math.abs(dy));
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    const out: number[] = [];
    for (let k = 0; k <= len; k += 1) out.push(a + (sy * k) * N + sx * k);
    return out;
  }

  input(a: number, x: number, y: number): void {
    if (this.over || this.breakMs > 0 || a !== 0) return;
    const cells = this.line(x, y);
    if (!cells) return;
    const spelling = cells.map((cell) => this.letters[cell]).join('');
    const reverse = [...spelling].reverse().join('');
    const diagonal = x % WORD_HUNT_N !== y % WORD_HUNT_N
      && Math.floor(x / WORD_HUNT_N) !== Math.floor(y / WORD_HUNT_N);
    if (this.level === 1 && diagonal) return;
    const w = this.words.find((p) => p.word === spelling || p.word === reverse);
    if (w?.found) return;
    if (!w) {
      this.misses += 1;
      this.score = Math.max(0, this.score - this.cfg.missPenalty);
      this.emit('miss', x, y);
      return;
    }
    // Random filler can spell a listed word too. Highlight the valid path used by the player.
    w.start = w.word === spelling ? x : y;
    w.end = w.word === spelling ? y : x;
    w.found = true;
    this.found += 1;
    const pts = w.word.length * this.cfg.letterPoints + (w.word.length >= 6 ? this.cfg.longWordBonus : 0);
    this.score += pts;
    this.emit('found', w.start, w.end, pts, w.word);
    if (this.words.every((p) => p.found)) {
      const spare = Math.max(0, this.words.length * 15000 - (this.elapsedMs - this.levelStart));
      const gain = this.cfg.levelBonus * this.level + Math.floor(spare / 1000) * 3;
      this.score += gain;
      this.lastLevelGain = gain;
      this.breakMs = WORD_HUNT_BREAK_MS;
      this.emit('clear', this.level, 0, gain);
    }
  }

  protected override update(ms: number): void {
    if (this.breakMs > 0) {
      this.breakMs -= ms;
      if (this.breakMs <= 0) {
        this.breakMs = 0;
        this.build();
      }
    }
  }

  summary(): Record<string, unknown> {
    return { level: this.level, found: this.found, misses: this.misses };
  }
}

const wordMemo = new WeakMap<WordHuntSim, { at: number; level: number; pace: number }>();

export const WORD_HUNT = defineTickGame<WordHuntConfig, WordHuntSim>({
  meta: {
    id: 'word-hunt',
    name: 'Word Hunt',
    category: 'puzzle',
    description: 'Hunt hidden words in a 10×10 letter grid — across, down, diagonal and backwards. Clear the list to reveal a tougher grid.',
    instructions:
      'Drag from the first letter of a word to its last letter in a straight line (or tap the first and last letters). Every word on the list is hidden in the grid; longer words score more. Find them all for a grid bonus that grows the faster you finish. Later grids hide words diagonally and backwards.',
    controls: 'Drag across letters, or tap first and last letters; keyboard: arrows + Enter.',
    displayOrder: 27,
    engineVersion: '1.0.1',
    width: 480,
    height: 640,
    inputBounds: { aMax: 0, xMax: WORD_HUNT_N * WORD_HUNT_N - 1, yMax: WORD_HUNT_N * WORD_HUNT_N - 1 },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [1904, 2012, 2180, 2316],
    params: {
      letterPoints: { kind: 'int', min: 1, max: 100, def: 10, label: 'Points per letter of a found word' },
      longWordBonus: { kind: 'int', min: 0, max: 200, def: 20, label: 'Bonus for words of 6+ letters' },
      levelBonus: { kind: 'int', min: 0, max: 500, def: 60, label: 'Grid-clear bonus (× grid number)' },
      missPenalty: { kind: 'int', min: 0, max: 50, def: 2, label: 'Points lost per wrong swipe' },
    },
  },
  create: (seed, cfg) => new WordHuntSim(seed, cfg),
  bot: (sim, rng) => {
    let m = wordMemo.get(sim);
    if (!m) {
      m = { at: 0, level: 0, pace: 0.8 + rng() * 0.5 };
      wordMemo.set(sim, m);
    }
    if (sim.breakMs > 0) return null;
    if (m.level !== sim.level) {
      m.level = sim.level;
      m.at = sim.elapsedMs + 2500;
    }
    if (sim.elapsedMs < m.at) return null;
    const left = sim.words.filter((w) => !w.found);
    if (left.length === 0) return null;
    const w = left[Math.floor(rng() * left.length)]!;
    // spotting a word takes a while; diagonal/backward grids are slower
    m.at = sim.elapsedMs + Math.round((3500 + rng() * 6000 + sim.level * 400) * m.pace);
    if (rng() < 0.06) return [0, w.start, (w.start + 1) % (WORD_HUNT_N * WORD_HUNT_N)];
    return rng() < 0.5 ? [0, w.start, w.end] : [0, w.end, w.start];
  },
});
