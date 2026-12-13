import { CHECKERS_DUEL, type CheckersDuelConfig, type CheckersDuelSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { backdrop, banner, clamp01, easeInOut, statChip, thinkingDots, woodPanel } from './board-kit';

const W = 480;
const H = 640;
const SQ = 54;
const BX = (W - SQ * 8) / 2;
const BY = 128;
const HOP_MS = 210;

interface Anim {
  seq: number;
  start: number;
  /** Points the moving piece passes through (square indices). */
  pts: number[];
  piece: number;
  caps: number[];
  capVals: number[];
  to: number;
}

interface Ui {
  sel: number;
  cursor: number;
  down: number;
  anim: Anim | null;
  seenSeq: number;
  resultAt: number;
  resultKey: number;
}

const sqX = (sq: number) => BX + (sq & 7) * SQ + SQ / 2;
const sqY = (sq: number) => BY + (sq >> 3) * SQ + SQ / 2;
const sqAt = (x: number, y: number) => {
  const c = Math.floor((x - BX) / SQ);
  const r = Math.floor((y - BY) / SQ);
  return r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1;
};

function crown(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - s, y + s * 0.55);
  g.lineTo(x - s, y - s * 0.35);
  g.lineTo(x - s * 0.5, y + s * 0.1);
  g.lineTo(x, y - s * 0.6);
  g.lineTo(x + s * 0.5, y + s * 0.1);
  g.lineTo(x + s, y - s * 0.35);
  g.lineTo(x + s, y + s * 0.55);
  g.closePath();
  g.fill();
}

function piece(g: CanvasRenderingContext2D, x: number, y: number, p: number, alpha = 1, lift = 0): void {
  const r = SQ * 0.38;
  g.globalAlpha = alpha;
  circle(g, x + 2, y + 4 + lift, r, 'rgba(0,0,0,0.35)');
  const yy = y - lift;
  const mine = p > 0;
  const grd = g.createRadialGradient(x - r * 0.35, yy - r * 0.4, r * 0.1, x, yy, r);
  if (mine) {
    grd.addColorStop(0, '#fffbeb');
    grd.addColorStop(1, '#d6c4a0');
  } else {
    grd.addColorStop(0, '#f87171');
    grd.addColorStop(1, '#7f1d1d');
  }
  circle(g, x, yy, r, grd, mine ? '#a8875a' : '#450a0a', 2);
  circle(g, x, yy, r * 0.72, undefined, mine ? 'rgba(146,110,60,0.55)' : 'rgba(69,10,10,0.6)', 2);
  circle(g, x, yy, r * 0.45, undefined, mine ? 'rgba(146,110,60,0.35)' : 'rgba(69,10,10,0.4)', 1.5);
  if (Math.abs(p) === 2) crown(g, x, yy + 1, r * 0.42, mine ? '#d97706' : '#fde68a');
  g.globalAlpha = 1;
}

function pickSquare(sim: CheckersDuelSim, ui: Ui, sq: number): [number, number, number] | null {
  if (sim.phase !== 'you' || sq < 0) return null;
  ui.cursor = sq;
  const movable = sim.movableSquares();
  if (sim.chain >= 0) ui.sel = sim.chain;
  if (ui.sel >= 0 && sim.targetsFrom(ui.sel).includes(sq)) {
    const from = ui.sel;
    return [0, from, sq];
  }
  if (movable.includes(sq)) ui.sel = sq;
  else if (sim.chain < 0) ui.sel = -1;
  return null;
}

