import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playMoonwolfSound } from './audio';
import { wolfTileCenter } from './scene';

export function handleMoonwolfFx(
  fx: TickFx,
  engine: StarFxEngine,
  volume: number,
  stepCount: number,
): void {
  const pos = typeof fx.x === 'number' && fx.x >= 0 && fx.x < 16 ? wolfTileCenter(fx.x) : { x: 180, y: 240 };

  if (fx.kind === 'step') {
    playMoonwolfSound('step', volume, stepCount);
    engine.burst(pos.x, pos.y, '#7dd3fc', 12, 130, 'circle', 60);
    engine.ring(pos.x, pos.y, '#bae6fd', 42, 2.5);
    engine.pop(pos.x, pos.y - 16, fx.text ?? '', '#bae6fd', 16);
  } else if (fx.kind === 'clear') {
    playMoonwolfSound('clear', volume);
    engine.burst(pos.x, pos.y, '#5eead4', 26, 210, 'spark', 40);
    engine.ring(pos.x, pos.y, '#99f6e4', 90, 3.5);
    engine.hitStop(40);
    engine.shake(4);
    engine.pop(180, 125, fx.text ?? 'HOWL!', '#5eead4', 21);
  } else if (fx.kind === 'power') {
    playMoonwolfSound('power', volume);
    engine.flash('#67e8f9', 0.24);
    engine.burst(pos.x, pos.y, '#67e8f9', 24, 180, 'spark', 20);
    engine.pop(pos.x, pos.y - 20, fx.text ?? 'AURORA!', '#a5f3fc', 20);
  } else if (fx.kind === 'gust') {
    playMoonwolfSound('gust', volume);
  } else if (fx.kind === 'bad') {
    playMoonwolfSound('bad', volume);
    engine.burst(pos.x, pos.y, '#f87171', 14, 140, 'shard', 140);
    engine.shake(5.5);
    engine.pop(pos.x, pos.y - 14, fx.text ?? '−10', '#fca5a5', 17);
  }
}
