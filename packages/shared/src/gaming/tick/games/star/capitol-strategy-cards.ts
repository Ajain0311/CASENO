import { Encounter, encounter } from './encounter.js';

class CapitolStrategyCards extends Encounter {
  readonly kind = 'cards';
  deal() {
    this.period = 15000;
    this.board = Array.from({ length: 6 }, () => 5 + this.roll(21));
    this.goal = [this.board.slice(0, 3).reduce((sum, _, i) => sum + this.board[i + 3 * this.roll(2)]!, 0)];
  }
  accepts(v: number[], positions: number[]) {
    return new Set(positions.map((i) => i % 3)).size === 3 && v.reduce((a, b) => a + b, 0) === this.goal[0];
  }
}

export const CapitolStrategyCardsGame = encounter(
  'capitol-strategy-cards',
  'Build a coalition with one bloc from each column for the exact vote total.',
  CapitolStrategyCards,
  [20933, 21611, 22358, 23735],
);