const client: TickClientGame<CheckersDuelConfig, CheckersDuelSim, Ui> = {
  def: CHECKERS_DUEL,
  backdrop: '#140c06',
  initUi: () => ({ sel: -1, cursor: 44, down: -1, anim: null, seenSeq: 0, resultAt: 0, resultKey: -1 }),
  pointerDown: (sim, p, ui) => {
    ui.down = sqAt(p.x, p.y);
    return pickSquare(sim, ui, ui.down);
  },
  keyDown: (sim, key, ui) => {
    let r = ui.cursor >> 3;
    let c = ui.cursor & 7;
    if (key === 'ArrowLeft') c = Math.max(0, c - 1);
    else if (key === 'ArrowRight') c = Math.min(7, c + 1);
    else if (key === 'ArrowUp') r = Math.max(0, r - 1);
    else if (key === 'ArrowDown') r = Math.min(7, r + 1);
    else if (key === ' ' || key === 'Enter') return pickSquare(sim, ui, ui.cursor);
    else if (key === 'Escape' && sim.chain < 0) ui.sel = -1;
    ui.cursor = r * 8 + c;
    return null;
  },
  captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'],
  hud: (sim) => [
    { label: 'W-D-L', value: `${sim.wins}-${sim.draws}-${sim.losses}`, tone: 'accent' },
    { label: 'Pieces', value: `${sim.count(1)}:${sim.count(-1)}` },
  ],
  onFx: (fx, api, _sim, ui) => {
    const sq = fx.x ?? -1;
    const x = sq >= 0 ? sqX(sq) : W / 2;
    const y = sq >= 0 ? sqY(sq) : BY + SQ * 4;
    if (fx.kind === 'move') api.sfx(fx.v === 1 ? 'tap' : 'drop');
    else if (fx.kind === 'jump') api.sfx('hit');
    else if (fx.kind === 'capture') {
      api.burst(x, y, '#f87171', 14, 160);
      api.pop(x, y - 16, `+${fx.v}`, '#fde68a', 18);
      api.sfx('great');
    } else if (fx.kind === 'lost') {
      api.sfx('bad');
      api.shake(4);
    } else if (fx.kind === 'crown') {
      api.sfx('level');
      api.burst(x, y, '#fbbf24', 22, 200);
      api.pop(x, y - 18, `KING +${fx.v}`, '#fbbf24', 18);
    } else if (fx.kind === 'win') {
      api.sfx('win');
      api.burst(W / 2, BY + SQ * 4, '#fbbf24', 34, 260);
    } else if (fx.kind === 'loss') api.sfx('lose');
    else if (fx.kind === 'draw') api.sfx('good');
    else if (fx.kind === 'newgame') {
      api.sfx('whoosh');
      ui.sel = -1;
      ui.anim = null;
    }
  },
  draw: (g, sim, ui, now) => {
    backdrop(g, W, H, '#2a1709', '#0d0703', 'rgba(251,191,36,0.1)');
    label(g, 'CHECKERS DUEL', 20, 30, 24, '#fde68a', 'left', 900);
    label(g, `Game ${sim.gameIndex + 1} · ${sim.youStarted ? 'you start' : 'house starts'} · you are ivory`, 20, 56, 13, '#d6c4a0', 'left', 600);
    statChip(g, 20, 70, 'WINS', String(sim.wins), '#fde68a');
    statChip(g, 118, 70, 'DRAWS', String(sim.draws), '#d6c4a0');
    statChip(g, 216, 70, 'LOSSES', String(sim.losses), '#f87171');
    statChip(g, W - 20 - 92, 70, 'THIS GAME', `${sim.gamePoints >= 0 ? '+' : ''}${sim.gamePoints}`, sim.gamePoints >= 0 ? '#86efac' : '#fca5a5');

    // board
    woodPanel(g, BX - 14, BY - 14, SQ * 8 + 28, SQ * 8 + 28, 14, '#8a5a2b', '#4a2c12');
    for (let sq = 0; sq < 64; sq += 1) {
      const r = sq >> 3;
      const c = sq & 7;
      const dark = (r + c) % 2 === 1;
      const x = BX + c * SQ;
      const y = BY + r * SQ;
      const grd = g.createLinearGradient(x, y, x + SQ, y + SQ);
      if (dark) {
        grd.addColorStop(0, '#5b3a1e');
        grd.addColorStop(1, '#3f2712');
      } else {
        grd.addColorStop(0, '#e8c99a');
        grd.addColorStop(1, '#d4ad74');
      }
      g.fillStyle = grd;
      g.fillRect(x, y, SQ, SQ);
    }
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 2;
    g.strokeRect(BX, BY, SQ * 8, SQ * 8);

    // animation bookkeeping
    const lm = sim.lastMove;
    if (lm && sim.moveSeq !== ui.seenSeq) {
      ui.seenSeq = sim.moveSeq;
      const to = lm.path[lm.path.length - 1]!;
      ui.anim = { seq: sim.moveSeq, start: now, pts: [lm.from, ...lm.path], piece: lm.piece, caps: lm.caps, capVals: lm.capVals, to };
    }
    const an = ui.anim;
    const hops = an ? an.pts.length - 1 : 0;
    const animT = an ? (now - an.start) / (HOP_MS * (an.piece > 0 ? 0.7 : 1)) : 0;
    const animating = !!an && animT < hops;

    // last move trail
    if (lm && sim.phase !== 'result') {
      g.fillStyle = 'rgba(250,204,21,0.18)';
      for (const s of [lm.from, ...lm.path]) g.fillRect(BX + (s & 7) * SQ, BY + (s >> 3) * SQ, SQ, SQ);
    }

    // highlights for your turn
    const yourTurn = sim.phase === 'you';
    const movable = yourTurn ? sim.movableSquares() : [];
    if (yourTurn && sim.chain >= 0) ui.sel = sim.chain;
    if (ui.sel >= 0 && !movable.includes(ui.sel)) ui.sel = -1;
    const pulse = 0.5 + 0.5 * Math.sin(now / 200);
    if (yourTurn && !animating) {
      for (const s of movable) {
        if (s === ui.sel) continue;
        circle(g, sqX(s), sqY(s), SQ * 0.45, undefined, sim.captureForced() ? `rgba(248,113,113,${0.5 + 0.4 * pulse})` : `rgba(134,239,172,${0.35 + 0.3 * pulse})`, 3);
      }
      if (ui.sel >= 0) {
        g.fillStyle = 'rgba(134,239,172,0.25)';
        g.fillRect(BX + (ui.sel & 7) * SQ, BY + (ui.sel >> 3) * SQ, SQ, SQ);
        for (const t of sim.targetsFrom(ui.sel)) {
          circle(g, sqX(t), sqY(t), SQ * 0.16 + pulse * 3, 'rgba(134,239,172,0.85)');
          circle(g, sqX(t), sqY(t), SQ * 0.3, undefined, 'rgba(134,239,172,0.5)', 2);
        }
      }
    }

    // pieces
    for (let sq = 0; sq < 64; sq += 1) {
      const p = sim.board[sq]!;
      if (!p) continue;
      if (animating && an && sq === an.to) continue;
      const lifted = yourTurn && sq === ui.sel ? 4 + pulse * 2 : 0;
      piece(g, sqX(sq), sqY(sq), p, 1, lifted);
    }
    if (animating && an) {
      // captured pieces fade once the mover passes them
      an.caps.forEach((s, i) => {
        const fade = clamp01(1 - (animT - i - 0.5) * 2);
        if (fade > 0) piece(g, sqX(s), sqY(s), an.capVals[i]!, fade);
      });
      const k = Math.min(hops - 1, Math.floor(animT));
      const f = easeInOut(clamp01(animT - k));
      const a = an.pts[k]!;
      const b = an.pts[k + 1]!;
      const hop = an.caps.length > 0 ? Math.sin(f * Math.PI) * 18 : Math.sin(f * Math.PI) * 6;
      piece(g, sqX(a) + (sqX(b) - sqX(a)) * f, sqY(a) + (sqY(b) - sqY(a)) * f, an.piece, 1, hop);
    }

    // keyboard cursor
    if (yourTurn) {
      rrect(g, BX + (ui.cursor & 7) * SQ + 2, BY + (ui.cursor >> 3) * SQ + 2, SQ - 4, SQ - 4, 6, undefined, 'rgba(253,230,138,0.55)', 2);
    }

    // result
    if (sim.phase === 'result') {
      const key = sim.wins * 10000 + sim.draws * 100 + sim.losses;
      if (ui.resultKey !== key) {
        ui.resultKey = key;
        ui.resultAt = now;
      }
      const t = now - ui.resultAt;
      if (t > 600) {
        const res = sim.lastResult;
        const title = res === 'win' ? 'YOU WIN!' : res === 'draw' ? 'DRAW' : 'HOUSE WINS';
        const color = res === 'win' ? '#fde68a' : res === 'draw' ? '#d6c4a0' : '#f87171';
        banner(g, W / 2, BY + SQ * 4, title, `+${sim.lastGain} result points · next game…`, color, clamp01((t - 600) / 250), 330);
      }
    }

    // footer
    const fy = BY + SQ * 8 + 38;
    if (yourTurn) {
      const msg = sim.chain >= 0 ? 'Keep jumping!' : sim.captureForced() ? 'Capture available — you must jump' : ui.sel >= 0 ? 'Tap a green dot to move' : 'Your move — tap a piece';
      label(g, msg, W / 2, fy, 16, sim.captureForced() ? '#fca5a5' : '#bbf7d0', 'center', 800);
    } else if (sim.phase === 'house') {
      label(g, 'House is thinking', W / 2 - 12, fy, 16, '#fecaca', 'center', 800);
      thinkingDots(g, W / 2 + 74, fy + 1, now, '#f87171');
    } else label(g, 'Get ready for the next game', W / 2, fy, 16, '#e7d7bd', 'center', 800);
    label(g, 'Capture +40 · King +80 · Crown +60 · losses subtract · Win +1000', W / 2, fy + 26, 12, 'rgba(231,215,189,0.7)', 'center', 600);
  },
};

export default function CheckersDuelGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
