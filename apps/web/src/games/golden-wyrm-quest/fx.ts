import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playWyrm3DSound } from './audio';

export function handleWyrm3DFx(fx: TickFx, fxEngine: StarFxEngine, volume: number, w: number, h: number): void {
  const sx = w * 0.5 + (fx.x ?? 0), sy = h * 0.56;
  playWyrm3DSound(fx.kind, volume);
  if (fx.kind === 'clear') {
    fxEngine.shake(11); fxEngine.burst(sx, sy, '#fb923c', 22, 260, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fed7aa');
  } else if (fx.kind === 'power') {
    fxEngine.shake(8); fxEngine.flash('#facc15', 0.22); fxEngine.burst(sx, sy, '#fde047', 24, 260, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 32, fx.text, '#fef08a');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#facc15', 14, 180, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15); fxEngine.flash('#ef4444', 0.34); fxEngine.burst(sx, sy, '#f87171', 24, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
