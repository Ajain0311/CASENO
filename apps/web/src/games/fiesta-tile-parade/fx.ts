import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playFiestaSound } from './audio';

export function handleFiestaFx(fx: TickFx, fxEngine: StarFxEngine, volume: number): void {
  const sx = fx.x ?? 480, sy = fx.y ?? 280;
  playFiestaSound(fx.kind, volume);
  if (fx.kind === 'power' || fx.kind === 'clear') {
    fxEngine.shake(8);
    fxEngine.ring(sx, sy, '#fb7185', 80, 4);
    fxEngine.burst(sx, sy, '#fde047', 24, 240, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#fef08a');
  } else if (fx.kind === 'score') {
    fxEngine.burst(sx, sy, '#f43f5e', 16, 190, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 20, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(10);
    fxEngine.burst(sx, sy, '#f87171', 16, 190, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 20, fx.text, '#fecaca');
  }
}
