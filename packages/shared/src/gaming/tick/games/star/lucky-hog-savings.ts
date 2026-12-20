import { Encounter, encounter } from './encounter.js';

class LuckyHogSavings extends Encounter {
  readonly kind = 'cards';
  deal() {
    this.period = 13500;
    const coins = this.shuffle([4, 7, 9, 12, 16]);
    this.board = this.shuffle([coins[0]!, coins[1]!, coins[2]!, coins[3]!, -1 - this.roll(3), -4 - this.roll(3)]);
    this.goal = [
      this.board
        .filter((n) => n > 0)
        .slice(0, 2)
        .reduce((a, b) => a + b, 0) + this.board.find((n) => n < 0)!,
    ];
  }
  accepts(v: number[]) {
    return v.filter((n) => n < 0).length === 1 && v.reduce((a, b) => a + b, 0) === this.goal[0];
  }
}

export const LuckyHogSavingsGame = encounter(
  'lucky-hog-savings',
  'Combine signed deposits and expenses to hit the order. Include one negative basket.',
  LuckyHogSavings,
  [20671, 21539, 21990, 22565],
);
