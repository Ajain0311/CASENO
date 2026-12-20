import { type Art, note, sprite, vista } from '../../kit/materials';
import { path } from '../../kit/scenery';
import {
  GALAXY_DEFENDER,
  GD_BARREL,
  GD_CX,
  GD_CY,
  GD_H,
  GD_PLANET_R,
  GD_SHIELD_R,
  GD_W,
  type GalaxyDefenderConfig,
  type GalaxyDefenderEnemy,
  type GalaxyDefenderSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { ShootInputBudget } from './input-budget';

interface Star {
  x: number;
  y: number;
  r: number;
  tw: number;
}

interface Ui {
  stars: Star[];
  /** Desired aim (client-side); sent to the sim from tick() at most once per step. */
  aimX: number;
  aimY: number;
  sentX: number;
  sentY: number;
  pressed: boolean;
  keyFire: boolean;
  sentFire: boolean;
  pendingNova: boolean;
  lastAimMs: number;
  budget: ShootInputBudget;
  keyAng: number;
  hoverX: number;
  hoverY: number;
  banner: { text: string; at: number } | null;
  shieldFlash: number;
  novaFlash: number;
  lastShotSfx: number;
  shapes: Map<number, number[]>;
}

const NOVA_BTN = { x: GD_W - 74, y: GD_H - 74, w: 60, h: 60 };
const inNova = (x: number, y: number) =>
  x >= NOVA_BTN.x && x <= NOVA_BTN.x + NOVA_BTN.w && y >= NOVA_BTN.y && y <= NOVA_BTN.y + NOVA_BTN.h;
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
const KIND_COLOR = ['#cbd5e1', '#a8a29e', '#e879f9', '#fb923c', '#f43f5e'];

function rockShape(ui: Ui, id: number): number[] {
  let s = ui.shapes.get(id);
  if (!s) {
    s = [];
    for (let i = 0; i < 9; i += 1) s.push(0.75 + Math.random() * 0.35);
    ui.shapes.set(id, s);
    if (ui.shapes.size > 300) ui.shapes.delete(ui.shapes.keys().next().value as number);
  }
  return s;
}

export function create(art: Art) {
  function drawEnemy(g: CanvasRenderingContext2D, e: GalaxyDefenderEnemy, ui: Ui, t: number): void {
    const flash = e.flash > 0;
    if (e.kind === 0 || e.kind === 1) {
      const shape = rockShape(ui, e.id);
      const rot = t / (e.kind === 0 ? 700 : 1400) + e.id;
      g.beginPath();
      for (let i = 0; i < shape.length; i += 1) {
        const a = rot + (i / shape.length) * Math.PI * 2;
        const rr = e.r * shape[i]!;
        const px = e.x + Math.cos(a) * rr;
        const py = e.y + Math.sin(a) * rr;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();

      g.fillStyle = flash ? '#fff' : e.kind === 0 ? '#789dd6' : '#cc5447';
      g.fill();
      g.strokeStyle = '#fff1cf';
      g.lineWidth = 1.2;
      g.stroke();
      g.save();
      g.clip();
      g.translate(e.x, e.y);
      g.rotate(rot);
      g.scale(e.r / 20, e.r / 20);
      path(g, 'M-21 -9 5 -22 -7 1 17 22 -19 18Z', '#24194388');
      path(g, 'M-15 -7 6 -15 1 -1 8 12 -6 4Z', e.kind ? '#ffc454' : '#d6ffff');
      g.restore();
      if (e.kind === 1) {
        circle(g, e.x - e.r * 0.3, e.y - e.r * 0.2, e.r * 0.22, 'rgba(0,0,0,0.25)');
        circle(g, e.x + e.r * 0.35, e.y + e.r * 0.25, e.r * 0.15, 'rgba(0,0,0,0.25)');
        // Fire trail while it falls
        g.globalAlpha = 0.35;
        circle(g, e.x - e.vx * 0.12, e.y - e.vy * 0.12, e.r * 0.8, '#f97316');
        g.globalAlpha = 1;
      }
      return;
    }
    const dx = GD_CX - e.x;
    const dy = GD_CY - e.y;
    const ang = Math.atan2(dy, dx);
    if (e.kind === 2) {
      sprite(g, art.prop, e.x, e.y, e.r * 2.5, e.r * 2.5, ang + Math.PI / 2, flash ? 0.55 : 1);
      return;
    }
    g.save();
    g.translate(e.x, e.y);
    if (e.kind === 3) {
      g.rotate(ang);
      g.fillStyle = flash ? '#fff' : '#f97316';
      g.beginPath();
      g.moveTo(13, 0);
      g.lineTo(-6, -8);
      g.lineTo(-2, 0);
      g.lineTo(-6, 8);
      g.closePath();
      g.fill();
      g.globalAlpha = 0.7;
      circle(g, -8, 0, 3 + Math.random() * 2, '#fde047');
      g.globalAlpha = 1;
    } else {
      // Mothership: saucer + dome + rotating lights
      const grd = g.createLinearGradient(0, -20, 0, 20);
      grd.addColorStop(0, flash ? '#ffffff' : '#fda4af');
      grd.addColorStop(1, flash ? '#ffe4e6' : '#881337');
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(0, 4, e.r, e.r * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(125,211,252,0.85)';
      g.beginPath();
      g.ellipse(0, -6, e.r * 0.45, e.r * 0.38, 0, Math.PI, 0);
      g.fill();
      for (let i = 0; i < 8; i += 1) {
        const a = t / 400 + (i * Math.PI) / 4;
        circle(g, Math.cos(a) * e.r * 0.8, 4 + Math.sin(a) * e.r * 0.3, 3, i % 2 ? '#fde047' : '#f472b6');
      }
      g.restore();
      const w = 80;
      rrect(g, e.x - w / 2, e.y - e.r - 16, w, 6, 3, 'rgba(15,23,42,0.8)');
      rrect(g, e.x - w / 2, e.y - e.r - 16, (w * Math.max(0, e.hp)) / e.maxHp, 6, 3, '#f43f5e');
      return;
    }
    g.restore();
  }

  const client: TickClientGame<GalaxyDefenderConfig, GalaxyDefenderSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [280, 420, 560], 0.12, 0.065, 1540),
    def: GALAXY_DEFENDER,
    backdrop: '#040611',
    initUi: () => {
      const stars: Star[] = [];
      for (let i = 0; i < 140; i += 1)
        stars.push({
          x: Math.random() * GD_W,
          y: Math.random() * GD_H,
          r: Math.random() * 1.4 + 0.3,
          tw: Math.random() * 6,
        });
      return {
        stars,
        aimX: GD_CX,
        aimY: GD_CY - 120,
        sentX: GD_CX,
        sentY: GD_CY - 120,
        pressed: false,
        keyFire: false,
        sentFire: false,
        pendingNova: false,
        lastAimMs: -1000,
        budget: new ShootInputBudget(),
        keyAng: -Math.PI / 2,
        hoverX: GD_CX,
        hoverY: GD_CY - 120,
        banner: null,
        shieldFlash: 0,
        novaFlash: 0,
        lastShotSfx: 0,
        shapes: new Map(),
      };
    },
    // Pointer/keyboard handlers only record intent; tick() turns it into budgeted inputs.
    pointerDown: (_s, p, ui) => {
      if (inNova(p.x, p.y)) {
        ui.pendingNova = true;
        return null;
      }
      ui.pressed = true;
      ui.aimX = Math.round(p.x);
      ui.aimY = Math.round(p.y);
      ui.hoverX = p.x;
      ui.hoverY = p.y;
      return null;
    },
    pointerMove: (_s, p, ui) => {
      ui.hoverX = p.x;
      ui.hoverY = p.y;
      if (ui.pressed) {
        ui.aimX = Math.round(p.x);
        ui.aimY = Math.round(p.y);
      }
    },
    pointerUp: (_s, _p, ui) => {
      ui.pressed = false;
    },
    keyDown: (_s, key, ui) => {
      if (key === ' ') ui.keyFire = true;
      else if (key === 'n' || key === 'N' || key === 'Shift') ui.pendingNova = true;
    },
    keyUp: (_s, key, ui) => {
      if (key === ' ') ui.keyFire = false;
    },
    tick: (sim, ui, keys) => {
      const left = keys.has('ArrowLeft') || keys.has('a') || keys.has('A');
      const right = keys.has('ArrowRight') || keys.has('d') || keys.has('D');
      if (left !== right) {
        ui.keyAng += (right ? 1 : -1) * 0.065;
        ui.aimX = Math.round(GD_CX + Math.cos(ui.keyAng) * 170);
        ui.aimY = Math.round(GD_CY + Math.sin(ui.keyAng) * 170);
        ui.hoverX = ui.aimX;
        ui.hoverY = ui.aimY;
      }
      const t = sim.elapsedMs;
      const out: TickInputTuple[] = [];
      if (ui.pendingNova && ui.budget.can(t, false)) {
        ui.pendingNova = false;
        out.push([3]);
      }
      const wantFire = ui.pressed || ui.keyFire;
      if (wantFire !== ui.sentFire && ui.budget.can(t, false, out.length + 1)) {
        ui.sentFire = wantFire;
        if (wantFire) {
          ui.sentX = ui.aimX;
          ui.sentY = ui.aimY;
          ui.lastAimMs = t;
          out.push([1, ui.aimX, ui.aimY]);
        } else out.push([2]);
      } else if (
        Math.abs(ui.aimX - ui.sentX) + Math.abs(ui.aimY - ui.sentY) >= 8 &&
        t - ui.lastAimMs >= 80 &&
        ui.budget.can(t, true, out.length + 1)
      ) {
        ui.sentX = ui.aimX;
        ui.sentY = ui.aimY;
        ui.lastAimMs = t;
        out.push([0, ui.aimX, ui.aimY]);
      }
      return out.length ? ui.budget.use(t, out) : null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
    hud: (sim) => [
      { label: 'Wave', value: sim.wave, tone: 'accent' },
      {
        label: 'Shield',
        value: `${Math.round((sim.shield / sim.shieldMax) * 100)}%`,
        tone: sim.shield < sim.shieldMax * 0.3 ? 'bad' : 'good',
      },
      { label: 'Combo', value: `x${sim.multiplier}` },
      { label: 'Nova', value: sim.novas },
    ],
    onFx: (fx, api, _sim, ui) => {
      const x = fx.x ?? GD_CX;
      const y = fx.y ?? GD_CY;
      const pan = (x / (GD_CX * 2)) * 2 - 1;
      const t = now();
      switch (fx.kind) {
        case 'shot':
          if (t - ui.lastShotSfx > 90) {
            ui.lastShotSfx = t;
            api.gameSfx?.('plasmaShot', { pan });
          }
          break;
        case 'kill': {
          const k = fx.v ?? 0;
          api.burst(x, y, KIND_COLOR[k] ?? '#fff', k === 4 ? 60 : k === 1 ? 22 : 14, k === 4 ? 280 : 170);
          api.burst(x, y, '#fde68a', 6, 90);
          api.gameSfx?.('enemyHit', { pan, volumeScale: k === 4 || k === 1 ? 1.15 : 0.85 });
          if (k === 1) api.shake(4);
          break;
        }
        case 'pts':
          api.pop(
            x,
            y - 14,
            fx.text ?? '',
            (fx.v ?? 0) >= 100 ? '#fde047' : '#e0f2fe',
            (fx.v ?? 0) >= 100 ? 22 : 15,
          );
          break;
        case 'hurt':
          api.burst(x, y, '#fef3c7', 4, 90);
          api.gameSfx?.('enemyHit', { pan, volumeScale: 0.65 });
          break;
        case 'impact':
          api.burst(x, y, '#38bdf8', 18, 200);
          break;
        case 'shield':
          ui.shieldFlash = t;
          api.sfx('bad');
          api.shake(6);
          break;
        case 'zap':
          api.burst(x, y, '#fca5a5', 6, 80);
          api.gameSfx?.('crystalPickup', { pan });
          break;
        case 'wave':
          ui.banner = { text: fx.text ?? '', at: t };
          api.gameSfx?.('waveTransition');
          break;
        case 'boss':
          ui.banner = { text: 'MOTHERSHIP INBOUND', at: t };
          api.gameSfx?.('waveTransition', { pitchShift: 0.75 });
          break;
        case 'bossDown':
          api.burst(x, y, '#f43f5e', 50, 320);
          api.burst(x, y, '#fde047', 40, 220);
          api.shake(16);
          api.gameSfx?.('waveTransition', { pitchShift: 1.25 });
          break;
        case 'nova':
          ui.novaFlash = t;
          api.shake(12);
          api.gameSfx?.('enemyHit', { volumeScale: 1.2 });
          break;
        case 'pickup':
          api.pop(x, y - 18, fx.text ?? '', '#86efac', 18);
          api.gameSfx?.('crystalPickup', { pan });
          api.burst(x, y, '#86efac', 16, 150);
          api.sfx('coin');
          break;
        case 'overheat':
          api.pop(GD_CX, GD_CY + 76, 'OVERHEAT', '#f97316', 18);
          api.sfx('bad');
          break;
        case 'cooled':
          api.sfx('tick');
          break;
        case 'cleared':
          api.pop(x, y, fx.text ?? '', '#fde047', 22);
          api.sfx('great');
          break;
        case 'breach':
          api.burst(GD_CX, GD_CY, '#38bdf8', 60, 300);
          api.shake(20);
          api.sfx('lose');
          break;
        case 'efire':
          if ((fx.v ?? 0) === 4) api.sfx('drop');
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#04032180',
        '#030b19c0',
      );

      for (const s of ui.stars) {
        g.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t / 900 + s.tw));
        g.fillStyle = '#e2e8f0';
        g.fillRect(s.x, s.y, s.r, s.r);
      }
      g.globalAlpha = 1;

      // Animated spiral galaxy arms centered behind planet
      g.save();
      g.translate(GD_CX, GD_CY);
      g.rotate(t * 0.00018);
      for (let arm = 0; arm < 2; arm += 1) {
        g.save();
        g.rotate(arm * Math.PI);
        g.strokeStyle = arm === 0 ? 'rgba(168, 85, 247, 0.16)' : 'rgba(34, 211, 238, 0.14)';
        g.lineWidth = 22;
        g.lineCap = 'round';
        g.beginPath();
        for (let a = 0.4; a < 3.4; a += 0.25) {
          const rr = 48 + a * 68;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (a === 0.4) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.stroke();
        g.restore();
      }
      g.restore();

      // Nova flash
      const nf = (t - ui.novaFlash) / 600;
      if (nf >= 0 && nf < 1) {
        g.globalAlpha = 1 - nf;
        circle(g, GD_CX, GD_CY, 40 + nf * 520, undefined, '#a5f3fc', 18 * (1 - nf) + 2);
        g.globalAlpha = 0.25 * (1 - nf);
        g.fillStyle = '#e0f2fe';
        g.fillRect(0, 0, GD_W, GD_H);
        g.globalAlpha = 1;
      }

      // Aim guide
      const aimAng = Math.atan2(sim.dirY, sim.dirX);
      g.setLineDash([4, 8]);
      g.strokeStyle = 'rgba(125,211,252,0.18)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(GD_CX + sim.dirX * GD_BARREL, GD_CY + sim.dirY * GD_BARREL);
      g.lineTo(GD_CX + sim.dirX * 700, GD_CY + sim.dirY * 700);
      g.stroke();
      g.setLineDash([]);

      // Planet + atmosphere
      const atmo = g.createRadialGradient(GD_CX, GD_CY, GD_PLANET_R * 0.8, GD_CX, GD_CY, GD_PLANET_R * 1.7);
      atmo.addColorStop(0, 'rgba(56,189,248,0.45)');
      atmo.addColorStop(1, 'rgba(56,189,248,0)');
      g.fillStyle = atmo;
      g.beginPath();
      g.arc(GD_CX, GD_CY, GD_PLANET_R * 1.7, 0, Math.PI * 2);
      g.fill();
      circle(g, GD_CX, GD_CY, GD_PLANET_R, gloss(g, GD_CX, GD_CY, GD_PLANET_R, '#5eead4', '#0c4a6e'));
      g.save();
      g.beginPath();
      g.arc(GD_CX, GD_CY, GD_PLANET_R, 0, Math.PI * 2);
      g.clip();
      const drift = (t / 90) % (GD_PLANET_R * 4);
      g.fillStyle = 'rgba(34,197,94,0.55)';
      for (let i = -1; i < 2; i += 1) {
        const bx = GD_CX - GD_PLANET_R * 2 + drift + i * GD_PLANET_R * 4;
        g.beginPath();
        g.ellipse(bx, GD_CY - 8, 16, 9, 0.4, 0, Math.PI * 2);
        g.ellipse(bx + 22, GD_CY + 14, 11, 7, -0.3, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      // Shield
      const sr = sim.shield / sim.shieldMax;
      const hue = Math.round(sr * 190);
      const flash = Math.max(0, 1 - (t - ui.shieldFlash) / 300);
      g.globalAlpha = 0.18 + 0.25 * sr + 0.5 * flash;
      circle(g, GD_CX, GD_CY, GD_SHIELD_R, `hsla(${hue},90%,60%,0.12)`, `hsl(${hue},95%,65%)`, 2 + flash * 3);
      g.globalAlpha = 1;
      // Heat ring
      if (sim.heat > 1) {
        g.strokeStyle = sim.overheated ? '#ef4444' : sim.heat > 70 ? '#f97316' : '#fde047';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(GD_CX, GD_CY, GD_SHIELD_R + 8, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * sim.heat) / 100);
        g.stroke();
      }

      sprite(g, art.hero, GD_CX, GD_CY, 78, 78, aimAng);
      // Turret barrel
      g.save();
      g.translate(GD_CX, GD_CY);
      g.rotate(aimAng);
      const heatCol = sim.overheated ? '#ef4444' : `hsl(${200 - sim.heat * 1.6},80%,${60 + sim.heat * 0.15}%)`;
      rrect(g, 8, -6, GD_BARREL - 4, 12, 4, '#1e293b', heatCol, 2);
      if (sim.tripleMs > 0) {
        rrect(g, 10, -12, GD_BARREL - 12, 4, 2, '#86efac');
        rrect(g, 10, 8, GD_BARREL - 12, 4, 2, '#86efac');
      }
      g.restore();
      circle(g, GD_CX, GD_CY, 14, gloss(g, GD_CX, GD_CY, 14, '#e2e8f0', '#334155'), '#94a3b8', 1.5);

      // Pickups (faceted rotating energy crystals)
      for (const p of sim.pickups) {
        const col = p.kind === 0 ? '#22d3ee' : p.kind === 1 ? '#86efac' : '#c4b5fd';
        const pulse = 1 + 0.12 * Math.sin(t / 120 + p.id);
        g.globalAlpha = p.life < 1500 ? 0.4 + 0.6 * Math.abs(Math.sin(t / 80)) : 1;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.sin(t * 0.003 + p.id) * 0.22);
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.strokeStyle = col;
        g.lineWidth = 2;
        const r = 15 * pulse;
        g.beginPath();
        g.moveTo(0, -r);
        g.lineTo(r * 0.85, 0);
        g.lineTo(0, r);
        g.lineTo(-r * 0.85, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
        label(g, p.kind === 0 ? '+' : p.kind === 1 ? '3x' : 'N', p.x, p.y + 1, 12, col, 'center', 900);
        g.globalAlpha = 1;
      }

      // Enemies
      for (const e of sim.enemies) drawEnemy(g, e, ui, t);

      // Shots (additive glow)
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      for (const s of sim.shots) {
        g.strokeStyle = sim.tripleMs > 0 ? 'rgba(134,239,172,0.9)' : 'rgba(125,211,252,0.95)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.lineTo(s.x - s.vx * 0.022, s.y - s.vy * 0.022);
        g.stroke();
      }
      for (const s of sim.enemyShots) {
        circle(g, s.x, s.y, 6, 'rgba(244,63,94,0.35)');
        circle(g, s.x, s.y, 3, '#fecdd3');
      }
      g.globalCompositeOperation = 'source-over';

      // Crosshair
      const cx = ui.pressed || ui.keyFire ? sim.aimX : ui.hoverX;
      const cy = ui.pressed || ui.keyFire ? sim.aimY : ui.hoverY;
      g.strokeStyle = sim.firing ? '#fde047' : 'rgba(226,232,240,0.6)';
      g.lineWidth = 1.5;
      circle(g, cx, cy, 10, undefined, g.strokeStyle as string, 1.5);
      g.beginPath();
      g.moveTo(cx - 16, cy);
      g.lineTo(cx - 5, cy);
      g.moveTo(cx + 5, cy);
      g.lineTo(cx + 16, cy);
      g.moveTo(cx, cy - 16);
      g.lineTo(cx, cy - 5);
      g.moveTo(cx, cy + 5);
      g.lineTo(cx, cy + 16);
      g.stroke();

      // Nova button
      const ready = sim.novas > 0;
      rrect(
        g,
        NOVA_BTN.x,
        NOVA_BTN.y,
        NOVA_BTN.w,
        NOVA_BTN.h,
        16,
        ready ? 'rgba(165,243,252,0.18)' : 'rgba(148,163,184,0.08)',
        ready ? '#67e8f9' : '#475569',
        2,
      );
      label(
        g,
        'NOVA',
        NOVA_BTN.x + NOVA_BTN.w / 2,
        NOVA_BTN.y + 22,
        12,
        ready ? '#a5f3fc' : '#64748b',
        'center',
        900,
      );
      label(
        g,
        String(sim.novas),
        NOVA_BTN.x + NOVA_BTN.w / 2,
        NOVA_BTN.y + 42,
        18,
        ready ? '#f0f9ff' : '#64748b',
        'center',
        900,
      );

      // Combo meter
      if (sim.multiplier > 1) label(g, `COMBO x${sim.multiplier}`, 16, GD_H - 30, 16, '#fde047', 'left', 900);
      if (sim.overheated) label(g, 'COOLING…', GD_CX, GD_CY + 82, 14, '#fb923c', 'center', 800);

      // Wave banner
      if (ui.banner) {
        const age = (t - ui.banner.at) / 1600;
        if (age >= 1) ui.banner = null;
        else {
          g.globalAlpha = Math.min(1, (1 - age) * 2);
          label(
            g,
            ui.banner.text,
            GD_CX,
            130 - age * 20,
            30,
            ui.banner.text.includes('BOSS') || ui.banner.text.includes('MOTHER') ? '#fb7185' : '#7dd3fc',
            'center',
            900,
          );
          g.globalAlpha = 1;
        }
      }
      if (sim.wave === 0) label(g, 'Hold to aim & fire', GD_CX, 140, 18, 'rgba(226,232,240,0.85)', 'center', 800);
    },
  };

  return function GalaxyDefenderGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
