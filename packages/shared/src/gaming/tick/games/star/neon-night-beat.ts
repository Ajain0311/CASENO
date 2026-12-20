import { Encounter, encounter } from './encounter.js';

class NeonNightBeat extends Encounter {
  readonly kind = 'rhythm';
  deal() {
    this.period = 1500 - Math.min(650, this.cleared * 12);
    this.tolerance = 108;
    this.board = [0, 1, 2];
    this.goal = [((this.goal[0] ?? 0) + 1 + this.roll(2)) % 3];
  }
  accepts(v: number[]) {
    return v[0] === this.goal[0] && Math.abs(this.beatPhase - 650) <= this.tolerance;
  }
}

export const NeonNightBeatGame = encounter(
  'neon-night-beat',
  'Tap the horizontal track as the pulse reaches the wheel. The train accelerates after each station.',
  NeonNightBeat,
  [58307, 59874, 61203, 62062],
);
