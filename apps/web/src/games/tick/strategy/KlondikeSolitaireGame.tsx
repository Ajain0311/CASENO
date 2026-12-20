import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, wash as artWash } from '../../kit/scenery';
import {
  KLONDIKE_FOUNDATION0,
  KLONDIKE_SOLITAIRE,
  KLONDIKE_TABLEAU0,
  KLONDIKE_WASTE,
  type KlondikeSolitaireConfig,
  type KlondikeSolitaireSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { banner, button, clamp01, hit, type Btn } from './board-kit';
import { CARD_H, CARD_W, drawCard, drawSlot } from './cards';

const W = 480;
const H = 720;
const COL_X = (i: number) => 12 + i * 66;
const TOP_Y = 74;
const TAB_Y = 178;
const TAB_BOTTOM = 640;
const DOWN_GAP = 9;
const UP_GAP = 24;
const BTN_NEW: Btn = { x: 16, y: 660, w: 130, h: 46 };
const BTN_AUTO: Btn = { x: 334, y: 660, w: 130, h: 46 };
const SUIT_GLYPH = ['♠', '♥', '♦', '♣'];

interface Sel {
  pile: number;
  index: number;
}
interface Ui {
  sel: Sel | null;
  pos: Map<number, { x: number; y: number }>;
  flipAt: Map<number, number>;
  foundAt: Map<number, number>;
  wasUp: Set<number>;
  lastNow: number;
  dealKey: number;
  wonAt: number;
  shake: { pile: number; at: number } | null;
}

let tableCache: HTMLCanvasElement | null = null;

function getTableSurface(): HTMLCanvasElement {
  if (tableCache) return tableCache;
  const c = document.createElement('canvas');
  c.width = W * 2;
  c.height = H * 2;
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(2, 2);


  artWash(g,W,H,'#074741','#0c352e','#04231f');
  g.save();
  g.translate(W/2,H/2);
  for(let i=0;i<24;i++){
    g.rotate(Math.PI/12);
    artPath(g,'M0 -197 29 -113 0 -57 -29 -113Z M0 -185 24 -113 0 -67 -24 -113Z','#ffe2a12b');
  }
  g.restore();
  for(let j=0;j<4;j++){
    g.strokeStyle=j%2?'#b68548':'#351e16';
    g.strokeRect(2*j,2*j,W-4*j,H-4*j);
  }
  // Gold-trimmed foundation slot frames.
  for (let f = 0; f < 4; f += 1) {
    rrect(g, COL_X(3 + f) - 1, TOP_Y - 1, CARD_W + 2, CARD_H + 2, 7, undefined, 'rgba(253, 224, 71, 0.35)', 1.5);
  }
  tableCache = c;
  return c;
}

/** Target top-left of every card, computed from the sim state. */
function layout(sim: KlondikeSolitaireSim): { card: number; x: number; y: number; up: boolean; pile: number; index: number }[] {
  const out: { card: number; x: number; y: number; up: boolean; pile: number; index: number }[] = [];
  sim.stock.forEach((c, i) => out.push({ card: c, x: COL_X(0) - Math.min(i, 6) * 0.4, y: TOP_Y - Math.min(i, 6) * 0.4, up: false, pile: -1, index: i }));
  const waste = sim.piles[KLONDIKE_WASTE]!;
  waste.forEach((c, i) => {
    const fan = Math.max(0, i - (waste.length - 3));
    out.push({ card: c, x: COL_X(1) + fan * 14, y: TOP_Y, up: true, pile: KLONDIKE_WASTE, index: i });
  });
  for (let f = 0; f < 4; f += 1) sim.piles[KLONDIKE_FOUNDATION0 + f]!.forEach((c, i) => out.push({ card: c, x: COL_X(3 + f), y: TOP_Y, up: true, pile: KLONDIKE_FOUNDATION0 + f, index: i }));
  for (let t = 0; t < 7; t += 1) {
    const pile = KLONDIKE_TABLEAU0 + t;
    const p = sim.piles[pile]!;
    const h = sim.hidden[pile]!;
    const up = p.length - h;
    const need = h * DOWN_GAP + Math.max(0, up - 1) * UP_GAP;
    const avail = TAB_BOTTOM - TAB_Y - CARD_H;
    const upGap = need > avail && up > 1 ? Math.max(12, (avail - h * DOWN_GAP) / (up - 1)) : UP_GAP;
    let y = TAB_Y;
    p.forEach((c, i) => {
      out.push({ card: c, x: COL_X(t), y, up: i >= h, pile, index: i });
      y += i < h ? DOWN_GAP : upGap;
    });
  }
  return out;
}

/** Topmost card or empty-slot hit at a point. */
function hitTest(sim: KlondikeSolitaireSim, px: number, py: number): { pile: number; index: number } | null {
  if (py >= TOP_Y && py <= TOP_Y + CARD_H && px >= COL_X(0) && px <= COL_X(0) + CARD_W) return { pile: -1, index: 0 };
  const lay = layout(sim);
  for (let k = lay.length - 1; k >= 0; k -= 1) {
    const L = lay[k]!;
    if (L.pile < 0) continue;
    if (px >= L.x && px <= L.x + CARD_W && py >= L.y && py <= L.y + CARD_H) return { pile: L.pile, index: L.index };
  }
  for (let f = 0; f < 4; f += 1) if (px >= COL_X(3 + f) && px <= COL_X(3 + f) + CARD_W && py >= TOP_Y && py <= TOP_Y + CARD_H) return { pile: KLONDIKE_FOUNDATION0 + f, index: -1 };
  for (let t = 0; t < 7; t += 1) if (px >= COL_X(t) && px <= COL_X(t) + CARD_W && py >= TAB_Y && py <= TAB_Y + CARD_H) return { pile: KLONDIKE_TABLEAU0 + t, index: -1 };
  return null;
}

function bestTarget(sim: KlondikeSolitaireSim, s: Sel): number {
  const t = sim.targets(s.pile, s.index);
  if (t.length === 0) return -1;
  const found = t.find((d) => d < KLONDIKE_TABLEAU0);
  if (found !== undefined) return found;
  const nonEmpty = t.find((d) => sim.piles[d]!.length > 0);
  return nonEmpty ?? t[0]!;
}

function tap(sim: KlondikeSolitaireSim, ui: Ui, px: number, py: number): TickInputTuple | null {
  if (sim.phase !== 'play') return null;
  const h = hitTest(sim, px, py);
  const sel = ui.sel;
  if (!h) {
    ui.sel = null;
    return null;
  }
  if (h.pile < 0) {
    ui.sel = null;
    return [0];
  }
  if (sel && h.pile !== sel.pile && sim.canMove(sel.pile, sel.index, h.pile)) {
    ui.sel = null;
    return [1, sel.pile * 32 + sel.index, h.pile];
  }
  if (sel && sel.pile === h.pile && sel.index === h.index) {
    const d = bestTarget(sim, sel);
    ui.sel = null;
    if (d >= 0) return [1, sel.pile * 32 + sel.index, d];
    ui.shake = { pile: sel.pile, at: performance.now() };
    return null;
  }
  if (h.index >= 0 && sim.canLift(h.pile, h.index)) {
    const s = { pile: h.pile, index: h.index };
    // Aces and twos jump straight to the foundations.
    const card = sim.piles[h.pile]![h.index]!;
    if (card % 13 <= 1 && h.index === sim.piles[h.pile]!.length - 1) {
      const d = bestTarget(sim, s);
      if (d >= 0 && d < KLONDIKE_TABLEAU0) {
        ui.sel = null;
        return [1, h.pile * 32 + h.index, d];
      }
    }
    ui.sel = s;
    return null;
  }
  ui.sel = null;
  return null;
}

export function create(art:Art){
  const client: TickClientGame<KlondikeSolitaireConfig, KlondikeSolitaireSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle',[494,622,740],.119,.06,5300),
    def: KLONDIKE_SOLITAIRE,
    backdrop: '#062616',
    initUi: () => ({ sel: null, pos: new Map(), flipAt: new Map(), foundAt: new Map(), wasUp: new Set(), lastNow: 0, dealKey: -1, wonAt: 0, shake: null }),
    pointerDown: (sim, p, ui) => {
      if (hit(BTN_NEW, p.x, p.y)) {
        ui.sel = null;
        return sim.phase === 'play' ? [3] : null;
      }
      if (hit(BTN_AUTO, p.x, p.y)) return sim.phase === 'play' && sim.canAutoComplete() ? [2] : null;
      return tap(sim, ui, p.x, p.y);
    },
    keyDown: (sim, key, ui) => {
      if (sim.phase !== 'play') return null;
      if (key === ' ') {
        ui.sel = null;
        return [0];
      }
      if ((key === 'a' || key === 'A') && sim.canAutoComplete()) return [2];
      if (key === 'n' || key === 'N') return [3];
      if (key === 'Escape') ui.sel = null;
      return null;
    },
    captureKeys: [' '],
    hud: (sim) => [
      { label: 'Home', value: `${sim.foundationCount()}/52`, tone: 'accent' },
      { label: 'Cleared', value: sim.dealsCleared, tone: 'good' },
    ],
    onFx: (fx, api, sim, ui) => {
      if (fx.kind === 'draw') api.gameSfx?.('cardDeal');
      else if (fx.kind === 'recycle') api.gameSfx?.('cardFlip');
      else if (fx.kind === 'move') api.gameSfx?.('cardPlace');
      else if (fx.kind === 'foundation') {
        const f = (fx.x ?? 1) - KLONDIKE_FOUNDATION0;
        ui.foundAt.set(f, performance.now());
        api.gameSfx?.('foundationPlace', { step: f });
        api.pop(COL_X(3 + f) + CARD_W / 2, TOP_Y + 8, `+${fx.v}`, '#fde68a', 16);
      } else if (fx.kind === 'reveal') {
        const t = (fx.x ?? KLONDIKE_TABLEAU0) - KLONDIKE_TABLEAU0;
        const lay = layout(sim).filter((l) => l.pile === fx.x);
        const top = lay[lay.length - 1];
        if (top) api.burst(COL_X(t) + CARD_W / 2, top.y + CARD_H / 2, '#a7f3d0', 10, 120);
        api.gameSfx?.('cardFlip', { pan: (COL_X(t) / W) * 2 - 1 });
      } else if (fx.kind === 'won') {
        api.gameSfx?.('foundationPlace', { pitchShift: 1.25 });
        api.burst(W / 2, 300, '#fde047', 40, 280);
      } else if (fx.kind === 'deal' || fx.kind === 'redeal') api.gameSfx?.('cardDeal');
      else if (fx.kind === 'auto') api.gameSfx?.('foundationPlace');
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#10231377','#03160edd');
      const dt = ui.lastNow ? Math.min(0.05, (now - ui.lastNow) / 1000) : 0;
      ui.lastNow = now;
      g.globalAlpha=.72;
      g.drawImage(getTableSurface(), 0, 0, W, H);
      g.globalAlpha=1;
      sprite(g,art.hero,290,33,81,64,.034*Math.sin(seconds*2));
      label(g, 'KLONDIKE', 14, 26, 22, '#fef3c7', 'left', 900);
      label(g, `Deal ${sim.dealIndex + 1} · recycles left ${sim.recyclesLeft} · ${Math.floor(sim.dealMs / 1000)}s`, 14, 50, 12, '#bbf7d0', 'left', 600);
      label(g, `${sim.foundationCount()}/52 home`, W - 14, 26, 15, '#fde68a', 'right', 800);
      label(g, `${sim.dealsCleared} cleared`, W - 14, 50, 12, '#bbf7d0', 'right', 600);

      if (ui.dealKey !== sim.dealIndex) {
        ui.dealKey = sim.dealIndex;
        ui.pos.clear();
        ui.flipAt.clear();
        ui.foundAt.clear();
        ui.wasUp.clear();
        ui.sel = null;
      }
      if (ui.sel && !sim.canLift(ui.sel.pile, ui.sel.index)) ui.sel = null;

      // slots
      if (sim.stock.length === 0) drawSlot(g, COL_X(0), TOP_Y, sim.recyclesLeft > 0 && sim.piles[KLONDIKE_WASTE]!.length > 0 ? '↻' : '×');
      drawSlot(g, COL_X(1), TOP_Y, '');
      for (let f = 0; f < 4; f += 1) drawSlot(g, COL_X(3 + f), TOP_Y, SUIT_GLYPH[f]!, 'rgba(254,243,199,0.35)');
      for (let t = 0; t < 7; t += 1) drawSlot(g, COL_X(t), TAB_Y, 'K', 'rgba(255,255,255,0.18)');

      // legal targets for the selection
      const sel = ui.sel;
      const targets = sel ? sim.targets(sel.pile, sel.index) : [];
      const pulse = 0.5 + 0.5 * Math.sin(now / 180);
      const lay = layout(sim);
      for (const d of targets) {
        const onPile = lay.filter((l) => l.pile === d);
        const top = onPile[onPile.length - 1];
        const x = d < KLONDIKE_TABLEAU0 ? COL_X(3 + d - KLONDIKE_FOUNDATION0) : COL_X(d - KLONDIKE_TABLEAU0);
        const y = top ? top.y : d < KLONDIKE_TABLEAU0 ? TOP_Y : TAB_Y;
        g.save();
        g.shadowColor = '#fde047';
        g.shadowBlur = 16;
        rrect(g, x - 3, y - 3, CARD_W + 6, CARD_H + 6, 9, undefined, `rgba(253,224,71,${0.55 + 0.45 * pulse})`, 3);
        g.restore();
      }

      // cards (moving ones drawn last so they fly over the table)
      const k = 1 - Math.exp(-dt * 16);
      const moving: { card: number; x: number; y: number; up: boolean; lift: number }[] = [];
      const shakeOn = ui.shake && performance.now() - ui.shake.at < 300 ? ui.shake : null;
      for (const L of lay) {
        if (L.up && !ui.wasUp.has(L.card)) {
          ui.wasUp.add(L.card);
          if (ui.pos.has(L.card)) ui.flipAt.set(L.card, now);
        }
        let p = ui.pos.get(L.card);
        if (!p) {
          p = { x: COL_X(0), y: TOP_Y };
          ui.pos.set(L.card, p);
        }
        p.x += (L.x - p.x) * k;
        p.y += (L.y - p.y) * k;
        if (Math.abs(L.x - p.x) < 0.3 && Math.abs(L.y - p.y) < 0.3) {
          p.x = L.x;
          p.y = L.y;
        }
        const selected = !!sel && L.pile === sel.pile && L.index >= sel.index;
        const lift = selected ? 6 : 0;
        const jig = shakeOn && L.pile === shakeOn.pile ? Math.sin(now / 20) * 3 : 0;
        const inFlight = Math.abs(L.x - p.x) + Math.abs(L.y - p.y) > 2;
        const fAge = now - (ui.flipAt.get(L.card) ?? -1e9);
        const flipping = fAge >= 0 && fAge < 220;
        if (inFlight || selected) moving.push({ card: L.card, x: p.x + jig, y: p.y, up: L.up, lift });
        else if (flipping) {
          const sx = Math.max(0.12, Math.abs(Math.cos((fAge / 220) * Math.PI)));
          g.save();
          g.translate(p.x + jig + CARD_W / 2, p.y);
          g.scale(sx, 1);
          drawCard(g, L.card, -CARD_W / 2, 0, fAge > 110 ? L.up : false);
          g.restore();
        } else if(L.up) drawCard(g,L.card,p.x+jig,p.y,true);
        else g.drawImage(art.prop,p.x+jig-2,p.y-3,CARD_W+4,CARD_H+6);
      }
      // foundation placement glow pulse
      for (let f = 0; f < 4; f += 1) {
        const fAge = now - (ui.foundAt.get(f) ?? -1e9);
        if (fAge >= 0 && fAge < 420) {
          const fp = fAge / 420;
          rrect(g, COL_X(3 + f) - fp * 4, TOP_Y - fp * 4, CARD_W + fp * 8, CARD_H + fp * 8, 8, undefined, `rgba(253,224,71,${(1 - fp) * 0.9})`, 2.5);
        }
      }
      for (const m of moving) {
        g.save();
        g.shadowColor = m.lift ? 'rgba(253,224,71,0.8)' : 'rgba(0,0,0,0.45)';
        g.shadowBlur = m.lift ? 14 : 10;
        g.shadowOffsetY = 4;
        drawCard(g, m.card, m.x, m.y - m.lift, m.up);
        g.restore();
      }

      if (sim.phase === 'won') {
        if (!ui.wonAt) ui.wonAt = now;
        banner(g, W / 2, 360, 'DEAL CLEARED!', `+${sim.lastGain} bonus · next deal…`, '#fde047', clamp01((now - ui.wonAt) / 300));
      } else ui.wonAt = 0;
      if (sim.phase === 'auto') label(g, 'Auto-completing…', W / 2, 648, 14, '#fde68a', 'center', 800);

      button(g, BTN_NEW, 'New deal', '#fca5a5', { size: 14 });
      const canAuto = sim.phase === 'play' && sim.canAutoComplete();
      button(g, BTN_AUTO, 'Auto ✔', '#fde047', { active: canAuto, disabled: !canAuto, size: 14 });
      const hint = sel ? ['Tap a glowing pile', 'or the card again'] : ['Tap stock to draw', 'tap a card to pick'];
      label(g, hint[0]!, W / 2, 674, 11, 'rgba(220,252,231,0.75)', 'center', 600);
      label(g, hint[1]!, W / 2, 691, 11, 'rgba(220,252,231,0.75)', 'center', 600);
    },
  };

  return function KlondikeSolitaireGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
