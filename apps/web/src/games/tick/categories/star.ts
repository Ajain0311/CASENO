import { STAR_EXPANSION, STAR_GAMES } from '@caseno/shared/gaming';
import type { TickClientEntry } from '../client-types';

const UPGRADED_TIER1 = new Set<string>([
  'leopard-relic-hunt',
  'moonwolf-trail',
  'piggy-vault-puzzle',
  'ember-imp-rush',
  'crimson-bull-charge',
  'jade-toad-jump',
  'celestial-qilin-dash',
  'deep-tentacle-escape',
  'emberwing-flight',
  'prairie-bison-run',
  'citadel-siege-run',
  'midnight-outbreak-escape',
  'savanna-trail-ride',
  'gorilla-canopy-dash',
  'snowfall-parcel-hunt',
  'last-light-outpost',
  'bengal-tiger-trail',
  'wyrm-sentinel-trial',
  'winter-surprise-search',
  'feather-frenzy',
  'haunted-relic-search',
  'wildlife-tracker-challenge',
  'river-angler-challenge',
  'ducky-pond-rescue',
  'coral-crown-expedition',
  'eight-armed-reef-rescue',
  'ancient-shark-chase',
  'sunny-duck-pond',
  'clover-duck-pond',
  'velocity-breakpoint',
  'twin-orbit-timing',
  'triple-orbit-challenge',
  'color-orbit-precision',
  'number-constellation',
  'number-galaxy-memory',
  'bright-star-constellations',
  'starlight-number-memory',
  'fiesta-tile-parade',
  'yuletide-tile-lights',
  'lantern-festival-tiles',
  // Tier 5 (bingo final + 9 board)
  'moonlight-bingo-grid',
  'fox-crystal-trail',
  'desert-lantern-quest',
  'serpent-temple-trial',
  'marble-legion-route',
  'sandstone-prince-quest',
  'island-compass-quest',
  'polar-compass-board',
  'city-block-route',
  'buccaneer-map-quest',
  // Tier 6 (board final + 8 gem)
  'serpent-temple-expedition',
  'night-citadel-maze',
  'cavern-gold-rush',
  'golden-wyrm-quest',
  'orchard-cluster-party',
  'wyrm-crystal-cache',
  'jewel-cluster-gallery',
  'diamond-vault-clusters',
  'crystal-chain-crusher',
  'tropical-fruit-clusters',
  // Tier 7 (1 gem + 6 match + 3 reels)
  'crown-jewel-cache',
  'cat-relic-quest',
  'winter-gift-workshop',
  'spring-rabbit-match',
  'emerald-clover-cache',
  'pumpkin-light-match',
  'piglet-savings-match',
  'mummy-relic-vault',
  'pepper-triple-heat',
  'jade-palace-relics',
  // Tier 8 (10 reels)
  'sunstone-vault',
  'celestial-fortune-seals',
  'bison-triple-stamp',
  'retro-triple-align',
  'vintage-symbol-align',
  'gilded-triple-align',
  'molten-triple-align',
  'quantum-symbol-circuit',
  'twin-crystal-alignment',
  'midnight-triple-align',
  // Tier 9 (1 reels + 9 rhythm)
  'golden-celestial-seal',
  'global-football-cup',
  'solar-firebird-realm',
  'tiger-guardian-trial',
  'bone-beat-festival',
  'festival-beat-party',
  'coral-circuit-trials',
  'balance-dragon-rhythm',
  'thunder-crown-trial',
  'skeleton-rock-rhythm',
]);

const originals = import.meta.glob<{ default: import('../star/scene').Production }>('../star/originals/*.ts');

const expansion: Record<string, TickClientEntry> = Object.fromEntries(
  STAR_EXPANSION.filter((entry) => !UPGRADED_TIER1.has(entry.id)).map((entry) => [
    entry.id,
    {
      load: async () => {
        const original = originals['../star/originals/' + entry.id + '.ts'];
        if (!original) throw new Error('Missing scene for ' + entry.id);
        const [{ default: track }, { production }, art] = await Promise.all([
          original(),
          import('../star/scene'),
          import('../../kit/materials').then((m) => m.loadArt(entry.id)),
        ]);
        return { default: production(entry.id, art, track) };
      },
      orientation: 'portrait',
      howTo: [STAR_GAMES.find(d=>d.meta.id===entry.id)!.meta.instructions, 'Keep a streak for a bonus. Beat the timer below the board.'],
      preview: '/games/'+entry.id+'/preview.webp',
      art: '/artwork/' + entry.id + '-banner.png',
    },
  ]),
);

export const STAR_CLIENT: Record<string, TickClientEntry> = {
  ...expansion,
};
