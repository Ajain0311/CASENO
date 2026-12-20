import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playMummySound } from './audio';

export function handleMummyFx(fx: TickFx, fxEngine: StarFxEngine, volume: number, w: number, h: number): void {
  const sx = w * 0.5 + (fx.x ?? 0), sy = h * 0.56;
  playMummySound(fx.kind, volume);
  if (fx.kind === 'clear') {
    fxEngine.shake(11); fxEngine.burst(sx, sy, '#fbbf24', 22, 260, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fde68a');
  } else if (fx.kind === 'power') {
    fxEngine.shake(8); fxEngine.flash('#38bdf8', 0.22); fxEngine.burst(sx, sy, '#facc15', 24, 260, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 32, fx.text, '#fef08a');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#facc15', 14, 180, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15); fxEngine.flash('#ef4444', 0.34); fxEngine.burst(sx, sy, '#f87171', 24, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
