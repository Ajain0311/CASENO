/**
 * Original playing-card art for strategy card games, pre-rendered to offscreen canvases.
 * Card ids: suit = floor(id / 13) (0 spades, 1 hearts, 2 diamonds, 3 clubs), rank = id % 13 (0 = Ace).
 */
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SCALE = 2;

export const CARD_W = 60;
export const CARD_H = 84;

const cache = new Map<number, HTMLCanvasElement>();
const isRed = (id: number) => Math.floor(id / 13) === 1 || Math.floor(id / 13) === 2;

function surface(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = CARD_W * SCALE;
  c.height = CARD_H * SCALE;
  const g = c.getContext('2d')!;
  g.scale(SCALE, SCALE);
  return [c, g];
}

function text(g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, color: string, weight = 800): void {
  g.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(t, x, y);
}

function face(id: number): HTMLCanvasElement {
  const [c, g] = surface();
  const suit = SUITS[Math.floor(id / 13)]!;
  const rank = id % 13;
  const col = isRed(id) ? '#c81e1e' : '#1e293b';
  const grd = g.createLinearGradient(0, 0, 0, CARD_H);
  grd.addColorStop(0, '#ffffff');
  grd.addColorStop(1, '#f1ece0');
  g.beginPath();
  g.roundRect(0.5, 0.5, CARD_W - 1, CARD_H - 1, 7);
  g.fillStyle = grd;
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,0.35)';
  g.lineWidth = 1;
  g.stroke();
  text(g, RANKS[rank]!, 11, 12, rank === 9 ? 13 : 15, col, 900);
  text(g, suit, 11, 26, 12, col);
  g.save();
  g.translate(CARD_W, CARD_H);
  g.rotate(Math.PI);
  text(g, RANKS[rank]!, 11, 12, rank === 9 ? 13 : 15, col, 900);
  text(g, suit, 11, 26, 12, col);
  g.restore();
  if (rank >= 10) {
    // Court card: illustrated royal crest medallion + crown/filigree.
    const mg = g.createLinearGradient(16, 18, 44, 66);
    mg.addColorStop(0, isRed(id) ? '#fff1f2' : '#eef2ff');
    mg.addColorStop(1, isRed(id) ? '#fecdd3' : '#c7d2fe');
    g.beginPath();
    g.roundRect(16, 16, CARD_W - 32, CARD_H - 32, 6);
    g.fillStyle = mg;
    g.fill();
    g.strokeStyle = '#b45309';
    g.lineWidth = 1.5;
    g.stroke();
    // Royal crown silhouette above court letter.
    g.fillStyle = '#d97706';
    g.beginPath();
    g.moveTo(22, 26);
    g.lineTo(24, 20);
    g.lineTo(27, 23);
    g.lineTo(30, 19);
    g.lineTo(33, 23);
    g.lineTo(36, 20);
    g.lineTo(38, 26);
    g.closePath();
    g.fill();
    text(g, RANKS[rank]!, CARD_W / 2, CARD_H / 2 + 2, 22, col, 900);
    text(g, suit, CARD_W / 2, CARD_H / 2 + 19, 12, col);
  } else {
    text(g, suit, CARD_W / 2, CARD_H / 2 + 2, rank === 0 ? 34 : 28, col);
  }
  return c;
}

function back(): HTMLCanvasElement {
  const [c, g] = surface();
  const grd = g.createLinearGradient(0, 0, CARD_W, CARD_H);
  grd.addColorStop(0, '#0f766e');
  grd.addColorStop(1, '#134e4a');
  g.beginPath();
  g.roundRect(0.5, 0.5, CARD_W - 1, CARD_H - 1, 7);
  g.fillStyle = grd;
  g.fill();
  g.strokeStyle = '#042f2e';
  g.lineWidth = 1;
  g.stroke();
  g.save();
  g.beginPath();
  g.roundRect(5, 5, CARD_W - 10, CARD_H - 10, 4);
  g.clip();
  g.strokeStyle = 'rgba(253,224,71,0.45)';
  g.lineWidth = 1;
  for (let k = -CARD_H; k < CARD_W + CARD_H; k += 9) {
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(k + CARD_H, CARD_H);
    g.moveTo(k, CARD_H);
    g.lineTo(k + CARD_H, 0);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = '#fde047';
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(5, 5, CARD_W - 10, CARD_H - 10, 4);
  g.stroke();
  g.beginPath();
  g.arc(CARD_W / 2, CARD_H / 2, 12, 0, Math.PI * 2);
  g.fillStyle = '#134e4a';
  g.fill();
  g.stroke();
  // eight-point star medallion
  g.fillStyle = '#fde047';
  g.beginPath();
  for (let k = 0; k < 16; k += 1) {
    const r = k % 2 === 0 ? 8 : 3.5;
    const a = (k * Math.PI) / 8 - Math.PI / 2;
    const x = CARD_W / 2 + Math.cos(a) * r;
    const y = CARD_H / 2 + Math.sin(a) * r;
    if (k === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  return c;
}

/** Draw a card (face id, or -1 for the back) with its top-left at (x, y). */
export function drawCard(g: CanvasRenderingContext2D, id: number, x: number, y: number, faceUp: boolean): void {
  const key = faceUp ? id : -1;
  let img = cache.get(key);
  if (!img) {
    img = faceUp ? face(id) : back();
    cache.set(key, img);
  }
  g.drawImage(img, x, y, CARD_W, CARD_H);
}

/** Empty pile slot outline with an optional faint glyph. */
export function drawSlot(g: CanvasRenderingContext2D, x: number, y: number, glyph: string, color = 'rgba(255,255,255,0.35)'): void {
  g.beginPath();
  g.roundRect(x + 1, y + 1, CARD_W - 2, CARD_H - 2, 7);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fill();
  g.setLineDash([5, 4]);
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  g.stroke();
  g.setLineDash([]);
  if (glyph) text(g, glyph, x + CARD_W / 2, y + CARD_H / 2, 22, color, 800);
}
