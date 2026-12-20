import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playVintageAlignSound } from './audio';

export function handleVintageAlignFx(fx: TickFx, fxEngine: StarFxEngine, volume: number, scrollX: number): void {
  playVintageAlignSound(fx.kind, volume);
  const x = Math.max(40, Math.min(920, (fx.x ?? 480) - scrollX));
  const y = fx.y ?? 260;
  if (fx.kind === 'clear') {
    fxEngine.shake(7);
    fxEngine.burst(x, y, '#fbbf24', 20, 220, 'spark');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#fde047');
  } else if (fx.kind === 'good' || fx.kind === 'hit') {
    fxEngine.burst(x, y, '#38bdf8', 12, 160, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#bae6fd');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 26, fx.text, '#fecaca');
  }
}
