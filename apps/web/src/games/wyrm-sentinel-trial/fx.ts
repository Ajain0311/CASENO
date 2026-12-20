import type * as Phaser from 'phaser';
import type { TickFx } from '@caseno/shared/gaming';
import { playWyrmSound } from './audio';

export function handleWyrmPhaserFx(
  scene: Phaser.Scene,
  fx: TickFx,
  volume: number,
  reducedMotion: boolean,
): void {
  playWyrmSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;

  if (!reducedMotion && (fx.kind === 'bad' || fx.kind === 'clear')) {
    scene.cameras.main.shake(fx.kind === 'bad' ? 180 : 120, fx.kind === 'bad' ? 0.012 : 0.008);
  }
  if (!reducedMotion && fx.kind === 'clear') {
    const roar = scene.add.circle(x, y, 28, 0xf97316, 0.22).setStrokeStyle(4, 0xfef08a, 0.95).setDepth(32);
    scene.tweens.add({
      targets: roar,
      radius: 230,
      alpha: 0,
      duration: 340,
      onComplete: () => roar.destroy(),
    });
  }
  if (fx.text) {
    const color =
      fx.kind === 'bad' ? '#fecaca' : fx.kind === 'power' ? '#86efac' : fx.kind === 'clear' ? '#fde047' : '#fed7aa';
    const txt = scene.add
      .text(x, y - 18, fx.text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color,
        stroke: '#090d16',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(45);
    scene.tweens.add({
      targets: txt,
      y: y - 46,
      alpha: 0,
      duration: 500,
      onComplete: () => txt.destroy(),
    });
  }
}
