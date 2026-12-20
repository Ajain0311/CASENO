import type * as Phaser from 'phaser';
import type { TickFx } from '@caseno/shared/gaming';
import { playImpSound } from './audio';

export function handleImpPhaserFx(
  scene: Phaser.Scene,
  fx: TickFx,
  volume: number,
  reducedMotion: boolean,
): void {
  playImpSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;

  if (!reducedMotion && (fx.kind === 'clear' || fx.kind === 'bad')) {
    scene.cameras.main.shake(fx.kind === 'bad' ? 180 : 120, fx.kind === 'bad' ? 0.012 : 0.007);
  }
  if (!reducedMotion && fx.kind === 'power') {
    const ring = scene.add.circle(x, y, 20, 0xfb923c, 0).setStrokeStyle(4, 0xfde047, 0.95).setDepth(30);
    scene.tweens.add({
      targets: ring,
      radius: 120,
      alpha: 0,
      duration: 280,
      onComplete: () => ring.destroy(),
    });
  }
  if (fx.text) {
    const color =
      fx.kind === 'bad' ? '#fecaca' : fx.kind === 'power' ? '#7dd3fc' : fx.kind === 'clear' ? '#fde047' : '#ffffff';
    const txt = scene.add
      .text(x, y - 16, fx.text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color,
        stroke: '#090d16',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(45);
    scene.tweens.add({
      targets: txt,
      y: y - 48,
      alpha: 0,
      duration: 520,
      onComplete: () => txt.destroy(),
    });
  }
}
