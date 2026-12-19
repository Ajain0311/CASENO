import { path as artPath, wash as artWash, moon as artMoon } from '../../kit/scenery';
import {
  HIGHWAY_RACER,
  HIGHWAY_RACER_VIEW as V,
  highwayRacerLaneX,
  type HighwayRacerConfig,
  type HighwayRacerSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect, vgrad } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import {
  drawButton,
  drawFuelCan,
  drawNitroBottle,
  drawStar,
  drawTopCar,
  heartRow,
  inButton,
  meter,
  RACING_CAR_COLORS,
  rateOk,
} from './racing-ui';

interface Ui {
  drag: { id: number; x: number; lane: number; moved: boolean } | null;
  nitroPressMs: number;
  lean: number;
  sent: number[];
}

const NITRO_BTN = { x: 350, y: 584, r: 30 };

/** Cheap deterministic hash for scenery placement (cosmetic only). */
const hash = (i: number): number => {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

function drawScenery(g: CanvasRenderingContext2D, dist: number): void {

  for(const [x,dir] of [[0,1],[V.w,-1]] as const){
    for(let y=dist%96-96;y<V.h;y+=96){
      artPath(g,'M0 0H42V96H0Z','#854739',x,y,dir,1);
      artPath(g,'M0 0 27 18 34 69 8 90 0 87Z','#ce8851',x,y,dir,1);
      artPath(g,'M0 0V-9H-7V-22H-3V-15H0V-31H6V-11H10V-17H15V-6H6V0Z','#2c7354',x+16*dir,y+64);
    }
  }
  // Kerbs + metallic guardrail posts.
  const kerb = 24;
  const ko = dist % (kerb * 2);
  for (const x of [V.roadX - 6, V.roadX + V.roadW]) {
    g.fillStyle = '#f8fafc';
    g.fillRect(x, 0, 6, V.h);
    g.fillStyle = '#dc2626';
    for (let y = -kerb * 2 + ko; y < V.h; y += kerb * 2) g.fillRect(x, y, 6, kerb);
    // Metallic guardrail posts
    g.fillStyle = '#94a3b8';
    for (let y = -kerb * 2 + ko; y < V.h; y += kerb * 4) g.fillRect(x + (x < V.roadX ? -4 : 7), y, 3, 10);
  }
  // Overhead highway gantry signboard every 660px
  const gantryY = ((dist * 0.85) % 660) - 80;
  if (gantryY > -60 && gantryY < V.h + 40) {
    g.fillStyle = 'rgba(15, 23, 42, 0.35)';
    g.fillRect(V.roadX, gantryY + 12, V.roadW, 6);
    g.fillStyle = '#475569';
    g.fillRect(V.roadX - 8, gantryY, V.roadW + 16, 4);
    rrect(g, V.roadX + V.roadW * 0.24, gantryY - 14, V.roadW * 0.52, 20, 4, '#065f46', '#a7f3d0', 1.5);
    label(g, 'EXPRESS  ▲  ▲', V.roadX + V.roadW / 2, gantryY - 4, 10, '#ecfdf5');
  }
  // Trees and lamps (world-anchored).
  const spacing = 110;
  const first = Math.floor((dist - 80) / spacing);
  for (let i = first; i < first + 9; i += 1) {
    for (const side of [0, 1]) {
      const r = hash(i * 2 + side);
      const y = V.playerY - (i * spacing - dist) - spacing * 4;
      const x = side === 0 ? 4 + r * 22 : V.w - 4 - r * 22;
      if (r < 0.55) {
        const s = 11 + r * 8;
        circle(g, x + 4, y + 5, s, 'rgba(0,0,0,0.3)');
        circle(g, x, y, s, '#14532d');
        circle(g, x - s * 0.3, y - s * 0.3, s * 0.6, '#22c55e');
      } else if (r < 0.75) {
        rrect(g, x - 7, y - 7, 14, 14, 3, '#78716c', '#44403c', 1.5);
      } else {
        circle(g, x, y, 5, '#fde68a');
        circle(g, x, y, 10, 'rgba(253,230,138,0.18)');
      }
    }
  }
}

function drawRoad(g: CanvasRenderingContext2D, dist: number): void {
  const grd = g.createLinearGradient(V.roadX, 0, V.roadX + V.roadW, 0);
  grd.addColorStop(0, '#1f2937');
  grd.addColorStop(0.5, '#334155');
  grd.addColorStop(1, '#1f2937');
  g.fillStyle = grd;
  g.fillRect(V.roadX, 0, V.roadW, V.h);
  // Asphalt specks.
  g.fillStyle = 'rgba(255,255,255,0.05)';
  const so = dist % 40;
  for (let y = -40 + so; y < V.h; y += 40) {
    for (let k = 0; k < 6; k += 1) g.fillRect(V.roadX + ((k * 53 + Math.floor(y / 40) * 17) % V.roadW), y + ((k * 13) % 40), 2, 2);
  }
  // Edge lines.
  g.fillStyle = '#fbbf24';
  g.fillRect(V.roadX + 6, 0, 4, V.h);
  g.fillRect(V.roadX + V.roadW - 10, 0, 4, V.h);
  // Lane dashes.
  const dash = 34;
  const gap = 30;
  const o = dist % (dash + gap);
  g.fillStyle = 'rgba(248,250,252,0.75)';
  for (let l = 1; l < V.lanes; l += 1) {
    const x = V.roadX + l * V.laneW - 2;
    for (let y = -(dash + gap) + o; y < V.h; y += dash + gap) g.fillRect(x, y, 4, dash);
  }
}

const client: TickClientGame<HighwayRacerConfig, HighwayRacerSim, Ui> = {
  def: HIGHWAY_RACER,
  backdrop: '#052e16',
  initUi: () => ({ drag: null, nitroPressMs: 0, lean: 0, sent: [] }),
  pointerDown: (sim, p, ui) => {
    if (inButton(NITRO_BTN, p.x, p.y)) {
      ui.nitroPressMs = 160;
      return sim.nitro > 0 && sim.nitroMs <= 0 && rateOk(ui.sent, sim.elapsedMs) ? [3] : null;
    }
    ui.drag = { id: p.id, x: p.x, lane: sim.targetLane, moved: false };
    return null;
  },
  pointerMove: (sim, p, ui) => {
    const d = ui.drag;
    if (!d || d.id !== p.id) return null;
    const dx = p.x - d.x;
    if (Math.abs(dx) > 22) d.moved = true;
    if (!d.moved) return null;
    const lane = Math.max(0, Math.min(V.lanes - 1, d.lane + Math.round(dx / 55)));
    return lane !== sim.targetLane && rateOk(ui.sent, sim.elapsedMs) ? [4, lane] : null;
  },
  pointerUp: (sim, p, ui) => {
    const d = ui.drag;
    if (!d || d.id !== p.id) return null;
    ui.drag = null;
    if (d.moved || !rateOk(ui.sent, sim.elapsedMs)) return null;
    return [p.x < sim.px ? 1 : 2];
  },
  keyDown: (sim, key, ui) => {
    const left = key === 'ArrowLeft' || key === 'a' || key === 'A';
    const right = key === 'ArrowRight' || key === 'd' || key === 'D';
    const nitro = key === 'ArrowUp' || key === 'w' || key === 'W' || key === ' ';
    if (nitro) ui.nitroPressMs = 160;
    if (left && sim.targetLane > 0 && rateOk(ui.sent, sim.elapsedMs)) return [1];
    if (right && sim.targetLane < V.lanes - 1 && rateOk(ui.sent, sim.elapsedMs)) return [2];
    if (nitro && sim.nitro > 0 && sim.nitroMs <= 0 && rateOk(ui.sent, sim.elapsedMs)) return [3];
    return null;
  },
  captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '],
  hud: (sim) => [
    { label: 'Lives', value: sim.lives, tone: sim.lives <= 1 ? 'bad' : undefined },
    { label: 'Fuel', value: `${Math.ceil(sim.fuel)}%`, tone: sim.fuel < 25 ? 'bad' : 'good' },
    { label: 'Nitro', value: sim.nitro, tone: 'accent' },
  ],
  audioParams: (sim) => ({
    speed: Math.max(0.15, Math.min(1, (sim.speed ?? 120) / 360)),
    intensity: sim.nitro > 0 ? 0.85 : 0.6,
  }),
  onFx: (fx, api) => {
    const x = fx.x ?? V.w / 2;
    const y = fx.y ?? V.playerY;
    const pan = (x / V.w) * 2 - 1;
    switch (fx.kind) {
      case 'steer':
        api.gameSfx?.('laneShift', { pan });
        break;
      case 'near':
        api.gameSfx?.('nearMiss', { pan });
        api.burst(x, y, '#e2e8f0', 6, 120);
        api.pop(x, y - 30, `${fx.text ?? 'NEAR'} +${fx.v}`, fx.text === 'CLOSE!' ? '#fb923c' : '#fde68a', 17);
        break;
      case 'star':
        api.gameSfx?.('boostPickup', { pan });
        api.burst(x, y, '#facc15', 10, 150);
        api.pop(x, y - 16, `+${fx.v}`, '#fde68a', 15);
        break;
      case 'fuel':
        api.gameSfx?.('boostPickup', { pan, pitchShift: 0.9 });
        api.burst(x, y, '#f87171', 12, 140);
        api.pop(x, y - 18, 'FUEL +45%', '#fecaca', 16);
        break;
      case 'nitroPick':
        api.gameSfx?.('boostPickup', { pan, pitchShift: 1.15 });
        api.burst(x, y, '#60a5fa', 12, 150);
        api.pop(x, y - 18, 'NITRO +1', '#bfdbfe', 16);
        break;
      case 'nitro':
        api.gameSfx?.('boostPickup', { pan, pitchShift: 1.25 });
        api.shake(4);
        api.burst(x, y + 40, '#38bdf8', 18, 200);
        break;
      case 'smash':
        api.gameSfx?.('crashImpact', { pan });
        api.shake(7);
        api.burst(x, y, '#fb923c', 22, 240);
        api.burst(x, y, '#e5e7eb', 10, 160);
        api.pop(x, y - 20, `SMASH +${fx.v}`, '#fdba74', 18);
        break;
      case 'crash':
        api.sfx('boom');
        api.sfx('bad');
        api.shake(13);
        api.burst(x, y, '#f97316', 26, 260);
        api.burst(x, y, '#64748b', 16, 160);
        api.pop(x, y - 30, 'CRASH!', '#fca5a5', 22);
        break;
      case 'empty':
        api.sfx('lose');
        api.pop(x, y - 60, 'OUT OF FUEL', '#fca5a5', 22);
        break;
      case 'wreck':
        api.sfx('lose');
        break;
      case 'level':
        api.sfx('level');
        api.pop(V.w / 2, 220, `LEVEL ${fx.v} · traffic up!`, '#a5f3fc', 20);
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, now) => {
    artWash(g,V.w,V.h,'#995237','#fda45c');
    drawScenery(g, sim.dist);
    drawRoad(g, sim.dist);

    // Speed streaks at high speed / nitro.
    const v = sim.curSpeed;
    if (v > 520 || sim.nitroMs > 0) {
      g.strokeStyle = sim.nitroMs > 0 ? 'rgba(125,211,252,0.45)' : 'rgba(255,255,255,0.14)';
      g.lineWidth = 2;
      for (let i = 0; i < 10; i += 1) {
        const x = V.roadX + hash(i * 7 + 1) * V.roadW;
        const y = (hash(i * 11 + 3) * V.h + sim.dist * 1.6) % (V.h + 120) - 60;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 40 + (v / 20));
        g.stroke();
      }
    }

    // Pickups.
    for (const p of sim.pickups) {
      const x = highwayRacerLaneX(p.lane);
      const bob = Math.sin(now / 180 + p.id) * 2;
      circle(g, x, p.y, 20, p.kind === 'star' ? 'rgba(250,204,21,0.16)' : p.kind === 'fuel' ? 'rgba(248,113,113,0.18)' : 'rgba(96,165,250,0.2)');
      if (p.kind === 'star') drawStar(g, x, p.y + bob, 13, '#facc15', now / 400 + p.id);
      else if (p.kind === 'fuel') drawFuelCan(g, x, p.y + bob);
      else drawNitroBottle(g, x, p.y + bob);
    }

    // Traffic.
    const blinkOn = Math.floor(now / 220) % 2 === 0;
    for (const c of sim.cars) {
      const [body, dark] = RACING_CAR_COLORS[c.color % RACING_CAR_COLORS.length]!;
      const turnX = c.toLane >= 0 ? highwayRacerLaneX(c.toLane) : c.x;
      drawTopCar(g, c.x, c.y, c.w, c.h, body, dark, {
        truck: c.kind === 'truck',
        blinkL: blinkOn && turnX < c.x,
        blinkR: blinkOn && turnX > c.x,
        brake: c.spd < c.baseSpd,
        stripe: c.kind === 'sport' ? 'rgba(15,23,42,0.55)' : undefined,
      });
    }

    // Player car with lean + nitro flame.
    const tx = highwayRacerLaneX(sim.targetLane);
    ui.lean += ((Math.max(-1, Math.min(1, (tx - sim.px) / 40)) * 0.16) - ui.lean) * 0.25;
    const blink = sim.invulnMs > 0 && Math.floor(now / 90) % 2 === 0;
    g.save();
    g.translate(sim.px, V.playerY);
    g.rotate(ui.lean);
    // Dual forward headlight cones
    for (const hx of [-13, 13]) {
      const hg = g.createLinearGradient(0, -V.carH / 2, 0, -V.carH / 2 - 90);
      hg.addColorStop(0, 'rgba(254, 249, 195, 0.26)');
      hg.addColorStop(1, 'rgba(254, 249, 195, 0)');
      g.fillStyle = hg;
      g.beginPath();
      g.moveTo(hx - 4, -V.carH / 2);
      g.lineTo(hx + 4, -V.carH / 2);
      g.lineTo(hx + 18, -V.carH / 2 - 90);
      g.lineTo(hx - 18, -V.carH / 2 - 90);
      g.closePath();
      g.fill();
    }
    if (sim.nitroMs > 0) {
      const f = 18 + Math.random() * 16;
      for (const sx of [-10, 10]) {
        const fg = g.createLinearGradient(0, V.carH / 2, 0, V.carH / 2 + f);
        fg.addColorStop(0, '#e0f2fe');
        fg.addColorStop(0.4, '#38bdf8');
        fg.addColorStop(1, 'rgba(56,189,248,0)');
        g.fillStyle = fg;
        g.beginPath();
        g.moveTo(sx - 6, V.carH / 2 - 2);
        g.lineTo(sx + 6, V.carH / 2 - 2);
        g.lineTo(sx, V.carH / 2 + f);
        g.closePath();
        g.fill();
      }
      circle(g, 0, 0, 52, 'rgba(56,189,248,0.12)');
    }

    g.save();
    g.globalAlpha=blink?.35:1;
    g.scale(V.carW/40,V.carH/76);
    artPath(g,'M-18 -26 -10 -38H10L18 -26 20 34 12 38H-12L-20 34Z','#ed5730');
    artPath(g,'M-4 -38H4V38H-4Z','#fff0ba');
    artPath(g,'M-16 -6 -10 -17H10L16 -6 13 19H-13Z','#092745');
    artPath(g,'M-12 -8 -8 -14H10L-1 -8Z','#84ddf9');
    artPath(g,'M-19 28H19V33H-19Z','#25203b');
    for(const d of [-1,1])artMoon(g,d*11,-30,4,'#fff','#ffd57d');
    g.restore();
    g.restore();

    // HUD overlay.
    meter(g, 10, 10, 128, 18, sim.fuel / 100, sim.fuel < 25 ? (Math.floor(now / 250) % 2 ? '#ef4444' : '#7f1d1d') : '#22c55e', `FUEL ${Math.ceil(sim.fuel)}%`);
    heartRow(g, V.w - 12 - 18 * sim.lives, 19, sim.lives, sim.lives);
    rrect(g, 10, V.h - 44, 92, 34, 10, 'rgba(2,6,23,0.6)', 'rgba(255,255,255,0.15)');
    label(g, String(Math.round(v * 0.3)), 50, V.h - 29, 20, sim.nitroMs > 0 ? '#7dd3fc' : '#f8fafc', 'center', 900);
    label(g, 'km/h', 84, V.h - 25, 10, '#94a3b8', 'center', 700);
    if (sim.combo > 0) {
      rrect(g, V.w / 2 - 54, 40, 108, 30, 10, 'rgba(2,6,23,0.6)', '#f59e0b', 1.5);
      label(g, `COMBO x${sim.combo}`, V.w / 2, 52, 14, '#fde68a', 'center', 900);
      g.fillStyle = '#f59e0b';
      g.fillRect(V.w / 2 - 46, 64, 92 * Math.max(0, sim.comboMs / 3500), 3);
    }
    if (ui.nitroPressMs > 0) ui.nitroPressMs -= 16;
    drawButton(g, NITRO_BTN, 'N2O', '#3b82f6', sim.nitroMs > 0 || ui.nitroPressMs > 0, sim.nitro > 0 || sim.nitroMs > 0, `x${sim.nitro}`);
    if (sim.elapsedMs < 3500) {
      g.globalAlpha = 1 - sim.elapsedMs / 3500;
      label(g, '‹ tap or swipe to change lanes ›', V.w / 2, 300, 15, '#f8fafc', 'center', 800);
      g.globalAlpha = 1;
    }
  },
};

export default function HighwayRacerGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
