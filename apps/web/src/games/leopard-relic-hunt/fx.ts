import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playLeopardSound } from './audio';
import { tileCenter } from './scene';

export function handleLeopardFx(
  fx: TickFx,
  engine: StarFxEngine,
  volume: number,
  streak: number,
): void {
  const pos = typeof fx.x === 'number' && fx.x >= 0 && fx.x < 9 ? tileCenter(fx.x) : { x: 180, y: 120 };

  if (fx.kind === 'brush') {
    playLeopardSound('brush', volume);
    engine.burst(pos.x, pos.y, '#7dd97b', 10, 120, 'shard', 180);
    engine.pop(pos.x, pos.y - 16, fx.text ?? '+5', '#b9f5a8', 14);
  } else if (fx.kind === 'sunlit') {
    playLeopardSound('sunlit', volume, streak);
    engine.burst(pos.x, pos.y, '#ffd86b', 22, 190, 'spark', 60);
    engine.ring(pos.x, pos.y, '#ffe694', 64, 3.5);
    engine.hitStop(35);
    engine.shake(3.5);
    engine.pop(pos.x, pos.y - 18, fx.text ?? '', '#ffe892', 20);
  } else if (fx.kind === 'good') {
    playLeopardSound('good', volume, streak);
    engine.burst(pos.x, pos.y, '#ffdf85', 14, 145, 'circle', 90);
    engine.ring(pos.x, pos.y, '#ffd46b', 46, 2.5);
    engine.pop(pos.x, pos.y - 18, fx.text ?? '', '#fff3c4', 18);
  } else if (fx.kind === 'power') {
    playLeopardSound('power', volume);
    engine.flash('#ffd86b', 0.28);
    engine.burst(180, 260, '#ffd86b', 30, 240, 'spark', 40);
    engine.ring(180, 260, '#ffe899', 150, 4);
    engine.shake(5);
    engine.pop(180, 140, fx.text ?? 'SUN CHARM!', '#ffe98a', 24);
  } else if (fx.kind === 'bad') {
    playLeopardSound('bad', volume);
    engine.burst(pos.x, pos.y, '#fb7185', 14, 140, 'circle', 160);
    engine.shake(6);
    engine.flash('#fb7185', 0.16);
    engine.pop(pos.x, pos.y - 14, fx.text ?? '−10', '#fda4af', 18);
  }
}
