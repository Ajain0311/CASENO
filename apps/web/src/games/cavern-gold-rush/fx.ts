import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playCavernSound } from './audio';

export function handleCavernFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  playCavernSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  if (fx.kind === 'clear' || fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.burst(x, y, '#fbbf24', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#fef08a');
  } else if (fx.kind === 'score' || fx.kind === 'hit') {
    fxEngine.burst(x, y, '#38bdf8', 14, 170, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#bae6fd');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 28, fx.text, '#fecaca');
  }
}
