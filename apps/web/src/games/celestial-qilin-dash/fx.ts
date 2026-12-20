import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playQilinSound } from './audio';
import { qilinLaneX } from './scene';

export function handleQilinFx(fx: TickFx, engine: StarFxEngine, volume: number, bellChain: number): void {
  const x = typeof fx.x === 'number' && fx.x <= 2 ? qilinLaneX(fx.x, 0.88) : 200;
  const y = fx.y ?? 390;

  if (fx.kind === 'vault') {
    playQilinSound('vault', volume);
    engine.burst(x, y + 15, '#e0f2fe', 10, 110, 'circle', 60);
  } else if (fx.kind === 'bell') {
    playQilinSound('bell', volume, bellChain);
    engine.burst(x, y, '#fde047', 16, 175, 'spark', 40);
    engine.ring(x, y, '#fef08a', 54, 2.8);
    engine.pop(x, y - 20, fx.text ?? 'BELL!', '#fde047', 18);
  } else if (fx.kind === 'chime') {
    playQilinSound('chime', volume);
    engine.flash('#fde047', 0.24);
    engine.burst(x, y, '#fef08a', 28, 220, 'spark', 20);
    engine.ring(x, y, '#fde047', 96, 4);
    engine.hitStop(35);
    engine.pop(200, 145, fx.text ?? 'HARMONY!', '#fef08a', 22);
  } else if (fx.kind === 'ribbon' || fx.kind === 'power') {
    playQilinSound(fx.kind, volume);
    engine.burst(x, y, '#7dd3fc', 20, 180, 'spark', 30);
    engine.pop(200, 170, fx.text ?? '', '#bae6fd', 19);
  } else if (fx.kind === 'save') {
    playQilinSound('save', volume);
    engine.burst(x, y, '#f8fafc', 18, 170, 'circle', 40);
    engine.pop(x, y - 24, 'CLOUD SAVE!', '#e0f2fe', 18);
  } else if (fx.kind === 'clear') {
    playQilinSound('clear', volume);
    engine.pop(x, y - 24, fx.text ?? '', '#fef3c7', 15);
  } else if (fx.kind === 'bad') {
    playQilinSound('bad', volume);
    engine.burst(x, y, '#fb7185', 16, 160, 'shard', 180);
    engine.shake(7);
    engine.flash('#fb7185', 0.18);
    engine.pop(x, y - 20, fx.text ?? 'SLIPPED!', '#fda4af', 18);
  }
}
