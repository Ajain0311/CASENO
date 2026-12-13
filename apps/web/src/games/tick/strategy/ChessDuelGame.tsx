import {
  CHESS_DUEL, chessFrom, chessPromo, chessTo,
  type ChessDuelConfig, type ChessDuelSim, type ChessLastMove,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { backdrop, banner, button, clamp01, easeInOut, hit, thinkingDots } from './board-kit';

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

interface Ui {
  selection: number;
  cursor: number;
  keyboard: boolean;
  promotion: Promotion | null;
  seenMove: number;
  moveAt: number;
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
const left = (sq: number) => BX + (sq & 7) * SQ;
const top = (sq: number) => BY + (sq >> 3) * SQ;
const centerX = (sq: number) => left(sq) + SQ / 2;
const centerY = (sq: number) => top(sq) + SQ / 2;

function squareAt(x: number, y: number): number {
  if (x < BX || y < BY || x >= BX + BOARD || y >= BY + BOARD) return -1;
  return Math.floor((y - BY) / SQ) * 8 + Math.floor((x - BX) / SQ);
}

function piece(g: CanvasRenderingContext2D, x: number, y: number, value: number): void {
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
    ink.lineWidth = 1.25;
    ink.shadowColor = 'rgba(0,0,0,0.55)';
    ink.shadowOffsetY = 4;
    ink.shadowBlur = 8;
    const gradient = ink.createLinearGradient(0, 0, 0, 36);
    gradient.addColorStop(0, white ? '#fff7df' : '#343739');
    gradient.addColorStop(1, white ? '#c9a977' : '#0a171b');
    ink.fillStyle = gradient;
    ink.strokeStyle = white ? '#53402c' : '#90a3ab';
    ink.fill(path);
    ink.shadowBlur = 0;
    ink.shadowOffsetY = 0;
    ink.stroke(path);
    ink.strokeStyle = white ? '#8a6545' : '#60757d';
    ink.beginPath();
    ink.moveTo(12, 31);
    ink.lineTo(28, 31);
    ink.stroke();
    pieceSprites.set(value, sprite);
  }
  g.drawImage(sprite, x - 24, y - 24, 48, 48);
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

const client: TickClientGame<ChessDuelConfig, ChessDuelSim, Ui> = {
  def: CHESS_DUEL,
  backdrop: '#101e23',
  initUi: () => ({ selection: -1, cursor: 52, keyboard: false, promotion: null, seenMove: 0, moveAt: -1000 }),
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
    if (fx.kind === 'newgame') {
      ui.selection = -1;
      ui.promotion = null;
      ui.cursor = 52;
    } else if (fx.kind === 'move') {
      api.sfx(fx.v === 1 ? 'tap' : 'drop');
    } else if (fx.kind === 'castle') {
      api.sfx('whoosh');
    } else if (fx.kind === 'capture' || fx.kind === 'lost') {
      const won = fx.kind === 'capture';
      const color = won ? MINT : '#ffb3a9';
      api.sfx(won ? 'great' : 'bad');
      api.burst(x, y, color, 12, 130);
      api.pop(x, y - 18, `${won ? '+' : '−'}${fx.v}`, color, 17);
    } else if (fx.kind === 'promote') {
      api.sfx('level');
      api.burst(x, y, GOLD, 18, 160);
    } else if (fx.kind === 'check') {
      api.sfx('tick');
    } else if (fx.kind === 'win') {
      api.sfx('win');
      api.burst(x, y, GOLD, 28, 210);
    } else if (fx.kind === 'draw' || fx.kind === 'loss') {
      api.sfx(fx.kind === 'draw' ? 'good' : 'lose');
    }
  },
  draw: (g, sim, ui, now) => {
    backdrop(g, W, H, '#243c42', '#101a1f', 'rgba(124,227,190,0.14)');
    label(g, 'Chess Duel', BX, 34, 29, '#fff0cd', 'left', 900);
    const move = Math.floor(sim.plies / 2) + 1;
    label(g, `Game ${sim.gameIndex + 1}  ·  Move ${move}`, BX, 67, 15, MIST, 'left', 700);
    const material = sim.materialBalance();
    label(g, 'MATERIAL', W - BX, 31, 11, MIST, 'right', 750);
    label(g, material > 0 ? `+${material}` : String(material), W - BX, 58, 25, material >= 0 ? MINT : '#ffb3a9', 'right', 850);

    rrect(g, BX - 9, BY - 9, BOARD + 18, BOARD + 18, 11, '#0c171b', '#a58f62', 1.4);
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
      const row = sq >> 3;
      const col = sq & 7;
      const pale = (row + col) % 2 === 0;
      const x = left(sq);
      const y = top(sq);
      const p = sim.b[sq]!;
      g.fillStyle = pale ? '#cabb98' : '#476766';
      g.fillRect(x, y, SQ, SQ);
      if (sq === ui.selection || sq === last?.from || sq === last?.to) {
        g.fillStyle = sq === ui.selection ? 'rgba(144,250,218,0.48)' : 'rgba(239,201,124,0.44)';
        g.fillRect(x, y, SQ, SQ);
      }
      if (sim.inCheck && p === sim.side * 6) {
        g.fillStyle = 'rgba(216,74,60,0.66)';
        g.fillRect(x, y, SQ, SQ);
      }
      const coord = pale ? '#354e4f' : '#f1e4bd';
      if (col === 0) label(g, String(8 - row), x + 4, y + 7, 10, coord, 'left', 850);
      if (row === 7) label(g, FILES[col]!, x + SQ - 4, y + SQ - 7, 10, coord, 'right', 850);
      if (legalTargets.has(sq)) {
        if (p) circle(g, centerX(sq), centerY(sq), SQ * 0.43, undefined, MINT, 3);
        else circle(g, centerX(sq), centerY(sq), 6, '#163935', MINT, 2);
      }
      if (p && !(animating && (sq === last.to || sq === last.rookTo))) {
        piece(g, centerX(sq), centerY(sq), p);
      }
      if (ui.keyboard && sim.phase === 'you' && !ui.promotion && sq === ui.cursor) {
        rrect(g, x + 2, y + 2, SQ - 4, SQ - 4, 4, undefined, '#fff4b1', 2.5);
      }
    }
    if (animating) drawMove(g, last, easeInOut(progress));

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

export default function ChessDuelGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
