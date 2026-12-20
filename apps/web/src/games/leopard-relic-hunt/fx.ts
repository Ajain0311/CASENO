import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playLeopardSound } from './audio';
import { cellCenter } from './scene';

export function handleLeopardFx(
  fx: TickFx,
  fxEngine: StarFxEngine,
  volume: number,
): void {
  const c = typeof fx.x === 'number' ? fx.x : 3;
  const r = typeof fx.y === 'number' ? fx.y : 3;
  const pt = cellCenter(r * 7 + c);
  playLeopardSound(fx.kind, volume);

  if (fx.kind === 'power') {
    fxEngine.shake(12);
    fxEngine.flash('#fde047', 0.26);
    fxEngine.burst(pt.x, pt.y, '#fde047', 28, 280, 'spark');
    if (fx.text) fxEngine.pop(pt.x, pt.y - 24, fx.text, '#fde047');
  } else if (fx.kind === 'clear') {
    fxEngine.shake(8);
    fxEngine.burst(pt.x, pt.y, '#fbbf24', 20, 230, 'shard');
    if (fx.text) fxEngine.pop(pt.x, pt.y - 20, fx.text, '#fef08a');
  } else if (fx.kind === 'score') {
    fxEngine.burst(pt.x, pt.y, '#34d399', 14, 175, 'circle');
    if (fx.text) fxEngine.pop(pt.x, pt.y - 16, fx.text, '#ffffff');
  } else if (fx.kind === 'bad') {
    fxEngine.shake(6);
    if (fx.text) fxEngine.pop(pt.x, pt.y - 14, fx.text, '#fda4af');
  }
}
