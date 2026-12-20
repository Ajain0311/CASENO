import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, moon as artMoon } from '../../kit/scenery';
import {
  LUDO_HOME,
  LUDO_HOME_COLUMN,
  LUDO_RACE,
  LUDO_SAFE,
  LUDO_START,
  LUDO_TRACK,
  type LudoRaceConfig,
  type LudoRaceSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { banner, button, clamp01, hit, type Btn } from './board-kit';

const W = 480;
const H = 660;
const CS = 30;
const BX = (W - CS * 15) / 2;
const BY = 92;
const COLORS = ['#22d3ee', '#f472b6', '#a3e635', '#fb923c'];
const DARK = ['#0e7490', '#9d174d', '#4d7c0f', '#9a3412'];
const NAMES = ['You', 'Rose', 'Lime', 'Amber'];
const BASE_ORIGIN: [number, number][] = [
  [0, 0],
  [9, 0],
  [9, 9],
  [0, 9],
];
const BASE_SPOTS: [number, number][] = [
  [2, 2],
  [4, 2],
  [2, 4],
  [4, 4],
];
const HOME_SPOT: [number, number][] = [
  [6.3, 7],
  [7, 6.3],
  [7.7, 7],
  [7, 7.7],
];
const DIE = { x: 208, y: 568, s: 64 };
const BTN_ROLL: Btn = { x: 300, y: 574, w: 160, h: 54 };
const STEP_MS = 85;


interface Ui {
  disp: number[][];
  stepAt: number;
  rollSeen: number;
  rollAt: number;
  gameKey: number;
  resultAt: number;
  homeAt: number;
}

const px = (c: number) => BX + c * CS + CS / 2;
const py = (r: number) => BY + r * CS + CS / 2;

/** Board cell (fractional, cell units) of a token at a progress value. */
function cellOf(player: number, k: number, p: number): [number, number] {
  if (p < 0) {
    const o = BASE_ORIGIN[player]!;
    const s = BASE_SPOTS[k]!;
    return [o[0] + s[0] - 0.5, o[1] + s[1] - 0.5];
  }
  if (p <= 50) return LUDO_TRACK[(LUDO_START[player]! + p) % 52]!;
  if (p < LUDO_HOME) return LUDO_HOME_COLUMN[player]![p - 51]!;
  const h = HOME_SPOT[player]!;
  return [h[0] + (k % 2) * 0.25 - 0.12, h[1] + Math.floor(k / 2) * 0.25 - 0.12];
}

function pips(g: CanvasRenderingContext2D, x: number, y: number, s: number, v: number, color: string): void {
  const P: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [
      [0.28, 0.28],
      [0.72, 0.72],
    ],
    3: [
      [0.25, 0.25],
      [0.5, 0.5],
      [0.75, 0.75],
    ],
    4: [
      [0.28, 0.28],
      [0.72, 0.28],
      [0.28, 0.72],
      [0.72, 0.72],
    ],
    5: [
      [0.26, 0.26],
      [0.74, 0.26],
      [0.5, 0.5],
      [0.26, 0.74],
      [0.74, 0.74],
    ],
    6: [
      [0.28, 0.24],
      [0.72, 0.24],
      [0.28, 0.5],
      [0.72, 0.5],
      [0.28, 0.76],
      [0.72, 0.76],
    ],
  };
  for (const [fx, fy] of P[v] ?? []) circle(g, x + fx * s, y + fy * s, s * 0.09, color);
}

