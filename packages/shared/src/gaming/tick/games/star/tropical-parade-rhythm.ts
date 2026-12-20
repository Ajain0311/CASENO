import { Encounter, encounter } from './encounter.js';

class TropicalParadeRhythm extends Encounter {
  readonly kind = 'rhythm';
  deal() {
    const beat = (this.cleared + this.mistakes) % 3;
    this.period = beat === 0 ? 1700 : 880;
    this.tolerance = beat === 0 ? 70 : 125;
    this.board = [0, 1, 2];
    this.goal = [beat === 0 ? this.roll(3) : ((this.goal[0] ?? 0) + 1) % 3];
  }
  accepts(v: number[]) {
    return v[0] === this.goal[0] && Math.abs(this.beatPhase - 650) <= this.tolerance;
  }
}

export const TropicalParadeRhythmGame = encounter(
  'tropical-parade-rhythm',
  'Follow the parade cadence. Hit a long beat followed by two quick steps on the stripe.',
  TropicalParadeRhythm,
  [45262, 47045, 47601, 48809],
);
