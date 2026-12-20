import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playToadSound } from './audio';

export function handleToadFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
): void {
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  playToadSound(fx.kind, volume);

  if (fx.kind === 'score' || fx.kind === 'power') {
    fxEngine.shake(7);
    fxEngine.burst(x, y, '#fef08a', 20, 230, 'spark');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#fde047');
  } else if (fx.kind === 'good') {
    fxEngine.burst(x, y, '#34d399', 14, 175, 'circle');
    if (fx.text) fxEngine.pop(x, y - 16, fx.text, '#a7f3d0');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(12);
    fxEngine.flash('#ef4444', 0.28);
    fxEngine.burst(x, y, '#38bdf8', 22, 220, 'circle');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fecaca');
  }
}
