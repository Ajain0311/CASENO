import type { TickFx } from '@caseno/shared/gaming';
import type { StarFxEngine } from '../star-kit/canvas-fx';
import { playEmberImpSound } from './audio';

export function handleEmberImpFx(fx: TickFx, engine: StarFxEngine, volume: number): void {
  const x = fx.x ?? 86;
  const y = fx.y ?? 270;

  if (fx.kind === 'thrust') {
    playEmberImpSound('thrust', volume);
    engine.burst(x - 16, y + 18, '#fb923c', 5, 85, 'spark', 60);
  } else if (fx.kind === 'pot') {
    playEmberImpSound('pot', volume);
    engine.burst(x, y, '#f59e0b', 18, 180, 'shard', 220);
    engine.ring(x, y, '#fde68a', 46, 2.5);
    engine.hitStop(28);
    engine.pop(x, y - 18, fx.text ?? '', '#fde68a', 17);
  } else if (fx.kind === 'skim') {
    playEmberImpSound('skim', volume);
    engine.burst(x, y, '#fef08a', 14, 160, 'spark', 40);
    engine.pop(x + 12, y - 22, fx.text ?? 'SKIM!', '#fef08a', 16);
  } else if (fx.kind === 'spark') {
    playEmberImpSound('spark', volume);
    engine.burst(x, y, '#fde047', 10, 120, 'circle', 30);
    engine.pop(x, y - 14, fx.text ?? '', '#fde047', 15);
  } else if (fx.kind === 'power') {
    playEmberImpSound('power', volume);
    engine.flash('#38bdf8', 0.25);
    engine.burst(x, y, '#38bdf8', 26, 210, 'spark', 40);
    engine.ring(x, y, '#7dd3fc', 88, 4);
    engine.pop(200, 130, fx.text ?? 'INFERNO SHIELD!', '#7dd3fc', 21);
  } else if (fx.kind === 'smash') {
    playEmberImpSound('smash', volume);
    engine.burst(x, y, '#7dd3fc', 20, 220, 'shard', 180);
    engine.shake(6);
    engine.pop(x + 10, y - 20, fx.text ?? '', '#7dd3fc', 19);
  } else if (fx.kind === 'clear') {
    playEmberImpSound('clear', volume);
    engine.pop(x, y - 20, fx.text ?? '', '#fed7aa', 15);
  } else if (fx.kind === 'bad') {
    playEmberImpSound('bad', volume);
    engine.burst(x, y, '#fb7185', 16, 170, 'shard', 200);
    engine.shake(7);
    engine.flash('#ef4444', 0.2);
    engine.pop(x, y - 16, fx.text ?? 'SCORCH!', '#fda4af', 18);
  }
}
