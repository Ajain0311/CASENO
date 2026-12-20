import { STAR_EXPANSION, STAR_RULES } from '@caseno/shared/gaming';
import type { TickClientEntry } from '../client-types';

const originals = import.meta.glob<{ default: import('../star/scene').Production }>('../star/originals/*.ts');
const families = {
  reels: () => import('../star/Reels').then(m => m.reels),
  rhythm: () => import('../star/Rhythm').then(m => m.rhythm),
  dash: () => import('../star/Dash').then(m => m.dash),
  board: () => import('../star/Board').then(m => m.board),
  gem: () => import('../star/Gem').then(m => m.gem),
  hunt: () => import('../star/Hunt').then(m => m.hunt),
  fish: () => import('../star/Fish').then(m => m.fish),
  match: () => import('../star/Match').then(m => m.match),
  cards: () => import('../star/Cards').then(m => m.cards),
  wheel: () => import('../star/Wheel').then(m => m.wheel),
  bingo: () => import('../star/Bingo').then(m => m.bingo),
  keno: () => import('../star/Keno').then(m => m.keno),
  poker: () => import('../star/Poker').then(m => m.poker),
};

const expansion: Record<string, TickClientEntry> = Object.fromEntries(STAR_EXPANSION.map(entry => [entry.id, {
  load: async () => {
    const original=originals['../star/originals/'+entry.id+'.ts'];
    if(original){
      const [{default:track},{production},art]=await Promise.all([
        original(),import('../star/scene'),import('../../kit/materials').then(m=>m.loadArt(entry.id))
      ]);
      return {default:production(entry.id,art,track)};
    }
    const create = await families[entry.kind]();
    return { default: create(entry.id) };
  },
  orientation: 'portrait',
  howTo: entry.id==='ember-imp-rush' ? ['Tap a shelf or use 1–3 to switch heights.', 'Avoid fire and collect gold sparks.'] : [...STAR_RULES[entry.kind].howTo],
  art: '/artwork/' + entry.id + '-banner.png',
}]));

export const STAR_CLIENT: Record<string, TickClientEntry> = {
  ...expansion,
  'leopard-relic-hunt': {
    load: async () => {
      const [m,art]=await Promise.all([import('../star/LeopardRelicHunt'),import('../../kit/materials').then(m=>m.loadArt('leopard-relic-hunt'))]);
      return {default:m.create(art)};
    },
    orientation: 'portrait',
    howTo: ['Find the relic number shown above the grid.', 'Correct relics award 20 + twice their value; mistakes cost 10 points.', 'Tap tiles or use keys 1–9.'],
    art: '/artwork/leopard-relic-hunt-banner.png',
  },
  'moonwolf-trail': {
    load: async () => {
      const [m,art]=await Promise.all([import('../star/MoonwolfTrail'),import('../../kit/materials').then(m=>m.loadArt('moonwolf-trail'))]);
      return {default:m.create(art)};
    },
    orientation: 'portrait',
    howTo: ['Tap the three displayed numbers in order.', 'A completed trail awards 50 + five times its starting number; mistakes cost 10 points.', 'Tap tiles or use keys 1–9.'],
    art: '/artwork/moonwolf-trail-banner.png',
  },
  'piggy-vault-puzzle': {
    load: async () => {
      const [m,art]=await Promise.all([import('../star/PiggyVaultPuzzle'),import('../../kit/materials').then(m=>m.loadArt('piggy-vault-puzzle'))]);
      return {default:m.create(art)};
    },
    orientation: 'portrait',
    howTo: ['Choose two distinct tiles that add to the displayed amount.', 'A correct pair awards 35 + twice the amount; mistakes cost 10 points.', 'Tap tiles or use keys 1–9.'],
    art: '/artwork/piggy-vault-puzzle-banner.png',
  },
};
