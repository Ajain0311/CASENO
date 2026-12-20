import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playEmberwingSound } from './audio';

export function handleEmberwingFx(fx: TickFx, engine: StarFxEngine, volume: number): void {
  const x = fx.x ?? 92;
  const y = fx.y ?? 220;

  if (fx.kind === 'ring') {
    playEmberwingSound('ring', volume);
    engine.burst(x, y, '#fde047', 18, 180, 'spark', 40);
    engine.ring(x, y, '#fef08a', 56, 3);
    engine.pop(x + 12, y - 20, fx.text ?? 'RING!', '#fef08a', 18);
  } else if (fx.kind === 'cool') {
    playEmberwingSound('cool', volume);
    engine.burst(x, y, '#67e8f9', 16, 150, 'circle', -40);
    engine.pop(x + 12, y - 18, fx.text ?? 'COOL!', '#a5f3fc', 17);
  } else if (fx.kind === 'skim') {
    playEmberwingSound('skim', volume);
    engine.burst(x, y, '#fb923c', 14, 160, 'spark', 50);
    engine.pop(x + 10, y - 22, fx.text ?? 'SKIM!', '#fdba74', 17);
  } else if (fx.kind === 'power') {
    playEmberwingSound('power', volume);
    engine.flash('#67e8f9', 0.25);
    engine.burst(x, y, '#67e8f9', 26, 210, 'spark', 20);
    engine.pop(200, 140, fx.text ?? 'FROST FEATHER!', '#a5f3fc', 21);
  } else if (fx.kind === 'bad') {
    playEmberwingSound('bad', volume);
    engine.burst(x, y, '#ef4444', 18, 175, 'shard', 200);
    engine.shake(7);
    engine.flash('#ef4444', 0.2);
    engine.pop(x, y - 20, fx.text ?? 'PIPE HIT!', '#fda4af', 18);
  }
}
