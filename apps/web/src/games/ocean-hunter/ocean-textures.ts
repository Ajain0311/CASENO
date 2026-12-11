import type * as Phaser from 'phaser';

interface FishPalette {
  bodyPrimary: string;
  bodySecondary: string;
  fin: string;
  stripe?: string;
}

const SPECIES_PALETTES: Record<string, FishPalette> = {
  clownfish: {
    bodyPrimary: '#ff7a1a',
    bodySecondary: '#ff4d00',
    fin: '#ffd166',
    stripe: '#ffffff',
  },
  'neon-tetra': {
    bodyPrimary: '#00f5d4',
    bodySecondary: '#00bbf9',
    fin: '#f15bb5',
    stripe: '#ff4d6d',
  },
  lionfish: {
    bodyPrimary: '#e63946',
    bodySecondary: '#a4161a',
    fin: '#ffb703',
    stripe: '#fff1e6',
  },
  puffer: {
    bodyPrimary: '#ffd166',
    bodySecondary: '#f4a261',
    fin: '#e76f51',
  },
  'manta-ray': {
    bodyPrimary: '#06d6a0',
    bodySecondary: '#118ab2',
    fin: '#80ffdb',
  },
  'golden-koi': {
    bodyPrimary: '#ffbe0b',
    bodySecondary: '#fb5607',
    fin: '#fff3b0',
    stripe: '#ff006e',
  },
};

function makeCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): void {
  if (scene.textures.exists(key)) return;
  const canvasTex = scene.textures.createCanvas(key, width, height);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.clearRect(0, 0, width, height);
  draw(ctx, width, height);
  canvasTex.refresh();
}

