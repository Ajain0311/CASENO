/**
 * Tracks the sim time of every input a tick sim received so clients and bots can stay under the
 * validator's per-second input cap (`meta.maxInputsPerSecond`). Every input — even an ignored one —
 * is logged and replayed, so sims call `note()` first thing in `input()`; the meter then mirrors
 * the log exactly. Purely bookkeeping: it never affects game state.
 */
export class ArcadeInputMeter {
  private readonly times: number[] = [];

  note(tMs: number): void {
    this.times.push(tMs);
    if (this.times.length > 32) this.times.shift();
  }

  /** True when one more input at `tMs` keeps the 1-second window strictly under `limit`. */
  room(tMs: number, limit = 11): boolean {
    let n = 0;
    for (let i = this.times.length - 1; i >= 0; i -= 1) {
      if (this.times[i]! <= tMs - 1000) break;
      n += 1;
    }
    return n < limit;
  }

  /** Sim time of the latest input, or -1. */
  last(): number {
    return this.times.length ? this.times[this.times.length - 1]! : -1;
  }
}
