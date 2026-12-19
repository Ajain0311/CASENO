import { STAR_EXPANSION, STAR_RULES } from '@caseno/shared/gaming';
import type { TickClientEntry } from '../client-types';

const expansion: Record<string, TickClientEntry> = Object.fromEntries(STAR_EXPANSION.map(entry => [entry.id, {

  load: entry.kind === 'poker'
    ? () => import('../star/Poker').then(m => ({ default: m.poker(entry.id) }))
    : entry.kind === 'keno'
    ? () => import('../star/Keno').then(m => ({ default: m.keno(entry.id) }))
    : entry.kind === 'bingo'
    ? () => import('../star/Bingo').then(m => ({ default: m.bingo(entry.id) }))
    : entry.kind === 'wheel'
    ? () => import('../star/Wheel').then(m => ({ default: m.wheel(entry.id) }))
    : entry.kind === 'cards'
    ? () => import('../star/Cards').then(m => ({ default: m.cards(entry.id) }))
    : entry.kind === 'match'
    ? () => import('../star/Match').then(m => ({ default: m.match(entry.id) }))
    : entry.kind === 'fish'
    ? () => import('../star/Fish').then(m => ({ default: m.fish(entry.id) }))
    : entry.kind === 'hunt'
    ? () => import('../star/Hunt').then(m => ({ default: m.hunt(entry.id) }))
    : entry.kind === 'gem'
    ? () => import('../star/Gem').then(m => ({ default: m.gem(entry.id) }))
    : entry.kind === 'rhythm'
    ? () => import('../star/Rhythm').then(m => ({ default: m.rhythm(entry.id) }))
    : entry.kind === 'dash'
    ? () => import('../star/Dash').then(m => ({ default: m.dash(entry.id) }))
    : entry.kind === 'board'
    ? () => import('../star/Board').then(m => ({ default: m.board(entry.id) }))
    : entry.kind === 'reels'
    ? () => import('../star/Reels').then(m => ({ default: m.reels(entry.id) }))
    : () => Promise.reject(new Error('Unknown Star family')),
  orientation: 'portrait',
  howTo: [...STAR_RULES[entry.kind].howTo],
  art: '/artwork/' + entry.id + '-banner.png',
}]));

export const STAR_CLIENT: Record<string, TickClientEntry> = {
  ...expansion,
  'leopard-relic-hunt': {
    load: () => import('../star/StarPuzzleGames').then((m) => ({ default: m.LeopardRelicHuntGame })),
    orientation: 'portrait',
    howTo: ['Find the relic number shown above the grid.', 'Correct relics award 20 + twice their value; mistakes cost 10 points.', 'Tap tiles or use keys 1–9.'],
    art: '/artwork/leopard-relic-hunt-banner.png',
  },
  'moonwolf-trail': {
    load: () => import('../star/StarPuzzleGames').then((m) => ({ default: m.MoonwolfTrailGame })),
    orientation: 'portrait',
    howTo: ['Tap the three displayed numbers in order.', 'A completed trail awards 50 + five times its starting number; mistakes cost 10 points.', 'Tap tiles or use keys 1–9.'],
    art: '/artwork/moonwolf-trail-banner.png',
  },
  'piggy-vault-puzzle': {
    load: () => import('../star/StarPuzzleGames').then((m) => ({ default: m.PiggyVaultPuzzleGame })),
    orientation: 'portrait',
    howTo: ['Choose two distinct tiles that add to the displayed amount.', 'A correct pair awards 35 + twice the amount; mistakes cost 10 points.', 'Tap tiles or use keys 1–9.'],
    art: '/artwork/piggy-vault-puzzle-banner.png',
  },
};
