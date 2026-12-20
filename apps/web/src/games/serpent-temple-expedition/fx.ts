import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playSerpentExpSound } from './audio';

export function handleSerpentExpFx(fx: TickFx, fxEngine: StarFxEngine, volume: number, w: number, h: number): void {
  const sx = w * 0.5 + (fx.x ?? 0), sy = h * 0.56;
  playSerpentExpSound(fx.kind, volume);
  if (fx.kind === 'clear') {
    fxEngine.shake(11); fxEngine.burst(sx, sy, '#facc15', 22, 260, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 28, fx.text, '#fef08a');
  } else if (fx.kind === 'power') {
    fxEngine.shake(8); fxEngine.flash('#10b981', 0.22); fxEngine.burst(sx, sy, '#34d399', 24, 260, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 32, fx.text, '#a7f3d0');
  } else if (fx.kind === 'score' || fx.kind === 'good') {
    fxEngine.burst(sx, sy, '#34d399', 14, 180, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15); fxEngine.flash('#ef4444', 0.34); fxEngine.burst(sx, sy, '#f87171', 24, 250, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 30, fx.text, '#fecaca');
  }
}
