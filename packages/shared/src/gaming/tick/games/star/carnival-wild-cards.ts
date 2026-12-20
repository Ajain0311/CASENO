import { Encounter, encounter } from './encounter.js';

class CarnivalWildCards extends Encounter {
  readonly kind = 'poker';
  deal() {
    const low = 1 + this.roll(7);
    this.period = 7500;
    this.board = this.shuffle([0, low, low + 2, 1 + this.roll(9), 1 + this.roll(9), 1 + this.roll(9)]);
    this.goal = [low];
  }
  accepts(v: number[]) {
    return v.includes(0) && Math.abs(v.filter((n) => n > 0).reduce((a, b) => a - b)) === 2;
  }
}

export const CarnivalWildCardsGame = encounter(
  'carnival-wild-cards',
  'Use the wild star as a missing rank between two cards. Pick all three in any order.',
  CarnivalWildCards,
  [20681, 21252, 21693, 22549],
);
