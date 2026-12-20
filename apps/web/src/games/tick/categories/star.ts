import { STAR_EXPANSION, STAR_RULES } from '@caseno/shared/gaming';
import type { TickClientEntry } from '../client-types';

const originals = import.meta.glob<{ default: import('../star/scene').Production }>('../star/originals/*.ts');

const expansion: Record<string, TickClientEntry> = Object.fromEntries(STAR_EXPANSION.map(entry => [entry.id, {
  load: async () => {
    const original=originals['../star/originals/'+entry.id+'.ts'];
    if(!original) throw new Error('Missing scene for '+entry.id);
    const [{default:track},{production},art]=await Promise.all([
      original(),import('../star/scene'),import('../../kit/materials').then(m=>m.loadArt(entry.id))
    ]);
    return {default:production(entry.id,art,track)};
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
