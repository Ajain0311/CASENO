import { Encounter, encounter } from './encounter.js';

class CrownCombinationCards extends Encounter {
  readonly kind = 'poker';
  deal() {
    const heir = 1 + this.roll(6);
    this.board = this.shuffle([heir, heir, heir * 2, 2 + this.roll(9), 3 + this.roll(7), 1 + this.roll(6)]);
    this.goal = [heir];
  }
  accepts(v: number[]) {
    return v.some((n) => v.filter((x) => x === n).length === 2 && v.includes(n * 2));
  }
}

export const CrownCombinationCardsGame = encounter(
  'crown-combination-cards',
  'Find a pair of heirs and their crown, worth exactly double their rank.',
  CrownCombinationCards,
  [20889, 21621, 22142, 23183],
);
