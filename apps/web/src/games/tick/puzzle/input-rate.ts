/**
 * Client-side guard that keeps logged inputs below the SDK's per-second cap (default 12), measured
 * in simulation time exactly like the server validator. Excess taps are simply dropped, so a
 * frantic player can never produce a log the server would reject.
 */
export function puzzleInputAllowed(stamps: number[], simMs: number, max = 10): boolean {
  while (stamps.length > 0 && stamps[0]! <= simMs - 1000) stamps.shift();
  if (stamps.length >= max) return false;
  stamps.push(simMs);
  return true;
}
