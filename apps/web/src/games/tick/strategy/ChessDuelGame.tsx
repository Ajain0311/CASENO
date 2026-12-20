import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath } from '../../kit/scenery';
import {
  CHESS_DUEL, chessFrom, chessPromo, chessTo,
  type ChessDuelConfig, type ChessDuelSim, type ChessLastMove,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { banner, button, clamp01, easeInOut, hit, thinkingDots } from './board-kit';

const W = CHESS_DUEL.meta.width;
const H = CHESS_DUEL.meta.height;
const SQ = 54;
const BX = (W - SQ * 8) / 2;
const BY = 114;
const BOARD = SQ * 8;
const MINT = '#9af3db';
const GOLD = '#efc97c';
const MIST = '#a7babe';
const FILES = 'abcdefgh';

type MoveInput = [number, number, number];

interface Promotion {
  from: number;
  to: number;
  choice: number;
}

interface CaptureFx {
  x: number;
  y: number;
  start: number;
  until: number;
  color: string;
}


interface Ui {
  selection: number;
  cursor: number;
  keyboard: boolean;
  promotion: Promotion | null;
  seenMove: number;
  moveAt: number;
  captures: CaptureFx[];
}

const PROMOTIONS = ['Queen', 'Rook', 'Bishop', 'Knight'].map((name, index) => ({
  name, x: BX + index * 110, y: 588, w: 102, h: 49,
}));

// Geometric Staunton-inspired silhouettes drawn as filled paths for consistent legibility on touch devices.
const SHAPES = [
  'M8 36L9 31L14 28L16 20C11 15 14 7 20 7C26 7 29 15 24 20L26 28L31 31L32 36Z',
  'M7 36L9 30L15 28L18 22L9 25L5 19L16 9L17 4L22 8C31 10 35 19 30 29L33 36Z',
  'M7 36L9 31L15 27L17 23C6 20 12 11 20 5C24 8 27 11 29 15L23 15L17 21L20 24L27 18L30 16C31 21 28 25 23 25L25 28L31 31L33 36Z',
  'M7 36L9 31L14 28L15 17L8 13L8 6L14 6L14 11L17 11L17 6L23 6L23 11L26 11L26 6L32 6L32 13L25 17L26 28L31 31L33 36Z',
  'M7 36L9 31L14 27L6 10L15 16L20 5L25 16L34 10L26 27L31 31L33 36Z',
  'M7 36L9 31L15 27L10 18L10 14L17 14L17 9L13 9L13 5L17 5L17 2L23 2L23 5L27 5L27 9L23 9L23 14L30 14L30 18L25 27L31 31L33 36Z',
];

const pieceSprites = new Map<number, HTMLCanvasElement>();
let boardCache: HTMLCanvasElement | null = null;
const left = (sq: number) => BX + (sq & 7) * SQ;
const top = (sq: number) => BY + (sq >> 3) * SQ;
const centerX = (sq: number) => left(sq) + SQ / 2;
const centerY = (sq: number) => top(sq) + SQ / 2;

function getBoardTexture(): HTMLCanvasElement {
  if (boardCache) return boardCache;
  const pad = 14;
  const c = document.createElement('canvas');
  c.width = (BOARD + pad * 2) * 2;
  c.height = (BOARD + pad * 2) * 2;
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(2, 2);

  // Polished outer mahogany/walnut frame with bevel.
  const frameGrad = g.createLinearGradient(0, 0, 0, BOARD + pad * 2);
  frameGrad.addColorStop(0, '#5a3822');
  frameGrad.addColorStop(0.5, '#3b2416');
  frameGrad.addColorStop(1, '#26160c');
  rrect(g, 0, 0, BOARD + pad * 2, BOARD + pad * 2, 13, frameGrad, '#b69156', 1.6);

  // Recessed brass inner trim.
  rrect(g, pad - 3, pad - 3, BOARD + 6, BOARD + 6, 4, '#1c1008', '#c8a66a', 1);

  for (let sq = 0; sq < 64; sq += 1) {
    const row = sq >> 3;
    const col = sq & 7;
    const pale = (row + col) % 2 === 0;
    const x = pad + col * SQ;
    const y = pad + row * SQ;

    const sqGrad = g.createLinearGradient(x, y, x + SQ, y + SQ);
    if (pale) {
      sqGrad.addColorStop(0, '#f2e1be');
      sqGrad.addColorStop(1, '#dcc191');
    } else {
      sqGrad.addColorStop(0, '#784e32');
      sqGrad.addColorStop(1, '#583721');
    }
    g.fillStyle = sqGrad;
    g.fillRect(x, y, SQ, SQ);

    // Subtle procedural wood grain lines.
    g.fillStyle = pale ? 'rgba(138, 96, 52, 0.08)' : 'rgba(20, 10, 4, 0.14)';
    for (let i = 0; i < 4; i += 1) {
      const gy = y + 7 + ((sq * 13 + i * 11) % (SQ - 10));
      g.fillRect(x + 2, gy, SQ - 4, 1.2);
    }

    const coord = pale ? '#5c3c24' : '#ead5ae';
    if (col === 0) label(g, String(8 - row), x + 4, y + 7, 10, coord, 'left', 850);
    if (row === 7) label(g, FILES[col]!, x + SQ - 4, y + SQ - 7, 10, coord, 'right', 850);
  }

  // Subtle top-left directional lighting & inner shadow.
  const sheen = g.createLinearGradient(pad, pad, pad + BOARD, pad + BOARD);
  sheen.addColorStop(0, 'rgba(255,248,225,0.08)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  g.fillStyle = sheen;
  g.fillRect(pad, pad, BOARD, BOARD);

  boardCache = c;
  return c;
}

function squareAt(x: number, y: number): number {
  if (x < BX || y < BY || x >= BX + BOARD || y >= BY + BOARD) return -1;
  return Math.floor((y - BY) / SQ) * 8 + Math.floor((x - BX) / SQ);
}

function piece(g: CanvasRenderingContext2D, x: number, y: number, value: number, elevated = false): void {
  // Pre-render the two sides' silhouettes at 2× so moves only composite the sprites.
  let sprite = pieceSprites.get(value);
  if (!sprite) {
    const shape = SHAPES[Math.abs(value) - 1];
    if (!shape) return;
    sprite = document.createElement('canvas');
    sprite.width = 96;
    sprite.height = 96;
    const ink = sprite.getContext('2d');
    if (!ink) return;
    const path = new Path2D(shape);
    const white = value > 0;
    ink.scale(2, 2);
    ink.translate(4, 6);
    ink.lineJoin = 'round';
    ink.lineWidth = 1.3;
    ink.shadowColor = 'rgba(0,0,0,0.52)';
    ink.shadowOffsetY = 3.5;
    ink.shadowBlur = 7;

    const gradient=ink.createLinearGradient(6,0,34,0);
    const tones=white?['#bd905d','#fffbe4','#d4bb8c','#fffde5']:['#131931','#44587c','#080e20','#657091'];
    tones.forEach((tone,i)=>gradient.addColorStop(i/3,tone));
    ink.fillStyle=gradient;
    ink.fill(path);
    ink.shadowBlur=0;
    ink.shadowOffsetY=0;
    ink.strokeStyle=white?'#60411f':'#8b9cca';
    ink.stroke(path);
    ink.save();
    ink.clip(path);
    artPath(ink,'M-2 8 40 20V24L0 14Z','#ffffff22');
    artPath(ink,'M0 34 40 28V34H0Z','#09081144');
    ink.restore();
    // Dimensional collar & base rings.
    ink.strokeStyle = white ? 'rgba(255,255,255,0.65)' : 'rgba(203,213,225,0.28)';
    ink.lineWidth = 0.9;
    ink.beginPath();
    ink.moveTo(13, 28);
    ink.lineTo(27, 28);
    ink.stroke();
    ink.strokeStyle = white ? '#8a6545' : '#64748b';
    ink.lineWidth = 1.1;
    ink.beginPath();
    ink.moveTo(10, 33);
    ink.lineTo(30, 33);
    ink.stroke();
    pieceSprites.set(value, sprite);
  }
  if (elevated) {
    circle(g, x + 2, y + 14, 15, 'rgba(0,0,0,0.32)');
    g.drawImage(sprite, x - 25, y - 29, 50, 50);
  } else {
    g.drawImage(sprite, x - 24, y - 24, 48, 48);
  }
}

function enterMove(ui: Ui, from: number, to: number, promotion = 0): MoveInput {
  ui.selection = -1;
  ui.promotion = null;
  return [promotion, from, to];
}

function selectSquare(sim: ChessDuelSim, ui: Ui, sq: number): MoveInput | null {
  if (sim.phase !== 'you' || sq < 0) return null;
  ui.cursor = sq;
  const move = sim.yourMoves.find((candidate) => chessFrom(candidate) === ui.selection && chessTo(candidate) === sq);
  if (move !== undefined) {
    if (chessPromo(move) === 0) return enterMove(ui, ui.selection, sq);
    ui.promotion = { from: ui.selection, to: sq, choice: 0 };
  } else {
    ui.selection = ui.selection !== sq && sim.yourMoves.some((candidate) => chessFrom(candidate) === sq) ? sq : -1;
  }
  return null;
}

function movePiece(g: CanvasRenderingContext2D, from: number, to: number, value: number, t: number): void {
  const x = centerX(from) + (centerX(to) - centerX(from)) * t;
  const y = centerY(from) + (centerY(to) - centerY(from)) * t;
  piece(g, x, y - 5 * Math.sin(Math.PI * t), value);
}

function drawMove(g: CanvasRenderingContext2D, move: ChessLastMove, t: number): void {
  movePiece(g, move.from, move.to, move.piece, t);
  if (move.rookFrom >= 0) movePiece(g, move.rookFrom, move.rookTo, Math.sign(move.piece) * 4, t);
}

export function create(art:Art){
  const client: TickClientGame<ChessDuelConfig, ChessDuelSim, Ui> = {
    environment: art.world.src,
    cue: note('sine',[220,277,330],.23,.066,1520),
    def: CHESS_DUEL,
    backdrop: '#101e23',
    initUi: () => ({ selection: -1, cursor: 52, keyboard: false, promotion: null, seenMove: 0, moveAt: -1000, captures: [] }),
    pointerDown: (sim, p, ui) => {
      ui.keyboard = false;
      if (ui.promotion) {
        const choice = PROMOTIONS.findIndex((option) => hit(option, p.x, p.y));
        if (choice >= 0) return enterMove(ui, ui.promotion.from, ui.promotion.to, choice);
        if (squareAt(p.x, p.y) >= 0) ui.promotion = null;
        return null;
      }
      return selectSquare(sim, ui, squareAt(p.x, p.y));
    },
    keyDown: (sim, key, ui) => {
      if (sim.phase !== 'you') return null;
      if (key === 'Escape') {
        ui.promotion = null;
        ui.selection = -1;
        return null;
      }
      if (ui.promotion) {
        const { from, to, choice } = ui.promotion;
        if (key === 'ArrowLeft') ui.promotion.choice = (choice + 3) % 4;
        if (key === 'ArrowRight') ui.promotion.choice = (choice + 1) % 4;
        if (key === 'Enter' || key === ' ') return enterMove(ui, from, to, choice);
        if (/^[1-4]$/.test(key)) return enterMove(ui, from, to, Number(key) - 1);
        return null;
      }
      const row = ui.cursor >> 3;
      const col = ui.cursor & 7;
      if (key === 'ArrowLeft') ui.cursor = row * 8 + Math.max(0, col - 1);
      else if (key === 'ArrowRight') ui.cursor = row * 8 + Math.min(7, col + 1);
      else if (key === 'ArrowUp') ui.cursor = Math.max(0, row - 1) * 8 + col;
      else if (key === 'ArrowDown') ui.cursor = Math.min(7, row + 1) * 8 + col;
      else if (key === 'Enter' || key === ' ') {
        ui.keyboard = true;
        return selectSquare(sim, ui, ui.cursor);
      } else return null;
      ui.keyboard = true;
      return null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'],
    hud: (sim) => [{ label: 'Won / drawn / lost', value: `${sim.wins} / ${sim.draws} / ${sim.losses}`, tone: 'accent' }],
    onFx: (fx, api, _sim, ui) => {
      const sq = fx.x ?? -1;
      const x = sq >= 0 ? centerX(sq) : W / 2;
      const y = sq >= 0 ? centerY(sq) : BY + BOARD / 2;
      const pan = (x / W) * 2 - 1;
      if (fx.kind === 'newgame') {
        ui.selection = -1;
        ui.promotion = null;
        ui.cursor = 52;
      } else if (fx.kind === 'move') {
        api.gameSfx?.(fx.v === 1 ? 'piecePlace' : 'pieceLift', { pan });
      } else if (fx.kind === 'castle') {
        api.gameSfx?.('pieceCapture', { pan });
      } else if (fx.kind === 'capture' || fx.kind === 'lost') {
        const won = fx.kind === 'capture';
        const color = won ? MINT : '#ffb3a9';
        const now = performance.now();
        ui.captures.push({ x, y, start: now, until: now + 380, color });
        api.gameSfx?.('pieceCapture', { pan, volumeScale: won ? 1 : 0.75 });
        api.burst(x, y, color, 12, 130);
        api.pop(x, y - 18, `${won ? '+' : '−'}${fx.v}`, color, 17);
      } else if (fx.kind === 'promote') {
        api.gameSfx?.('checkmate', { pan });
        api.burst(x, y, GOLD, 18, 160);
      } else if (fx.kind === 'check') {
        api.gameSfx?.('checkAlert');
      } else if (fx.kind === 'win') {
        api.gameSfx?.('checkmate');
        api.burst(x, y, GOLD, 28, 210);
      } else if (fx.kind === 'draw' || fx.kind === 'loss') {
        api.gameSfx?.(fx.kind === 'draw' ? 'piecePlace' : 'checkAlert');
      }
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#2a1a0c88','#140912cc');
      sprite(g,art.hero,W*.52,42,81,78,.035*Math.sin(seconds*2));
      sprite(g,art.prop,W*.67,43,72,69);

      label(g, 'Chess Duel', BX, 34, 29, '#fff0cd', 'left', 900);
      const move = Math.floor(sim.plies / 2) + 1;
      label(g, `Game ${sim.gameIndex + 1}  ·  Move ${move}`, BX, 67, 15, MIST, 'left', 700);
      const material = sim.materialBalance();
      label(g, 'MATERIAL', W - BX, 31, 11, MIST, 'right', 750);
      label(g, material > 0 ? `+${material}` : String(material), W - BX, 58, 25, material >= 0 ? MINT : '#ffb3a9', 'right', 850);

      g.drawImage(getBoardTexture(), BX - 14, BY - 14, BOARD + 28, BOARD + 28);
      const last = sim.lastMove;
      if (sim.moveSeq !== ui.seenMove) {
        ui.seenMove = sim.moveSeq;
        ui.moveAt = now;
      }
      const progress = clamp01((now - ui.moveAt) / 180);
      const animating = last !== null && progress < 1;
      const legalTargets = new Set<number>();
      for (const candidate of sim.yourMoves) {
        if (chessFrom(candidate) === ui.selection) legalTargets.add(chessTo(candidate));
      }

      for (let sq = 0; sq < 64; sq += 1) {
        const x = left(sq);
        const y = top(sq);
        const p = sim.b[sq]!;
        if (sq === ui.selection || sq === last?.from || sq === last?.to) {
          g.fillStyle = sq === ui.selection ? 'rgba(144,250,218,0.36)' : 'rgba(239,201,124,0.32)';
          g.fillRect(x, y, SQ, SQ);
        }
        if (sim.inCheck && p === sim.side * 6) {
          const pulse = 0.52 + Math.sin(now * 0.008) * 0.22;
          g.fillStyle = `rgba(220,62,48,${pulse})`;
          g.fillRect(x, y, SQ, SQ);
        }
        if (legalTargets.has(sq)) {
          if (p) circle(g, centerX(sq), centerY(sq), SQ * 0.43, undefined, MINT, 3);
          else circle(g, centerX(sq), centerY(sq), 6.5, 'rgba(18,52,48,0.85)', MINT, 2);
        }
        if (p && !(animating && (sq === last.to || sq === last.rookTo))) {
          piece(g, centerX(sq), centerY(sq), p, sq === ui.selection);
        }
        if (ui.keyboard && sim.phase === 'you' && !ui.promotion && sq === ui.cursor) {
          rrect(g, x + 2, y + 2, SQ - 4, SQ - 4, 4, undefined, '#fff4b1', 2.5);
        }
      }
      if (animating) drawMove(g, last, easeInOut(progress));

      // Capture disappearance shockwaves.
      for (let i = ui.captures.length - 1; i >= 0; i -= 1) {
        const cap = ui.captures[i]!;
        if (now >= cap.until) {
          ui.captures.splice(i, 1);
          continue;
        }
        const t = (now - cap.start) / (cap.until - cap.start);
        g.save();
        g.globalAlpha = (1 - t) * 0.85;
        circle(g, cap.x, cap.y, 10 + t * 22, undefined, cap.color, 2.5);
        g.restore();
      }

      if (sim.phase === 'result') {
        const result = sim.lastResult;
        const title = result === 'win' ? 'Checkmate. You win!' : result === 'draw' ? 'Draw' : 'Checkmate. Black wins.';
        const sub = result === 'draw' ? `${sim.resultReason} · +${sim.lastGain} points` : `+${sim.lastGain} result points`;
        banner(g, W / 2, BY + BOARD / 2, title, sub, result === 'loss' ? '#ffb3a9' : GOLD, 1, 370);
      }

      if (ui.promotion) {
        label(g, 'Promote your pawn', W / 2, 572, 17, GOLD, 'center', 850);
        PROMOTIONS.forEach((option, index) => {
          const selected = ui.promotion?.choice === index;
          button(g, option, option.name, MINT, { active: selected, size: 14 });
        });
      } else {
        const status = sim.phase === 'result'
          ? 'The next game starts shortly'
          : sim.phase === 'house'
            ? sim.inCheck ? 'Black is in check' : 'Black is thinking'
            : sim.inCheck ? 'Your king is in check' : 'Your move';
        label(g, status, W / 2, 585, 19, sim.inCheck && sim.phase === 'you' ? '#ffb3a9' : MINT, 'center', 850);
        if (sim.phase === 'house' && !sim.inCheck) thinkingDots(g, W / 2 + 105, 585, now, GOLD);
        const hint = sim.phase === 'you'
          ? ui.selection >= 0 ? 'Choose a marked square' : 'Select a white piece'
          : 'Checkmate +1,000  ·  Draw +300';
        label(g, hint, W / 2, 617, 15, MIST, 'center', 650);
      }
    },
  };

  return function ChessDuelGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