function token(g: CanvasRenderingContext2D, x: number, y: number, player: number, labelText: string, glow: boolean, now: number): void {
  const r = CS * 0.38;
  circle(g, x + 1.5, y + 3, r, 'rgba(0,0,0,0.4)');
  if (glow) {
    const pulse = 0.5 + 0.5 * Math.sin(now / 140);
    circle(g, x, y, r + 4 + pulse * 3, undefined, '#ffffff', 2.5);
  }

  artPath(g,'M-11 5 -6 -4H6L11 5 8 10H-8Z',DARK[player]!,x,y,r/11);
  artMoon(g,x,y-r*.27,r*.83,'#ffffff',COLORS[player]!);
  circle(g,x,y,r*.52,'#ffffff99');
  if (labelText) label(g, labelText, x, y + 0.5, 10, '#0f172a', 'center', 900);
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  g.beginPath();
  for (let k = 0; k < 10; k += 1) {
    const rr = k % 2 === 0 ? r : r * 0.45;
    const a = (k * Math.PI) / 5 - Math.PI / 2;
    if (k === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

let boardCache: HTMLCanvasElement | null = null;
function boardImage(): HTMLCanvasElement {
  if (boardCache) return boardCache;
  const c = document.createElement('canvas');
  c.width = CS * 15 * 2;
  c.height = CS * 15 * 2;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  const S = CS * 15;
  rrect(g, 0, 0, S, S, 16, '#0b1024', '#eab308', 2);
  // bases with ornamental inner trim
  BASE_ORIGIN.forEach(([bc, br], p) => {
    const grd = g.createLinearGradient(bc * CS, br * CS, (bc + 6) * CS, (br + 6) * CS);
    grd.addColorStop(0, COLORS[p]!);
    grd.addColorStop(1, DARK[p]!);
    rrect(g, bc * CS + 3, br * CS + 3, CS * 6 - 6, CS * 6 - 6, 14, grd, 'rgba(255,255,255,0.28)', 1.2);
    rrect(g, bc * CS + CS - 4, br * CS + CS - 4, CS * 4 + 8, CS * 4 + 8, 12, 'rgba(11,16,36,0.88)', 'rgba(253,224,71,0.22)', 1);
    for (const [sc, sr] of BASE_SPOTS) {
      g.beginPath();
      g.arc((bc + sc - 0.5) * CS + CS / 2, (br + sr - 0.5) * CS + CS / 2, CS * 0.42, 0, Math.PI * 2);
      g.strokeStyle = COLORS[p]!;
      g.lineWidth = 2;
      g.stroke();
    }
  });
  // track cells
  const cell = (cc: number, rr: number, fill: string) => {
    rrect(g, cc * CS + 1.5, rr * CS + 1.5, CS - 3, CS - 3, 5, fill, 'rgba(148,163,184,0.25)', 1);
  };
  LUDO_TRACK.forEach(([cc, rr], i) => {
    const owner = LUDO_START.indexOf(i);
    cell(cc, rr, owner >= 0 ? COLORS[owner]! : '#1e293b');
    if (LUDO_SAFE.includes(i)) star(g, cc * CS + CS / 2, rr * CS + CS / 2, CS * 0.32, owner >= 0 ? '#0b1024' : '#facc15');
  });
  LUDO_HOME_COLUMN.forEach((col, p) => {
    for (const [cc, rr] of col) cell(cc, rr, DARK[p]!);
  });
  // centre
  const cx = 7.5 * CS;
  const cy = 7.5 * CS;
  const tri = (p: number, ax: number, ay: number, bx: number, by: number) => {
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.lineTo(cx, cy);
    g.closePath();
    g.fillStyle = COLORS[p]!;
    g.fill();
  };
  tri(0, 6 * CS, 6 * CS, 6 * CS, 9 * CS);
  tri(1, 6 * CS, 6 * CS, 9 * CS, 6 * CS);
  tri(2, 9 * CS, 6 * CS, 9 * CS, 9 * CS);
  tri(3, 6 * CS, 9 * CS, 9 * CS, 9 * CS);
  g.beginPath();
  g.arc(cx, cy, CS * 0.45, 0, Math.PI * 2);
  g.fillStyle = '#0b1024';
  g.fill();
  star(g, cx, cy, CS * 0.32, '#facc15');
  boardCache = c;
  return c;
}

export function create(art:Art){
  const client: TickClientGame<LudoRaceConfig, LudoRaceSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle',[330,415,494,659],.108,.05,1730),
    def: LUDO_RACE,
    backdrop: '#060a1a',
    initUi: (sim) => ({ disp: sim.tokens.map((t) => [...t]), stepAt: 0, rollSeen: 0, rollAt: 0, gameKey: 0, resultAt: 0, homeAt: -1e9 }),
    pointerDown: (sim, p) => {
      if (sim.turn !== 0) return null;
      if (sim.phase === 'roll' && (hit(BTN_ROLL, p.x, p.y) || hit({ x: DIE.x, y: DIE.y, w: DIE.s, h: DIE.s }, p.x, p.y))) return [0];
      if (sim.phase !== 'move') return null;
      const opts = sim.movable(0, sim.die);
      let best = -1;
      let bestD = 24 * 24;
      for (const k of opts) {
        const [cc, rr] = cellOf(0, k, sim.tokens[0]![k]!);
        const dx = p.x - px(cc);
        const dy = p.y - py(rr);
        if (dx * dx + dy * dy < bestD) {
          bestD = dx * dx + dy * dy;
          best = k;
        }
      }
      return best >= 0 ? [1, best] : null;
    },
    keyDown: (sim, key) => {
      if (sim.turn !== 0) return null;
      if ((key === ' ' || key === 'Enter') && sim.phase === 'roll') return [0];
      if (key >= '1' && key <= '4' && sim.phase === 'move') {
        const k = Number(key) - 1;
        return sim.movable(0, sim.die).includes(k) ? [1, k] : null;
      }
      return null;
    },
    captureKeys: [' ', 'Enter'],
    hud: (sim) => [
      { label: 'Home', value: sim.tokensHome, tone: 'accent' },
      { label: 'Captures', value: sim.captures, tone: 'good' },
      { label: 'Wins', value: sim.wins },
    ],
    onFx: (fx, api, _sim, ui) => {
      if (fx.kind === 'roll') api.gameSfx?.('diceRoll', { pitchShift: fx.v === 6 ? 1.12 : 1 });
      else if (fx.kind === 'move') api.gameSfx?.('tokenStep', { pitchShift: fx.x === 0 ? 1.05 : 0.9 });
      else if (fx.kind === 'capture') {
        const [cc, rr] = LUDO_TRACK[fx.v ?? 0]!;
        if (fx.x === 0) {
          api.gameSfx?.('tokenCapture');
          api.burst(px(cc), py(rr), COLORS[fx.y ?? 1]!, 22, 200);
          api.pop(px(cc), py(rr) - 18, '+60', '#fde68a', 18);
        } else if (fx.y === 0) {
          api.gameSfx?.('tokenCapture', { pitchShift: 0.75 });
          api.shake(5);
          api.burst(px(cc), py(rr), COLORS[0]!, 18, 160);
        } else api.gameSfx?.('tokenCapture', { volumeScale: 0.7 });
      } else if (fx.kind === 'home') {
        ui.homeAt = performance.now();
        if (fx.x === 0) {
          api.gameSfx?.('homeEntry');
          api.pop(px(7), py(7) - 20, '+100', '#a5f3fc', 20);
        } else api.gameSfx?.('safeZone');
      } else if (fx.kind === 'win') {
        api.gameSfx?.('homeEntry', { pitchShift: 1.15 });
        api.burst(px(7), py(7), '#fde047', 40, 260);
      } else if (fx.kind === 'loss') api.sfx('lose');
      else if (fx.kind === 'nomove') api.sfx('bad');
      else if (fx.kind === 'newgame') api.gameSfx?.('diceRoll');
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#310a4288','#150122dd');
      sprite(g,art.hero,190,36,66,66,.056*Math.sin(seconds*4));
      sprite(g,art.prop,116,26,38,38,.09*Math.cos(seconds*3));

      label(g, 'LUDO', 18, 28, 21, '#e0e7ff', 'left', 900);
      const turnText = sim.phase === 'result' ? 'Game over' : sim.turn === 0 ? 'Your turn' : `${NAMES[sim.turn]} is playing`;
      label(g, `Game ${sim.gameIndex + 1} · ${turnText}`, 18, 54, 13, sim.turn === 0 ? COLORS[0]! : '#94a3b8', 'left', 700);
      // player chips
      for (let p = 0; p < 4; p += 1) {
        const x = 230 + p * 62;
        const home = sim.tokens[p]!.filter((t) => t === LUDO_HOME).length;
        rrect(g, x, 16, 56, 44, 10, sim.turn === p ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.7)', sim.turn === p ? COLORS[p] : 'rgba(148,163,184,0.25)', sim.turn === p ? 2 : 1);
        label(g, NAMES[p]!, x + 28, 29, 11, COLORS[p]!, 'center', 800);
        label(g, `${home}/${sim.tokens[p]!.length}`, x + 28, 47, 13, '#e2e8f0', 'center', 800);
      }

      rrect(g, BX - 8, BY - 8, CS * 15 + 16, CS * 15 + 16, 18, '#3b1c0c', '#eab308', 2);
      g.drawImage(boardImage(), BX, BY, CS * 15, CS * 15);
      const homeAge = now - ui.homeAt;
      if (homeAge >= 0 && homeAge < 480) {
        const hp = homeAge / 480;
        circle(g, BX + CS * 7.5, BY + CS * 7.5, 14 + hp * 38, undefined, `rgba(253,224,71,${(1 - hp) * 0.85})`, 2.5);
      }

      // animate displayed progress one square at a time
      if (ui.gameKey !== sim.gameIndex || ui.disp.length !== sim.tokens.length || ui.disp[0]!.length !== sim.tokens[0]!.length) {
        ui.gameKey = sim.gameIndex;
        ui.disp = sim.tokens.map((t) => [...t]);
      }
      if (now - ui.stepAt >= STEP_MS) {
        ui.stepAt = now;
        sim.tokens.forEach((t, p) =>
          t.forEach((v, k) => {
            const d = ui.disp[p]![k]!;
            if (v < d) ui.disp[p]![k] = v;
            else if (v > d) ui.disp[p]![k] = d < 0 ? 0 : d + 1;
          }),
        );
      }

      // destination hints for your movable tokens
      const yourMove = sim.turn === 0 && sim.phase === 'move';
      const opts = yourMove ? sim.movable(0, sim.die) : [];
      for (const k of opts) {
        const [cc, rr] = cellOf(0, k, sim.target(0, k, sim.die));
        circle(g, px(cc), py(rr), CS * 0.4, 'rgba(34,211,238,0.18)', 'rgba(34,211,238,0.8)', 2);
      }

      // tokens (stack offsets)
      const seen = new Map<string, number>();
      for (let p = 3; p >= 0; p -= 1) {
        sim.tokens[p]!.forEach((_, k) => {
          const d = ui.disp[p]![k]!;
          const [cc, rr] = cellOf(p, k, d);
          const key = `${cc.toFixed(2)},${rr.toFixed(2)}`;
          const n = seen.get(key) ?? 0;
          seen.set(key, n + 1);
          const off = n * 4;
          const stepping = d !== sim.tokens[p]![k]!;
          const hop = stepping ? Math.abs(Math.sin(((now - ui.stepAt) / STEP_MS) * Math.PI)) * 5 : 0;
          token(g, px(cc) + off, py(rr) - off - hop, p, p === 0 ? String(k + 1) : '', p === 0 && opts.includes(k), now);
        });
      }

      // dice
      if (sim.rollSeq !== ui.rollSeen) {
        ui.rollSeen = sim.rollSeq;
        ui.rollAt = now;
      }
      const rolling = now - ui.rollAt < 360;
      const tilt = rolling ? Math.sin(now / 30) * 0.25 : 0;
      g.save();
      g.translate(DIE.x + DIE.s / 2, DIE.y + DIE.s / 2);
      g.rotate(tilt);
      rrect(g, -DIE.s / 2, -DIE.s / 2, DIE.s, DIE.s, 14, '#f8fafc', COLORS[sim.turn]!, 4);
      const shown = rolling ? 1 + Math.floor(Math.random() * 6) : sim.die;
      if (shown > 0) pips(g, -DIE.s / 2, -DIE.s / 2, DIE.s, shown, '#0f172a');
      else label(g, '?', 0, 2, 28, '#94a3b8', 'center', 900);
      g.restore();
      const canRoll = sim.turn === 0 && sim.phase === 'roll';
      button(g, BTN_ROLL, canRoll ? '🎲 ROLL' : yourMove ? 'Pick a token' : 'Wait…', COLORS[0]!, { active: canRoll, disabled: !canRoll && !yourMove, size: 18 });
      label(g, '2 per square · capture 60', 20, 582, 11, 'rgba(203,213,225,0.75)', 'left', 600);
      label(g, 'token home 100 · win 400', 20, 600, 11, 'rgba(203,213,225,0.75)', 'left', 600);
      label(g, '★ squares are safe', 20, 618, 11, 'rgba(250,204,21,0.85)', 'left', 600);

      if (sim.phase === 'result') {
        if (!ui.resultAt) ui.resultAt = now;
        const t = now - ui.resultAt;
        if (t > 300) {
          const win = sim.lastResultWin;
          banner(g, W / 2, BY + CS * 7.5, win ? 'YOU WIN THE RACE!' : `${NAMES[sim.winner]} wins`, win ? `+${sim.lastGain} bonus · next game…` : 'your progress is banked · next game…', win ? '#fde047' : COLORS[sim.winner] ?? '#f87171', clamp01((t - 300) / 250), 360);
        }
      } else ui.resultAt = 0;
    },
  };

  return function LudoRaceGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
