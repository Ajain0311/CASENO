import type * as Phaser from 'phaser';
import type { TickFx } from '@caseno/shared/gaming';
import { playOutpostSound } from './audio';

export function handleOutpostPhaserFx(
  scene: Phaser.Scene,
  fx: TickFx,
  volume: number,
  reducedMotion: boolean,
): void {
  playOutpostSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;

  if (!reducedMotion && (fx.kind === 'bad' || fx.kind === 'clear')) {
    scene.cameras.main.shake(fx.kind === 'bad' ? 200 : 100, fx.kind === 'bad' ? 0.013 : 0.006);
  }
  if (!reducedMotion && fx.kind === 'power') {
    const pulse = scene.add.circle(480, 280, 28, 0x06b6d4, 0.2).setStrokeStyle(4, 0x67e8f9, 0.95).setDepth(32);
    scene.tweens.add({
      targets: pulse,
      radius: 420,
      alpha: 0,
      duration: 380,
      onComplete: () => pulse.destroy(),
    });
  }
  if (fx.text) {
    const color =
      fx.kind === 'bad' ? '#fecaca' : fx.kind === 'power' ? '#a5f3fc' : fx.kind === 'clear' ? '#fef08a' : '#e0f2fe';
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
