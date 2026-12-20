import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playSavannaSound } from './audio';

export function handleSavannaFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  w: number,
  h: number,
): void {
  const sx = w * 0.5 + (fx.x ?? 0);
  const sy = h * 0.58;
  playSavannaSound(fx.kind, volume);

  if (fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.flash('#fb923c', 0.2);
    fxEngine.burst(sx, sy, '#38bdf8', 22, 250, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 34, fx.text, '#bae6fd');
  } else if (fx.kind === 'clear') {
    fxEngine.shake(7);
    fxEngine.burst(sx, sy, '#facc15', 20, 230, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fef08a');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#fb923c', 16, 190, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fde68a');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
