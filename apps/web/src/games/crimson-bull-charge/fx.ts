import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playBullSound } from './audio';
import { canyonTrackX } from './scene';

export function handleBullFx(fx: TickFx, engine: StarFxEngine, volume: number): void {
  const x = typeof fx.x === 'number' && fx.x <= 4 ? canyonTrackX(fx.x, 0.9) : 200;
  const y = fx.y ?? 420;

  if (fx.kind === 'smash') {
    playBullSound('smash', volume);
    engine.burst(x, y, '#fb923c', 22, 220, 'shard', 240);
    engine.ring(x, y, '#fde047', 62, 3.5);
    engine.hitStop(35);
    engine.shake(6);
    engine.pop(x, y - 24, fx.text ?? 'SMASH!', '#fde047', 20);
  } else if (fx.kind === 'banner') {
    playBullSound('banner', volume);
    engine.burst(x, y, '#fde047', 16, 170, 'spark', 60);
    engine.pop(x, y - 22, fx.text ?? '', '#fef08a', 18);
  } else if (fx.kind === 'power') {
    playBullSound('power', volume);
    engine.flash('#facc15', 0.28);
    engine.burst(x, y, '#fde047', 28, 230, 'spark', 40);
    engine.pop(200, 140, fx.text ?? 'SALT LICK!', '#fef08a', 22);
  } else if (fx.kind === 'clear') {
    playBullSound('clear', volume);
    engine.pop(x, y - 16, fx.text ?? '', '#fed7aa', 14);
  } else if (fx.kind === 'bad') {
    playBullSound('bad', volume);
    engine.burst(x, y, '#ef4444', 18, 190, 'shard', 220);
    engine.shake(8);
    engine.flash('#ef4444', 0.22);
    engine.pop(x, y - 20, fx.text ?? 'IMPACT!', '#fda4af', 19);
  }
}
