export interface StarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  shape: 'circle' | 'spark' | 'shard';
  rot: number;
  vrot: number;
}

export interface StarRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  age: number;
  maxAge: number;
  color: string;
  width: number;
}

export interface StarPopText {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
  size: number;
}

/**
 * Lightweight cosmetic FX manager for upgraded Star games (particles, rings, floating text,
 * screen shake, and cosmetic hit-stop). Never affects simulation state.
 */
export class StarFxEngine {
  particles: StarParticle[] = [];
  rings: StarRing[] = [];
  pops: StarPopText[] = [];
  shakeAmt = 0;
  hitStopMs = 0;
  flashAlpha = 0;
  flashColor = '#ffffff';

  constructor(private readonly reducedMotion: boolean) {}

  burst(
    x: number,
    y: number,
    color: string,
    count = 14,
    speed = 160,
    shape: StarParticle['shape'] = 'circle',
    gravity = 120,
  ): void {
    const n = this.reducedMotion ? Math.min(count, 4) : count;
    for (let i = 0; i < n && this.particles.length < 360; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.75);
      const maxLife = 0.35 + Math.random() * 0.38;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - (gravity > 0 ? 30 : 0),
        gravity,
        life: maxLife,
        maxLife,
        color,
        size: 2.2 + Math.random() * 3.4,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
      });
    }
  }

  ring(x: number, y: number, color: string, maxR = 46, width = 3): void {
    if (this.reducedMotion || this.rings.length >= 24) return;
    this.rings.push({ x, y, r: 6, maxR, age: 0, maxAge: 0.42, color, width });
  }

  pop(x: number, y: number, text: string, color = '#fff7db', size = 18): void {
    if (!text || this.pops.length >= 24) return;
    this.pops.push({ x, y, text, color, age: 0, maxAge: 0.72, size });
  }

  shake(amount: number): void {
    if (this.reducedMotion) return;
    this.shakeAmt = Math.min(14, Math.max(this.shakeAmt, amount));
  }

  hitStop(ms: number): void {
    if (this.reducedMotion) return;
    this.hitStopMs = Math.min(90, Math.max(this.hitStopMs, ms));
  }

  flash(color: string, alpha = 0.28): void {
    if (this.reducedMotion) return;
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  update(dtSec: number): void {
    if (this.hitStopMs > 0) {
      this.hitStopMs = Math.max(0, this.hitStopMs - dtSec * 1000);
    }
    this.shakeAmt = Math.max(0, this.shakeAmt - dtSec * 38);
    this.flashAlpha = Math.max(0, this.flashAlpha - dtSec * 1.8);

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i]!;
      p.life -= dtSec;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.rot += p.vrot * dtSec;
    }

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i]!;
      r.age += dtSec;
      if (r.age >= r.maxAge) {
        this.rings.splice(i, 1);
        continue;
      }
      const p = r.age / r.maxAge;
      r.r = 6 + (r.maxR - 6) * (1 - Math.pow(1 - p, 2));
    }

    for (let i = this.pops.length - 1; i >= 0; i -= 1) {
      const pop = this.pops[i]!;
      pop.age += dtSec;
      if (pop.age >= pop.maxAge) {
        this.pops.splice(i, 1);
        continue;
      }
      pop.y -= 36 * dtSec;
    }
  }

  draw(g: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.flashAlpha > 0.01) {
      g.save();
      g.globalAlpha = this.flashAlpha;
      g.fillStyle = this.flashColor;
      g.fillRect(0, 0, w, h);
      g.restore();
    }

    for (const r of this.rings) {
      const alpha = Math.max(0, 1 - r.age / r.maxAge);
      g.save();
      g.globalAlpha = alpha * 0.85;
      g.strokeStyle = r.color;
      g.lineWidth = r.width * alpha + 0.5;
      g.beginPath();
      g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      g.save();
      g.globalAlpha = alpha;
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      if (p.shape === 'spark') {
        g.fillRect(-p.size * 1.3, -p.size * 0.35, p.size * 2.6, p.size * 0.7);
      } else if (p.shape === 'shard') {
        g.beginPath();
        g.moveTo(-p.size, -p.size * 0.6);
        g.lineTo(p.size, 0);
        g.lineTo(-p.size * 0.3, p.size);
        g.closePath();
        g.fill();
      } else {
        g.beginPath();
        g.arc(0, 0, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    for (const pop of this.pops) {
      const t = pop.age / pop.maxAge;
      const alpha = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
      const scale = t < 0.16 ? 0.75 + (t / 0.16) * 0.35 : 1.1 - t * 0.1;
      g.save();
      g.globalAlpha = alpha;
      g.translate(pop.x, pop.y);
      g.scale(scale, scale);
      g.font = `900 ${pop.size}px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = Math.max(3, pop.size * 0.18);
      g.strokeStyle = 'rgba(6, 10, 20, 0.85)';
      g.strokeText(pop.text, 0, 0);
      g.fillStyle = pop.color;
      g.fillText(pop.text, 0, 0);
      g.restore();
    }
  }
}

export function drawWorldBackdrop(
  g: CanvasRenderingContext2D,
  world: HTMLImageElement,
  w: number,
  h: number,
  tintTop: string,
  tintBottom: string,
  panX = 0,
  panY = 0,
  zoom = 1.14,
): void {
  const scale = Math.max(w / world.width, h / world.height) * zoom;
  const dw = world.width * scale;
  const dh = world.height * scale;
  const maxDx = Math.max(0, (dw - w) / 2);
  const maxDy = Math.max(0, (dh - h) / 2);
  const dx = (w - dw) / 2 + Math.max(-maxDx, Math.min(maxDx, panX));
  const dy = (h - dh) / 2 + Math.max(-maxDy, Math.min(maxDy, panY));
  g.drawImage(world, dx, dy, dw, dh);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, tintTop);
  grad.addColorStop(1, tintBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

export function drawCutoutSprite(
  g: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle = 0,
  alpha = 1,
  glowColor?: string,
  glowBlur = 12,
): void {
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  g.rotate(angle);
  if (glowColor) {
    g.shadowColor = glowColor;
    g.shadowBlur = glowBlur;
  }
  const scale = Math.min(w / image.width, h / image.height);
  const sw = image.width * scale;
  const sh = image.height * scale;
  g.drawImage(image, -sw / 2, -sh / 2, sw, sh);
  g.restore();
}

export function drawOutlinedText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  fill = '#fff7db',
  stroke = 'rgba(7, 11, 20, 0.86)',
  align: CanvasTextAlign = 'center',
  fontFamily = 'system-ui, sans-serif',
): void {
  g.save();
  g.font = `800 ${size}px ${fontFamily}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.strokeStyle = stroke;
  g.lineWidth = Math.max(2.5, size * 0.14);
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
  g.restore();
}

export function drawShadowEllipse(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.42,
): void {
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = '#030611';
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function drawLightShafts(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  color: string,
  count = 3,
): void {
  g.save();
  for (let i = 0; i < count; i += 1) {
    const phase = time * 0.35 + i * 2.1;
    const x0 = w * (0.15 + 0.35 * i) + Math.sin(phase) * 28;
    const topW = 36 + i * 10;
    const botW = 92 + i * 18;
    const grad = g.createLinearGradient(x0, 0, x0 + 40, h * 0.85);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x0 - topW / 2, 0);
    g.lineTo(x0 + topW / 2, 0);
    g.lineTo(x0 + 40 + botW / 2, h * 0.85);
    g.lineTo(x0 + 40 - botW / 2, h * 0.85);
    g.closePath();
    g.fill();
  }
  g.restore();
}
