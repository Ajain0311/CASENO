import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playCitadelSound } from './audio';

export function handleCitadelFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  w: number,
  h: number,
): void {
  const sx = w * 0.5 + (fx.x ?? 0);
  const sy = h * 0.55;
  playCitadelSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(12);
    fxEngine.burst(sx, sy, '#f59e0b', 24, 270, 'shard');
    fxEngine.ring(sx, sy, '#fde047', 64, 3);
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fef08a');
  } else if (fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.flash('#38bdf8', 0.22);
    fxEngine.burst(sx, sy, '#7dd3fc', 24, 260, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 34, fx.text, '#bae6fd');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#facc15', 14, 180, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.35);
    fxEngine.burst(sx, sy, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
