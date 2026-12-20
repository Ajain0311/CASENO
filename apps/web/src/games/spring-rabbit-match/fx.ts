import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playSpringRabbitSound } from './audio';

export function handleSpringRabbitFx(fx: TickFx, fxEngine: StarFxEngine, volume: number, scrollX: number): void {
  playSpringRabbitSound(fx.kind, volume);
  const x = Math.max(40, Math.min(920, (fx.x ?? 480) - scrollX));
  const y = fx.y ?? 260;
  if (fx.kind === 'clear') {
    fxEngine.shake(7);
    fxEngine.burst(x, y, '#f472b6', 20, 220, 'spark');
    if (fx.text) fxEngine.pop(x, y - 22, fx.text, '#f9a8d4');
  } else if (fx.kind === 'good' || fx.kind === 'hit') {
    fxEngine.burst(x, y, '#4ade80', 12, 160, 'circle');
    if (fx.text) fxEngine.pop(x, y - 18, fx.text, '#bbf7d0');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(15);
    fxEngine.flash('#ef4444', 0.34);
    fxEngine.burst(x, y, '#f87171', 26, 250, 'shard');
    if (fx.text) fxEngine.pop(x, y - 26, fx.text, '#fecaca');
  }
}