export function registerOceanHunterTextures(scene: Phaser.Scene): void {
  // 1. Fish species textures (drawn facing RIGHT)
  for (const [speciesId, palette] of Object.entries(SPECIES_PALETTES)) {
    const isManta = speciesId === 'manta-ray';
    const isPuffer = speciesId === 'puffer';
    const w = isManta ? 110 : 88;
    const h = isManta ? 78 : 58;

    makeCanvasTexture(scene, `fish-${speciesId}`, w, h, (ctx) => {
      const cx = w * 0.52;
      const cy = h * 0.5;

      // Tail fin
      ctx.fillStyle = palette.fin;
      ctx.beginPath();
      ctx.moveTo(cx - 22, cy);
      ctx.lineTo(6, cy - 16);
      ctx.lineTo(12, cy);
      ctx.lineTo(6, cy + 16);
      ctx.closePath();
      ctx.fill();

      // Dorsal & ventral fins
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 12);
      ctx.quadraticCurveTo(cx + 2, cy - 26, cx + 12, cy - 10);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - 4, cy + 12);
      ctx.quadraticCurveTo(cx + 3, cy + 24, cx + 10, cy + 10);
      ctx.fill();

      // Main body gradient
      const grad = ctx.createLinearGradient(cx - 24, cy - 18, cx + 26, cy + 18);
      grad.addColorStop(0, palette.bodyPrimary);
      grad.addColorStop(1, palette.bodySecondary);
      ctx.fillStyle = grad;

      if (isManta) {
        ctx.beginPath();
        ctx.moveTo(cx + 34, cy);
        ctx.quadraticCurveTo(cx + 6, cy - 34, cx - 22, cy - 8);
        ctx.lineTo(cx - 14, cy);
        ctx.lineTo(cx - 22, cy + 8);
        ctx.quadraticCurveTo(cx + 6, cy + 34, cx + 34, cy);
        ctx.closePath();
        ctx.fill();
      } else if (isPuffer) {
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = palette.fin;
        ctx.lineWidth = 2;
        for (let a = 0; a < 10; a += 1) {
          const ang = (a / 10) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * 18, cy + Math.sin(ang) * 18);
          ctx.lineTo(cx + Math.cos(ang) * 24, cy + Math.sin(ang) * 24);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.ellipse(cx, cy, 24, 15, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Optional stripes
      if (palette.stripe) {
        ctx.fillStyle = palette.stripe;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(cx - 6, cy - 12, 5, 24);
        ctx.fillRect(cx + 7, cy - 10, 4, 20);
        ctx.globalAlpha = 1;
      }

      // Highlight sheen
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy - 6, 12, 4, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + 14, cy - 3, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#091526';
      ctx.beginPath();
      ctx.arc(cx + 15.2, cy - 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 2. Boss Kraken texture
  makeCanvasTexture(scene, 'boss-kraken', 180, 140, (ctx) => {
    const cx = 92;
    const cy = 64;

    // Tentacles
    ctx.strokeStyle = '#7b2cbf';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 14, cy + 20);
      ctx.quadraticCurveTo(cx + i * 24, cy + 44, cx + i * 28, cy + 64);
      ctx.stroke();
    }

    // Mantle
    const grad = ctx.createRadialGradient(cx - 10, cy - 18, 8, cx, cy, 54);
    grad.addColorStop(0, '#c77dff');
    grad.addColorStop(0.55, '#7b2cbf');
    grad.addColorStop(1, '#3c096c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 6, 46, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crown fins
    ctx.fillStyle = '#ff9e00';
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy - 22);
    ctx.lineTo(cx - 60, cy - 42);
    ctx.lineTo(cx - 24, cy - 34);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 38, cy - 22);
    ctx.lineTo(cx + 60, cy - 42);
    ctx.lineTo(cx + 24, cy - 34);
    ctx.closePath();
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = '#ffbe0b';
    ctx.beginPath();
    ctx.ellipse(cx - 16, cy + 4, 7, 5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(cx + 16, cy + 4, 7, 5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10002b';
    ctx.beginPath();
    ctx.arc(cx - 16, cy + 4, 2.5, 0, Math.PI * 2);
    ctx.arc(cx + 16, cy + 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // 2b. Ink Octopus (faces right; tentacles trail left)
  makeCanvasTexture(scene, 'fish-octopus', 100, 80, (ctx) => {
    const cx = 62;
    const cy = 34;
    ctx.strokeStyle = '#be185d';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i += 1) {
      const oy = cy - 10 + i * 6;
      ctx.beginPath();
      ctx.moveTo(cx - 14, oy);
      ctx.bezierCurveTo(cx - 30, oy + 10, cx - 40, oy - 8, cx - 54, oy + (i % 2 === 0 ? 14 : 2));
      ctx.stroke();
    }
    const grad = ctx.createRadialGradient(cx + 2, cy - 10, 4, cx, cy, 30);
    grad.addColorStop(0, '#f9a8d4');
    grad.addColorStop(0.6, '#ec4899');
    grad.addColorStop(1, '#9d174d');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 26, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy - 12, 12, 5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + 10, cy - 2, 6, 0, Math.PI * 2);
    ctx.arc(cx - 6, cy - 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 1, 3, 0, Math.PI * 2);
    ctx.arc(cx - 4, cy - 1, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  // 2c. Shock Jellyfish hazard (do NOT shoot)
  makeCanvasTexture(scene, 'fish-jellyfish', 64, 72, (ctx) => {
    const cx = 32;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 7, 34);
      ctx.bezierCurveTo(cx + i * 9 + 5, 46, cx + i * 7 - 5, 56, cx + i * 8, 68);
      ctx.stroke();
    }
    const grad = ctx.createRadialGradient(cx, 20, 4, cx, 26, 28);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
    grad.addColorStop(0.6, 'rgba(250, 204, 21, 0.75)');
    grad.addColorStop(1, 'rgba(234, 88, 12, 0.7)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, 28, 24, Math.PI, 0);
    ctx.quadraticCurveTo(cx + 12, 38, cx, 34);
    ctx.quadraticCurveTo(cx - 12, 38, cx - 24, 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, 28, 24, Math.PI, 0);
    ctx.stroke();
    // Bolt warning glyph
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(cx + 3, 10);
    ctx.lineTo(cx - 6, 26);
    ctx.lineTo(cx, 26);
    ctx.lineTo(cx - 3, 40);
    ctx.lineTo(cx + 7, 22);
    ctx.lineTo(cx + 1, 22);
    ctx.closePath();
    ctx.fill();
  });

  // 3. Cannon turret base & barrel
  makeCanvasTexture(scene, 'cannon-base', 96, 56, (ctx) => {
    const grad = ctx.createLinearGradient(0, 8, 0, 56);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(48, 48, 36, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  makeCanvasTexture(scene, 'cannon-barrel', 40, 74, (ctx) => {
    const grad = ctx.createLinearGradient(8, 0, 32, 0);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.5, '#7dd3fc');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(11, 8, 18, 56, 6);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(9, 6, 22, 9);
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(20, 8, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // 4. Plasma bolt projectile
  makeCanvasTexture(scene, 'plasma-bolt', 24, 24, (ctx) => {
    const grad = ctx.createRadialGradient(12, 12, 2, 12, 12, 11);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#38bdf8');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(12, 12, 11, 0, Math.PI * 2);
    ctx.fill();
  });

  // 5. Bubble particle
  makeCanvasTexture(scene, 'bubble-particle', 18, 18, (ctx) => {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(9, 9, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(6.5, 6.5, 2, 0, Math.PI * 2);
    ctx.fill();
  });
}
