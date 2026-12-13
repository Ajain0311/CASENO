import type { TickInputTuple } from '../client-types';

/**
 * Client-side input rate guard for the shooting games. The server rejects a round with more than
 * `perSecond` inputs inside any 1-second window (sim time) or more than a few thousand inputs in
 * total, so every input is routed through here. Continuous aim/steer updates are "soft" (dropped
 * when the budget is tight, then re-sent later from the desired state); button changes are "hard"
 * and keep a small reserve so a press/release is never lost for long.
 */
export class ShootInputBudget {
  private times: number[] = [];
  private total = 0;

  constructor(
    private readonly perSecond = 12,
    private readonly maxTotal = 2200,
  ) {}

  private prune(simMs: number): void {
    let i = 0;
    while (i < this.times.length && this.times[i]! <= simMs - 1000) i += 1;
    if (i > 0) this.times.splice(0, i);
  }

  /** True if `n` more inputs fit now. Soft inputs leave room for 3 button changes. */
  can(simMs: number, soft: boolean, n = 1): boolean {
    this.prune(simMs);
    const reserve = soft ? 3 : 0;
    const totalReserve = soft ? 80 : 0;
    return this.times.length + n + reserve <= this.perSecond && this.total + n + totalReserve <= this.maxTotal;
  }

  /** Records the inputs and returns them for the host to apply. */
  use(simMs: number, list: TickInputTuple[]): TickInputTuple[] {
    for (let i = 0; i < list.length; i += 1) this.times.push(simMs);
    this.total += list.length;
    return list;
  }
}
