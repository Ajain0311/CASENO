import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playCitySound } from './audio';

export function handleCityFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  playCitySound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  if (fx.kind === 'clear') {
    fxEngine.shake(8);
    fxEngine.burst(x, y, '#facc15', 20, 220, 'spark');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#fef08a');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(x, y, '#38bdf8', 14, 170, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#bae6fd');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 28, fx.text, '#fecaca');
  }
}
