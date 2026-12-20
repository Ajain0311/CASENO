import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playToadSound } from './audio';

export function handleToadFx(fx: TickFx, engine: StarFxEngine, volume: number): void {
  const x = typeof fx.x === 'number' && fx.x <= 2 ? 80 + fx.x * 120 : (fx.x ?? 200);
  const y = fx.y ?? 350;

  if (fx.kind === 'hop') {
    playToadSound('hop', volume);
    engine.ring(x, y + 18, '#a7f3d0', 48, 2.2);
    engine.burst(x, y + 14, '#6ee7b7', 10, 110, 'circle', 60);
    engine.pop(x, y - 22, fx.text ?? '', '#a7f3d0', 16);
  } else if (fx.kind === 'dodge') {
    playToadSound('dodge', volume);
    engine.burst(x, y, '#fde047', 18, 175, 'spark', 40);
    engine.ring(x, y, '#fde047', 64, 3);
    engine.pop(x, y - 28, fx.text ?? 'KOI DODGE!', '#fde047', 18);
  } else if (fx.kind === 'snatch') {
    playToadSound('snatch', volume);
    engine.burst(x, y, '#fef08a', 20, 190, 'spark', 30);
    engine.ring(x, y, '#fef08a', 52, 3);
    engine.hitStop(30);
    engine.pop(x, y - 16, fx.text ?? 'SNAP!', '#fef08a', 19);
  } else if (fx.kind === 'tongue') {
    playToadSound('tongue', volume);
  } else if (fx.kind === 'power') {
    playToadSound('power', volume);
    engine.flash('#6ee7b7', 0.22);
    engine.burst(x, y, '#5eead4', 24, 180, 'circle', 30);
    engine.pop(200, 140, fx.text ?? 'LOTUS DEW!', '#5eead4', 21);
  } else if (fx.kind === 'bad') {
    playToadSound('bad', volume);
    engine.burst(x, y, '#38bdf8', 18, 160, 'circle', 140);
    engine.shake(6);
    engine.pop(x, y - 18, fx.text ?? 'SPLASH!', '#fda4af', 18);
  }
}
