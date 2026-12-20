import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playSandstoneSound } from './audio';

export function handleSandstoneFx(fx: TickFx, fxEngine: StarFxEngine, volume: number, scrollX: number): void {
  playSandstoneSound(fx.kind, volume);
  const sx = Math.max(80, Math.min(880, (fx.x ?? 480) - scrollX));
  const sy = Math.max(80, Math.min(480, fx.y ?? 260));
  if (fx.kind === 'clear') {
    fxEngine.shake(7);
    fxEngine.burst(sx, sy, '#fb923c', 20, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#fde047');
  } else if (fx.kind === 'good' || fx.kind === 'hit') {
    fxEngine.burst(sx, sy, '#fde047', 10, 140, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 18, fx.text, '#fed7aa');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fecaca');
  }
}
