import { Encounter, encounter } from './encounter.js';

class TwentyOneStudio extends Encounter {
  readonly kind = 'cards';
  deal() {
    const lead = 2 + this.roll(7);
    this.board = this.shuffle([1, lead, 10 - lead, 2 + this.roll(9), 2 + this.roll(9), 2 + this.roll(9)]);
    this.goal = [21];
  }
  accepts(v: number[]) {
    return v.reduce((a, b) => a + b, 0) === 21 || (v.includes(1) && v.reduce((a, b) => a + b, 0) === 11);
  }
}

export const TwentyOneStudioGame = encounter(
  'twenty-one-studio',
  'Reach exactly 21. An ace marked A counts as 1 or 11.',
  TwentyOneStudio,
  [20843, 22106, 22569, 23410],
);
