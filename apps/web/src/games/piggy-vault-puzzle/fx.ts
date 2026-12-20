import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playPiggySound } from './audio';
import { piggySlotCenter } from './scene';

export function handlePiggyFx(
  fx: TickFx,
  engine: StarFxEngine,
  volume: number,
  streak: number,
): void {
  const pos = typeof fx.x === 'number' && fx.x >= 0 && fx.x < 9 ? piggySlotCenter(fx.x) : { x: 180, y: 120 };

  if (fx.kind === 'drop') {
    playPiggySound('drop', volume);
    engine.burst(pos.x, pos.y, '#fcd34d', 10, 120, 'spark', 150);
    engine.ring(pos.x, pos.y, '#fde68a', 36, 2);
  } else if (fx.kind === 'clear') {
    playPiggySound('clear', volume, streak);
    engine.burst(235, 82, '#fde047', 26, 200, 'spark', 80);
    engine.ring(235, 82, '#fbbf24', 72, 3.5);
    engine.hitStop(35);
    engine.shake(4);
    engine.pop(225, 118, fx.text ?? 'CRACKED!', '#fde047', 21);
  } else if (fx.kind === 'bullion') {
    playPiggySound('bullion', volume);
    engine.burst(pos.x, pos.y, '#fef08a', 14, 150, 'spark', 100);
    engine.pop(pos.x, pos.y - 16, fx.text ?? '', '#fef08a', 18);
  } else if (fx.kind === 'bad') {
    playPiggySound('bad', volume);
    engine.burst(pos.x, pos.y, '#f87171', 16, 155, 'shard', 180);
    engine.shake(6);
    engine.flash('#f87171', 0.16);
    engine.pop(180, 130, fx.text ?? 'JAMMED!', '#fca5a5', 19);
  }
}
