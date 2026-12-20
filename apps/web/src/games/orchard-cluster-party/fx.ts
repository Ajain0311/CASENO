import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playOrchardSound } from './audio';

export function handleOrchardFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  playOrchardSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  if (fx.kind === 'clear' || fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.burst(x, y, '#f472b6', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#fde047');
  } else if (fx.kind === 'score') {
    fxEngine.burst(x, y, '#facc15', 14, 170, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.32);
    fxEngine.burst(x, y, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(x, y - 26, fx.text, '#fecaca');
  }
}
