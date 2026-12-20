import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playPrairieSound } from './audio';
import { prairieLaneX } from './scene';

export function handlePrairieFx(fx: TickFx, engine: StarFxEngine, volume: number): void {
  const x = typeof fx.x === 'number' && fx.x <= 2 ? prairieLaneX(fx.x, 0.87) : 200;
  const y = fx.y ?? 390;

  if (fx.kind === 'formation') {
    playPrairieSound('formation', volume);
    engine.ring(x, y, '#fde047', 52, 2.4);
    engine.pop(x, y - 34, fx.text ?? '', '#fef08a', 15);
  } else if (fx.kind === 'power') {
    playPrairieSound('power', volume);
    engine.flash('#facc15', 0.25);
    engine.burst(x, y, '#fde047', 26, 210, 'spark', 40);
    engine.pop(200, 140, fx.text ?? 'HORN RALLY!', '#fef08a', 22);
  } else if (fx.kind === 'great') {
    playPrairieSound('great', volume);
    engine.burst(x, y, '#fde047', 18, 175, 'spark', 80);
    engine.pop(x, y - 28, fx.text ?? '', '#fde047', 18);
  } else if (fx.kind === 'clear') {
    playPrairieSound('clear', volume);
    engine.pop(x, y - 20, fx.text ?? '', '#fed7aa', 15);
  } else if (fx.kind === 'bad') {
    playPrairieSound('bad', volume);
    engine.burst(x, y, '#ef4444', 18, 175, 'shard', 200);
    engine.shake(7);
    engine.flash('#ef4444', 0.18);
    engine.pop(x, y - 22, fx.text ?? 'BOULDER!', '#fda4af', 18);
  }
}
