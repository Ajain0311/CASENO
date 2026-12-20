import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playGlobalFootballSound } from './audio';

export function handleGlobalFootballFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  playGlobalFootballSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  if (fx.kind === 'clear' || fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.burst(x, y, '#4ade80', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#fde047');
  } else if (fx.kind === 'score' || fx.kind === 'hit') {
    fxEngine.burst(x, y, '#fde047', 14, 175, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#bbf7d0');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 28, fx.text, '#fecaca');
  }
}
