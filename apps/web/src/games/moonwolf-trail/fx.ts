import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playWolfSound } from './audio';

export function handleWolfFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
): void {
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;
  playWolfSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.shake(11);
    fxEngine.flash('#38bdf8', 0.25);
    fxEngine.burst(x, y, '#67e8f9', 26, 280, 'shard');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#a5f3fc');
  } else if (fx.kind === 'score') {
    fxEngine.burst(x, y, '#5eead4', 18, 220, 'spark');
    if (fx.text) fxEngine.pop(x, y - 20, fx.text, '#ffffff');
  } else if (fx.kind === 'power') {
    fxEngine.burst(x, y, '#93c5fd', 16, 220, 'spark');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#bae6fd');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#f43f5e', 0.32);
    fxEngine.burst(x, y, '#fda4af', 22, 240, 'shard');
    if (fx.text) fxEngine.pop(x, y - 24, fx.text, '#fecdd3');
  }
}
