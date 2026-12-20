import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playSnowfallSound } from './audio';

export function handleSnowfallFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
): void {
  const sx = fx.x ?? 480;
  const sy = fx.y ?? 280;
  playSnowfallSound(fx.kind, volume);

  if (fx.kind === 'clear' || fx.kind === 'score') {
    fxEngine.ring(sx, sy, fx.kind === 'clear' ? '#fde047' : '#38bdf8', 58, 3);
    fxEngine.burst(sx, sy, fx.kind === 'clear' ? '#fde047' : '#7dd3fc', 20, 220, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, fx.kind === 'clear' ? '#fef08a' : '#e0f2fe');
  } else if (fx.kind === 'hit') {
    fxEngine.burst(sx, sy, '#bae6fd', 10, 140, 'circle');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#fb7185', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fecaca');
  }
}
