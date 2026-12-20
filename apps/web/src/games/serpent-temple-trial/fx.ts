import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playSerpentSound } from './audio';

export function handleSerpentFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  playSerpentSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  if (fx.kind === 'clear') {
    fxEngine.shake(10);
    fxEngine.burst(x, y, '#34d399', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#a7f3d0');
  } else if (fx.kind === 'power') {
    fxEngine.flash('#10b981', 0.18);
    fxEngine.burst(x, y, '#facc15', 20, 220, 'spark');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fef08a');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(x, y, '#facc15', 14, 170, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 28, fx.text, '#fecaca');
  }
}
