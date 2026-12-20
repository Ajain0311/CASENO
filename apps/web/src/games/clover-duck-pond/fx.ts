import type * as Phaser from 'phaser';
import type { TickFx } from '@caseno/shared/gaming';
import { playCloverSound } from './audio';

export function handleCloverPhaserFx(
  scene: Phaser.Scene,
  fx: TickFx,
  volume: number,
  reducedMotion: boolean,
): void {
  playCloverSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;

  if (!reducedMotion && (fx.kind === 'bad' || fx.kind === 'power')) {
    scene.cameras.main.shake(fx.kind === 'bad' ? 180 : 100, fx.kind === 'bad' ? 0.012 : 0.006);
  }
  if (!reducedMotion && fx.kind === 'power') {
    const wave = scene.add.circle(x, y, 22, 0x38bdf8, 0.22).setStrokeStyle(4, 0x34d399, 0.95).setDepth(32);
    scene.tweens.add({ targets: wave, radius: 190, alpha: 0, duration: 340, onComplete: () => wave.destroy() });
  }
  if (fx.text) {
    const color = fx.kind === 'bad' ? '#fecaca' : fx.kind === 'clear' ? '#fde047' : fx.kind === 'power' ? '#a7f3d0' : '#dcfce7';
    const txt = scene.add.text(x, y - 16, fx.text, {
      fontFamily: 'system-ui, sans-serif', fontSize: '14px', fontStyle: 'bold', color, stroke: '#090d16', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(45);
    scene.tweens.add({ targets: txt, y: y - 46, alpha: 0, duration: 500, onComplete: () => txt.destroy() });
  }
}
