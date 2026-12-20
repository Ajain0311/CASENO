import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playTigerSound } from './audio';

export function handleTigerFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
): void {
  const sx = fx.x ?? 480;
  const sy = fx.y ?? 280;
  playTigerSound(fx.kind, volume);

  if (fx.kind === 'score' || fx.kind === 'clear') {
    fxEngine.shake(8);
    fxEngine.burst(sx, sy, '#f97316', 20, 230, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fde047');
  } else if (fx.kind === 'good') {
    fxEngine.ring(sx, sy, '#fb923c', 44, 3);
    fxEngine.burst(sx, sy, '#fed7aa', 12, 170, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#ffedd5');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.35);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fecaca');
  }
}
