import { Encounter, encounter } from './encounter.js';

class JazzCrownCards extends Encounter {
  readonly kind = 'poker';
  deal() {
    const root = 1 + this.roll(5);
    this.period = 8000;
    this.goal = [this.roll(2)];
    this.board = this.shuffle([root, root + 2, root + 4, 1 + this.roll(9), 1 + this.roll(9), 1 + this.roll(9)]);
  }
  accepts(v: number[]) {
    return v[1]! - v[0]! === (this.goal[0] ? 2 : -2) && v[2]! - v[1]! === v[1]! - v[0]!;
  }
}

export const JazzCrownCardsGame = encounter(
  'jazz-crown-cards',
  'Play a rising or falling three-note arpeggio with intervals of two.',
  JazzCrownCards,
  [18959, 19968, 20488, 21565],
);
