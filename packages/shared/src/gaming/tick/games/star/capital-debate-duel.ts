import { Encounter, encounter } from './encounter.js';

class CapitalDebateDuel extends Encounter {
  readonly kind = 'cards';
  deal() {
    this.count = 2;
    this.period = 8500;
    this.board = this.shuffle([10, 15, 20, 30, 45, 60]);
    this.goal = [Math.abs(this.board[0]! - this.board[1]!)];
    this.board = this.shuffle(this.board);
  }
  accepts(v: number[]) {
    return v[0]! - v[1]! === this.goal[0];
  }
}

export const CapitalDebateDuelGame = encounter(
  'capital-debate-duel',
  'Balance two speeches. Pick a longer time then a shorter time for the exact gap.',
  CapitalDebateDuel,
  [31527, 32472, 32999, 33803],
);
