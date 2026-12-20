import { Encounter, encounter } from './encounter.js';

class ProsperityPuzzleVault extends Encounter {
  readonly kind = 'cards';
  deal() {
    this.count = 2;
    this.board = this.shuffle([2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 6);
    this.goal = [this.board[0]! * this.board[1]!];
    this.board = this.shuffle(this.board);
  }
  accepts(v: number[]) {
    return v[0]! * v[1]! === this.goal[0];
  }
}

export const ProsperityPuzzleVaultGame = encounter(
  'prosperity-puzzle-vault',
  'Choose two masses that multiply to the stamped vault code.',
  ProsperityPuzzleVault,
  [32161, 32769, 33344, 34757],
);
