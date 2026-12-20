import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playPiggySound } from './audio';

export function handlePiggyFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
): void {
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  playPiggySound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(12);
    fxEngine.flash('#fde047', 0.28);
    fxEngine.burst(x, y, '#fbbf24', 28, 300, 'spark');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fde047');
  } else if (fx.kind === 'power') {
    fxEngine.shake(7);
    fxEngine.burst(x, y, '#34d399', 22, 240, 'spark');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#a7f3d0');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(x, y, fx.kind === 'score' ? '#fb7185' : '#fbbf24', 12, 175, 'circle');
    if (fx.text) fxEngine.pop(x, y - 16, fx.text, fx.kind === 'score' ? '#fecdd3' : '#fef08a');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(12);
    if (fx.text) fxEngine.pop(x, y - 20, fx.text, '#fda4af');
  }
}
