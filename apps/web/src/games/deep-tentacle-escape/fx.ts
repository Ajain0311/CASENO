import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playTentacleSound } from './audio';
import { channelX } from './scene';

export function handleTentacleFx(fx: TickFx, engine: StarFxEngine, volume: number): void {
  const x = typeof fx.x === 'number' && fx.x <= 3 ? channelX(fx.x) : 200;
  const y = fx.y ?? 390;

  if (fx.kind === 'ink') {
    playTentacleSound('ink', volume);
    engine.burst(x, y, '#a855f7', 24, 210, 'circle', -30);
    engine.ring(x, y, '#c084fc', 85, 3.5);
    engine.hitStop(30);
    engine.pop(x, y - 24, fx.text ?? 'INK!', '#e9d5ff', 19);
  } else if (fx.kind === 'razor') {
    playTentacleSound('razor', volume);
    engine.burst(x, y, '#22d3ee', 18, 185, 'spark', 20);
    engine.ring(x, y, '#67e8f9', 60, 3);
    engine.pop(x, y - 26, fx.text ?? 'RAZOR!', '#67e8f9', 18);
  } else if (fx.kind === 'bubble') {
    playTentacleSound('bubble', volume);
    engine.burst(x, y, '#67e8f9', 8, 100, 'circle', -60);
  } else if (fx.kind === 'power') {
    playTentacleSound('power', volume);
    engine.flash('#22d3ee', 0.24);
    engine.burst(x, y, '#22d3ee', 26, 200, 'spark', 20);
    engine.pop(200, 140, fx.text ?? 'ABYSS PEARL!', '#a5f3fc', 21);
  } else if (fx.kind === 'repel') {
    playTentacleSound('repel', volume);
    engine.burst(x, y, '#67e8f9', 16, 170, 'spark', 40);
    engine.pop(x, y - 20, fx.text ?? 'REPEL!', '#a5f3fc', 17);
  } else if (fx.kind === 'clear') {
    playTentacleSound('clear', volume);
    engine.pop(x, y - 16, fx.text ?? '', '#a5f3fc', 15);
  } else if (fx.kind === 'bad') {
    playTentacleSound('bad', volume);
    engine.burst(x, y, '#f43f5e', 18, 165, 'circle', 90);
    engine.shake(7);
    engine.flash('#f43f5e', 0.2);
    engine.pop(x, y - 20, fx.text ?? 'SNARED!', '#fda4af', 18);
  }
}
