import type { TickFx } from '@caseno/shared/gaming';
import { GORILLA_H, GORILLA_W } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playGorillaSound } from './audio';

export function handleGorillaFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
  scrollX: number,
): void {
  const sx = Math.max(40, Math.min(GORILLA_W - 40, (fx.x ?? GORILLA_W * 0.35) - scrollX));
  const sy = Math.max(40, Math.min(GORILLA_H - 40, fx.y ?? GORILLA_H * 0.45));
  playGorillaSound(fx.kind, volume);

  if (fx.kind === 'score' || fx.kind === 'clear') {
    fxEngine.burst(sx, sy, '#fde047', 18, 220, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#fef08a');
  } else if (fx.kind === 'good') {
    fxEngine.ring(sx, sy, '#4ade80', 46, 3);
    fxEngine.burst(sx, sy, '#22c55e', 12, 160, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 24, fx.text, '#bbf7d0');
  } else if (fx.kind === 'hit') {
    fxEngine.burst(sx, sy, '#a7f3d0', 10, 150, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 18, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.32);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fecaca');
  }
}
