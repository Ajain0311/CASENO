import { STAR_EXPANSION, STAR_RULES } from '@caseno/shared/gaming';
import type { TickClientEntry } from '../client-types';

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
    const create = await families[entry.kind]();
    return { default: create(entry.id) };
  },
  orientation: 'portrait',
  howTo: [...STAR_RULES[entry.kind].howTo],
  art: '/artwork/' + entry.id + '-banner.png',
}]));

export const STAR_CLIENT: Record<string, TickClientEntry> = {
  ...expansion,
  'leopard-relic-hunt': {
    load: () => import('../star/LeopardRelicHunt').then((m) => ({ default: m.LeopardRelicHuntGame })),
    orientation: 'portrait',
    howTo: ['Find the relic number shown above the grid.', 'Correct relics award 20 + twice their value; mistakes cost 10 points.', 'Tap tiles or use keys 1–9.'],
    art: '/artwork/leopard-relic-hunt-banner.png',
  },
  'moonwolf-trail': {
    load: () => import('../star/MoonwolfTrail').then((m) => ({ default: m.MoonwolfTrailGame })),
    orientation: 'portrait',
    howTo: ['Tap the three displayed numbers in order.', 'A completed trail awards 50 + five times its starting number; mistakes cost 10 points.', 'Tap tiles or use keys 1–9.'],
    art: '/artwork/moonwolf-trail-banner.png',
  },
  'piggy-vault-puzzle': {
    load: () => import('../star/PiggyVaultPuzzle').then((m) => ({ default: m.PiggyVaultPuzzleGame })),
    orientation: 'portrait',
    howTo: ['Choose two distinct tiles that add to the displayed amount.', 'A correct pair awards 35 + twice the amount; mistakes cost 10 points.', 'Tap tiles or use keys 1–9.'],
    art: '/artwork/piggy-vault-puzzle-banner.png',
  },
};
