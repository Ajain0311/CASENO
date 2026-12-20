import type * as Phaser from 'phaser';
import type { TickFx } from '@caseno/shared/gaming';
import { playLanternSound } from './audio';

export function handleLanternPhaserFx(scene: Phaser.Scene, fx: TickFx, volume: number, reducedMotion: boolean): void {
  playLanternSound(fx.kind, volume);
  const x = fx.x ?? 480, y = fx.y ?? 280;
  if (!reducedMotion && (fx.kind === 'bad' || fx.kind === 'clear')) {
    scene.cameras.main.shake(fx.kind === 'bad' ? 180 : 120, fx.kind === 'bad' ? 0.012 : 0.007);
  }
  if (!reducedMotion && (fx.kind === 'power' || fx.kind === 'clear')) {
    const wave = scene.add.circle(x, y, 22, fx.kind === 'clear' ? 0xfacc15 : 0x38bdf8, 0.22).setStrokeStyle(4, 0xfef08a, 0.95).setDepth(32);
    scene.tweens.add({ targets: wave, radius: 195, alpha: 0, duration: 340, onComplete: () => wave.destroy() });
  }
  if (fx.text) {
    const color = fx.kind === 'bad' ? '#fecaca' : fx.kind === 'clear' ? '#fde047' : fx.kind === 'power' ? '#a7f3d0' : '#ffffff';
    const txt = scene.add.text(x, y - 16, fx.text, { fontFamily: 'system-ui, sans-serif', fontSize: '14px', fontStyle: 'bold', color, stroke: '#090d16', strokeThickness: 4 }).setOrigin(0.5).setDepth(45);
    scene.tweens.add({ targets: txt, y: y - 46, alpha: 0, duration: 500, onComplete: () => txt.destroy() });
  }
}
