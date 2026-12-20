import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playFestivalBeatSound } from './audio';

export function handleFestivalBeatFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  playFestivalBeatSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  if (fx.kind === 'clear') {
    fxEngine.shake(9);
    fxEngine.burst(x, y, '#fde047', 24, 240, 'spark');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fde047');
  } else if (fx.kind === 'score') {
    fxEngine.burst(x, y, '#f472b6', 14, 175, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#f9a8d4');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.36);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fecaca');
  }
}
