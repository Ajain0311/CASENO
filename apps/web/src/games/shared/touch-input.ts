/**
 * Lightweight shared touch & pointer input helpers for CASENO games.
 * Keeps gesture recognition, tap-vs-drag thresholds, and cancellation
 * consistent without mutating authoritative simulation state.
 */

export type SwipeDirection = 'up' | 'down' | 'left' | 'right';

export interface SwipeDetectorState {
  pointerId: number | null;
  startX: number;
  startY: number;
  triggered: boolean;
}

export function createSwipeState(): SwipeDetectorState {
  return { pointerId: null, startX: 0, startY: 0, triggered: false };
}

export function beginSwipe(state: SwipeDetectorState, pointerId: number, x: number, y: number): void {
  state.pointerId = pointerId;
  state.startX = x;
  state.startY = y;
  state.triggered = false;
}

/**
 * Checks if pointer movement has crossed `threshold` in logical canvas units.
 * Returns the cardinal direction once per gesture, or null if below threshold
 * or already triggered.
 */
export function updateSwipe(
  state: SwipeDetectorState,
  pointerId: number,
  x: number,
  y: number,
  threshold = 28,
): SwipeDirection | null {
  if (state.pointerId !== pointerId || state.triggered) return null;
  const dx = x - state.startX;
  const dy = y - state.startY;
  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return null;
  state.triggered = true;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'down' : 'up';
}

/**
 * Completes a gesture on pointerup. Returns `'tap'` if no swipe was triggered
 * and movement stayed within `tapTolerance`, or `null` otherwise.
 */
export function endSwipe(
  state: SwipeDetectorState,
  pointerId: number,
  x: number,
  y: number,
  tapTolerance = 14,
): 'tap' | null {
  if (state.pointerId !== pointerId) return null;
  const wasTriggered = state.triggered;
  const dx = x - state.startX;
  const dy = y - state.startY;
  cancelSwipe(state);
  if (wasTriggered) return null;
  if (Math.hypot(dx, dy) <= tapTolerance) return 'tap';
  return null;
}

/** Clears active gesture state on pointercancel, blur, pause, or unmount without triggering release. */
export function cancelSwipe(state: SwipeDetectorState): void {
  state.pointerId = null;
  state.startX = 0;
  state.startY = 0;
  state.triggered = false;
}

/** Returns true when the primary input mechanism is coarse (touchscreen). */
export function isCoarsePointerDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  );
}
