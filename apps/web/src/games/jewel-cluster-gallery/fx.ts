import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playJewelGallerySound } from './audio';

export function handleJewelGalleryFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  playJewelGallerySound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  if (fx.kind === 'clear') {
    fxEngine.shake(10);
    fxEngine.flash('#38bdf8', 0.22);
    fxEngine.burst(x, y, '#facc15', 24, 240, 'spark');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fde047');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(x, y, '#38bdf8', 16, 180, 'circle');
    if (fx.text) fxEngine.pop(x, y - 20, fx.text, '#e0f2fe');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(16);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 28, fx.text, '#fecaca');
  }
}
