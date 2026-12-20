import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playIslandSound } from './audio';

export function handleIslandFx(fx: TickFx, fxEngine: StarFxEngine, volume: number, w: number, h: number): void {
  const sx = w * 0.5 + (fx.x ?? 0), sy = h * 0.56;
  playIslandSound(fx.kind, volume);
  if (fx.kind === 'clear') {
    fxEngine.shake(10);
    fxEngine.burst(sx, sy, '#22d3ee', 22, 260, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#a5f3fc');
  } else if (fx.kind === 'power') {
    fxEngine.shake(8);
    fxEngine.flash('#22d3ee', 0.22);
    fxEngine.burst(sx, sy, '#facc15', 24, 260, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 32, fx.text, '#fef08a');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#facc15', 14, 180, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 24, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
