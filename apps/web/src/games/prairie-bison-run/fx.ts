import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playBisonSound } from './audio';

export function handleBisonFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
): void {
  const x = fx.x ?? 190;
  const y = fx.y ?? 280;
  playBisonSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(12);
    fxEngine.flash('#fde047', 0.22);
    fxEngine.burst(x, y, '#fbbf24', 26, 260, 'shard');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fde047');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(x, y, '#fb923c', 16, 190, 'spark');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.32);
    fxEngine.burst(x, y, '#f87171', 22, 230, 'shard');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fecaca');
  }
}
