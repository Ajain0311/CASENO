import type { TickFx } from '@caseno/shared/gaming';
import { REEF_H, REEF_W } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playOctoSound } from './audio';

export function handleOctoFx(fx: TickFx, fxEngine: StarFxEngine, volume: number, scrollX: number): void {
  const sx = Math.max(40, Math.min(REEF_W - 40, (fx.x ?? REEF_W * 0.35) - scrollX));
  const sy = Math.max(40, Math.min(REEF_H - 40, fx.y ?? REEF_H * 0.45));
  playOctoSound(fx.kind, volume);

  if (fx.kind === 'clear') {
    fxEngine.ring(sx, sy, '#fde047', 58, 3);
    fxEngine.burst(sx, sy, '#fde047', 20, 230, 'spark');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fef08a');
  } else if (fx.kind === 'good') {
    fxEngine.ring(sx, sy, '#fb7185', 44, 3);
    fxEngine.burst(sx, sy, '#f43f5e', 12, 160, 'circle');
    if (fx.text) fxEngine.pop(sx, sy - 22, fx.text, '#fecdd3');
  } else if (fx.kind === 'hit') {
    fxEngine.burst(sx, sy, '#67e8f9', 10, 140, 'circle');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(14);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(sx, sy, '#f87171', 24, 240, 'shard');
    if (fx.text) fxEngine.pop(sx, sy - 26, fx.text, '#fecaca');
  }
}
