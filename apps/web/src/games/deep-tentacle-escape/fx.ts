import type * as Phaser from 'phaser';
import type { TickFx } from '@caseno/shared/gaming';
import { playTentacleSound } from './audio';

export function handleTentaclePhaserFx(
  scene: Phaser.Scene,
  fx: TickFx,
  volume: number,
  reducedMotion: boolean,
): void {
  playTentacleSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;

  if (!reducedMotion && (fx.kind === 'clear' || fx.kind === 'bad')) {
    scene.cameras.main.shake(fx.kind === 'bad' ? 180 : 130, fx.kind === 'bad' ? 0.012 : 0.008);
  }
  if (!reducedMotion && fx.kind === 'power') {
    const cloud = scene.add.circle(x, y, 22, 0x0f172a, 0.6).setStrokeStyle(3, 0x22d3ee, 0.9).setDepth(30);
    scene.tweens.add({
      targets: cloud,
      radius: 115,
      alpha: 0,
      duration: 320,
      onComplete: () => cloud.destroy(),
    });
  }
  if (fx.text) {
    const color =
      fx.kind === 'bad' ? '#fda4af' : fx.kind === 'power' ? '#67e8f9' : fx.kind === 'clear' ? '#fde047' : '#ffffff';
    const txt = scene.add
      .text(x, y - 16, fx.text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color,
        stroke: '#031322',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(45);
    scene.tweens.add({
      targets: txt,
      y: y - 48,
      alpha: 0,
      duration: 540,
      onComplete: () => txt.destroy(),
    });
  }
}
