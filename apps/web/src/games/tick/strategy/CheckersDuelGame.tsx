import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, moon as artMoon } from '../../kit/scenery';
import { CHECKERS_DUEL, type CheckersDuelConfig, type CheckersDuelSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { banner, clamp01, easeInOut, statChip, thinkingDots, woodPanel } from './board-kit';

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

interface RingFx {
  x: number;
  y: number;
  start: number;
  until: number;
  color: string;
}


interface Ui {
  sel: number;
  cursor: number;
  down: number;
  anim: Anim | null;
  seenSeq: number;
  resultAt: number;
  resultKey: number;
  rings: RingFx[];
}

const sqX = (sq: number) => BX + (sq & 7) * SQ + SQ / 2;
const sqY = (sq: number) => BY + (sq >> 3) * SQ + SQ / 2;
const sqAt = (x: number, y: number) => {
  const c = Math.floor((x - BX) / SQ);
  const r = Math.floor((y - BY) / SQ);
  return r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1;
};

let boardCache: HTMLCanvasElement | null = null;

function getBoardTexture(): HTMLCanvasElement {
  if (boardCache) return boardCache;
  const pad = 14;
  const c = document.createElement('canvas');
  c.width = (SQ * 8 + pad * 2) * 2;
  c.height = (SQ * 8 + pad * 2) * 2;
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(2, 2);

  woodPanel(g, 0, 0, SQ * 8 + pad * 2, SQ * 8 + pad * 2, 14, '#8a5a2b', '#4a2c12');
  rrect(g, pad - 3, pad - 3, SQ * 8 + 6, SQ * 8 + 6, 4, '#241409', '#b88b4a', 1);

  for (let sq = 0; sq < 64; sq += 1) {
    const r = sq >> 3;
    const cCol = sq & 7;
    const dark = (r + cCol) % 2 === 1;
    const x = pad + cCol * SQ;
    const y = pad + r * SQ;
    const grd = g.createLinearGradient(x, y, x + SQ, y + SQ);
    if (dark) {
      grd.addColorStop(0, '#5e3c1f');
      grd.addColorStop(1, '#3d2511');
    } else {
      grd.addColorStop(0, '#edd09f');
      grd.addColorStop(1, '#d3ab70');
    }
    g.fillStyle = grd;
    g.fillRect(x, y, SQ, SQ);

    // Subtle procedural wood grain streaks.
    g.fillStyle = dark ? 'rgba(18, 9, 3, 0.16)' : 'rgba(138, 92, 42, 0.08)';
    for (let i = 0; i < 3; i += 1) {
      g.fillRect(x + 2, y + 8 + ((sq * 11 + i * 14) % (SQ - 12)), SQ - 4, 1.2);
    }
  }
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 2;
  g.strokeRect(pad, pad, SQ * 8, SQ * 8);

  boardCache = c;
  return c;
}

function crown(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, stroke: string): void {
  g.fillStyle = color;
  g.strokeStyle = stroke;
  g.lineWidth = 1.2;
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
  g.stroke();
}

export function create(art:Art){
  function piece(g: CanvasRenderingContext2D, x: number, y: number, p: number, alpha = 1, lift = 0): void {
    const r = SQ * 0.39;
    g.save();
    g.globalAlpha = alpha;
    circle(g, x + 2, y + 5 + lift * 0.5, r, 'rgba(0,0,0,0.38)');
    const yy = y - lift;
    const mine = p > 0;

    const dark=mine?'#b47a47':'#6c0822';
    const light=mine?'#fff8d1':'#f25160';
    circle(g,x,yy+4,r,dark);
    artMoon(g,x,yy,r,light,dark);
    g.save();
    g.translate(x,yy);
    for(let n=0;n<16;n++){
      g.rotate(Math.PI/8);
      artPath(g,'M0 -19 2 -14 0 -11 -2 -14Z',light,0,0,r/20);
    }
    g.restore();
    circle(g,x,yy,r*.55,undefined,light,1);
    // Glossy top-left rim highlight.
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(x, yy, r * 0.84, Math.PI * 1.1, Math.PI * 1.65);
    g.stroke();

    if(!mine)sprite(g,art.prop,x,yy,r*2.17,r*2.17,0,.68);
    if (Math.abs(p) === 2) {
      crown(g, x, yy + 1, r * 0.44, mine ? '#f59e0b' : '#fde68a', mine ? '#78350f' : '#7f1d1d');
    } else if (!mine) {
      // Non-color center pip for crimson pieces for colorblind clarity.
      circle(g, x, yy, r * 0.14, 'rgba(254,202,202,0.45)');
    }
    g.restore();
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
    environment: art.world.src,
    cue: note('triangle',[131,196,261],.099,.052,1800),
    def: CHECKERS_DUEL,
    backdrop: '#140c06',
    initUi: () => ({ sel: -1, cursor: 44, down: -1, anim: null, seenSeq: 0, resultAt: 0, resultKey: -1, rings: [] }),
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
      const pan = (x / W) * 2 - 1;
      if (fx.kind === 'move') api.gameSfx?.(fx.v === 1 ? 'discSelect' : 'discSlide', { pan });
      else if (fx.kind === 'jump') api.gameSfx?.('jumpCapture', { pan });
      else if (fx.kind === 'capture') {
        api.burst(x, y, '#f87171', 14, 160);
        api.pop(x, y - 16, `+${fx.v}`, '#fde68a', 18);
        api.gameSfx?.('jumpCapture', { pan, pitchShift: 1.1 });
      } else if (fx.kind === 'lost') {
        api.gameSfx?.('discSlide', { pan, pitchShift: 0.7 });
        api.shake(4);
      } else if (fx.kind === 'crown') {
        const tNow = performance.now();
        ui.rings.push({ x, y, start: tNow, until: tNow + 520, color: '#fbbf24' });
        api.gameSfx?.('kingCrown', { pan });
        api.burst(x, y, '#fbbf24', 22, 200);
        api.pop(x, y - 18, `KING +${fx.v}`, '#fbbf24', 18);
      } else if (fx.kind === 'win') {
        api.gameSfx?.('kingCrown');
        api.burst(W / 2, BY + SQ * 4, '#fbbf24', 34, 260);
      } else if (fx.kind === 'loss') api.sfx('lose');
      else if (fx.kind === 'draw') api.gameSfx?.('discSlide');
      else if (fx.kind === 'newgame') {
        api.gameSfx?.('discSelect');
        ui.sel = -1;
        ui.anim = null;
      }
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#33180744','#180803bb');
      sprite(g,art.hero,416,34,86,68,.045*Math.cos(seconds*3));

      label(g, 'CHECKERS DUEL', 20, 30, 24, '#fde68a', 'left', 900);
      label(g, `Game ${sim.gameIndex + 1} · ${sim.youStarted ? 'you start' : 'house starts'} · you are ivory`, 20, 56, 13, '#d6c4a0', 'left', 600);
      statChip(g, 20, 70, 'WINS', String(sim.wins), '#fde68a');
      statChip(g, 118, 70, 'DRAWS', String(sim.draws), '#d6c4a0');
      statChip(g, 216, 70, 'LOSSES', String(sim.losses), '#f87171');
      statChip(g, W - 20 - 92, 70, 'THIS GAME', `${sim.gamePoints >= 0 ? '+' : ''}${sim.gamePoints}`, sim.gamePoints >= 0 ? '#86efac' : '#fca5a5');

      // cached board
      g.drawImage(getBoardTexture(), BX - 14, BY - 14, SQ * 8 + 28, SQ * 8 + 28);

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

      // expanding promotion / celebration rings
      for (let i = ui.rings.length - 1; i >= 0; i -= 1) {
        const ring = ui.rings[i]!;
        if (now >= ring.until) {
          ui.rings.splice(i, 1);
          continue;
        }
        const rt = (now - ring.start) / (ring.until - ring.start);
        g.save();
        g.globalAlpha = (1 - rt) * 0.9;
        circle(g, ring.x, ring.y, 14 + rt * 28, undefined, ring.color, 3);
        g.restore();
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

  return function CheckersDuelGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
