import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { retryWithBackoff } from '@/lib/retry';
import type { GameEngineProps } from '../core/types';
import type { TickClientEntry } from '../tick/client-types';
import { ARCADE_CLIENT } from '../tick/categories/arcade';
import { PUZZLE_CLIENT } from '../tick/categories/puzzle';
import { RACING_CLIENT } from '../tick/categories/racing';
import { SHOOTING_CLIENT } from '../tick/categories/shooting';
import { SPORTS_CLIENT } from '../tick/categories/sports';
import { STRATEGY_CLIENT } from '../tick/categories/strategy';
import { STAR_CLIENT } from '../tick/categories/star';

export type LazyGameComponent = LazyExoticComponent<ComponentType<GameEngineProps>>;

export interface GameLoadingTheme {
  accent: string;
  accentSecondary: string;
  bg: string;
  tagline: string;
}

export interface ClientGameInfo {
  load: () => Promise<{ default: ComponentType<GameEngineProps> }>;
  orientation: 'portrait' | 'landscape' | 'any';
  /** Pre-play bullet lines; empty for legacy engines (the shell has bespoke copy for those). */
  howTo: string[];
  art: string;
  preview?: string;
  loadingTheme?: GameLoadingTheme;
  isTick: boolean;
}

const LEGACY: Record<string, ClientGameInfo> = {
  'ocean-hunter': { load: () => import('../ocean-hunter/OceanHunterGame'), orientation: 'landscape', howTo: [], art: '/artwork/ocean-hunter-banner.svg', isTick: false },
  'nova-raid': { load: () => import('../nova-raid/NovaRaidGame'), orientation: 'landscape', howTo: [], art: '/artwork/nova-raid-banner.svg', isTick: false },
  'disc-duel': { load: () => import('../disc-duel/DiscDuelGame'), orientation: 'any', howTo: [], art: '/artwork/disc-duel-banner.svg', isTick: false },
  'fruit-catch': { load: () => import('../fruit-catch/FruitCatchGame'), orientation: 'portrait', howTo: [], art: '/artwork/fruit-catch-banner.svg', isTick: false },
  'brick-blitz': { load: () => import('../brick-blitz/BrickBlitzGame'), orientation: 'portrait', howTo: [], art: '/artwork/brick-blitz-banner.svg', isTick: false },
};

const STAR_TIER1: Record<string, ClientGameInfo> = {
  'leopard-relic-hunt': {
    load: () => import('../leopard-relic-hunt/index'),
    orientation: 'any',
    howTo: [
      'Swap adjacent carved relics on the 7×7 basalt grid to trigger waterfall cascades.',
      'Match 4 for Sun-Burst Cross Bombs; match 5 for Color-Wipe Claw Idols!',
      'Keep cascades rolling so the courtyard flood basin never reaches 100%.',
    ],
    art: '/artwork/leopard-relic-hunt-banner.png',
    preview: '/games/leopard-relic-hunt/preview.webp',
    loadingTheme: {
      accent: '#fbbf24',
      accentSecondary: '#34d399',
      bg: 'radial-gradient(circle at 50% 30%, #2a1e08, #070b14 78%)',
      tagline: 'Setting the 7×7 relic altar…',
    },
    isTick: true,
  },
  'moonwolf-trail': {
    load: () => import('../moonwolf-trail/index'),
    orientation: 'any',
    howTo: [
      'Skate smoothly across the frozen alpine lake leaving glowing aurora ribbons.',
      'Close loops back to Sanctuary around Crystals & Yetis to shatter the enclosed area.',
      'Use Howl Rush (Space/Shift) to outrun hunters and protect your 3 Spirit Hearts!',
    ],
    art: '/artwork/moonwolf-trail-banner.png',
    preview: '/games/moonwolf-trail/preview.webp',
    loadingTheme: {
      accent: '#38bdf8',
      accentSecondary: '#5eead4',
      bg: 'radial-gradient(circle at 50% 30%, #0e2e57, #050a16 78%)',
      tagline: 'Freezing the alpine lake…',
    },
    isTick: true,
  },
  'piggy-vault-puzzle': {
    load: () => import('../piggy-vault-puzzle/index'),
    orientation: 'any',
    howTo: [
      'Aim the overhead Brass Bullion Cannon and fire heavy bouncing coins.',
      'Smash Ruby Vault Locks, TNT Kegs, and green x2 Split Gears!',
      'Catch drops in Pip’s rolling bottom cart for +1 Free Ball!',
    ],
    art: '/artwork/piggy-vault-puzzle-banner.png',
    preview: '/games/piggy-vault-puzzle/preview.webp',
    loadingTheme: {
      accent: '#fbbf24',
      accentSecondary: '#f97316',
      bg: 'radial-gradient(circle at 50% 30%, #3d180c, #0a0708 78%)',
      tagline: 'Loading the brass cannon…',
    },
    isTick: true,
  },
  'ember-imp-rush': {
    load: () => import('../ember-imp-rush/index'),
    orientation: 'any',
    howTo: [
      'Fly freely in 360° across the blazing kiln arena with WASD or drag.',
      'Aim blazing heat bolts to clear swarms & Kiln Core Bosses; grab Cyan Shards for Triple Shot!',
      'Press Space/Shift for Flame-Ring Dash through tight packs!',
    ],
    art: '/artwork/ember-imp-rush-banner.png',
    preview: '/games/ember-imp-rush/preview.webp',
    loadingTheme: {
      accent: '#fb923c',
      accentSecondary: '#38bdf8',
      bg: 'radial-gradient(circle at 50% 30%, #5c1906, #0b0607 78%)',
      tagline: 'Booting volcanic arena…',
    },
    isTick: true,
  },
  'crimson-bull-charge': {
    load: () => import('../crimson-bull-charge/index'),
    orientation: 'any',
    howTo: [
      'Steer continuously behind Rojo in full 3D down the crimson sandstone canyon.',
      'Hold Charge (Space/Hold) to shatter timber barricades into flying planks; hit Ramps to vault rocks!',
      'Grab Golden Salt Licks for Horn Fury and protect your 3 Armor Hearts!',
    ],
    art: '/artwork/crimson-bull-charge-banner.png',
    preview: '/games/crimson-bull-charge/preview.webp',
    loadingTheme: {
      accent: '#f97316',
      accentSecondary: '#facc15',
      bg: 'radial-gradient(circle at 50% 30%, #6b240c, #0d0707 78%)',
      tagline: 'Entering 3D sandstone canyon…',
    },
    isTick: true,
  },
  'jade-toad-jump': {
    load: () => import('../jade-toad-jump/index'),
    orientation: 'any',
    howTo: [
      'Pull back (slingshot) to launch Toad in parabolic arcs across floating Lily Rafts.',
      'Tap mid-air to whip Toad’s Grapple Tongue at Dragonflies and swing Lanterns!',
      'Bounce off pink Mushroom Springs and stay out of snapping Koi water!',
    ],
    art: '/artwork/jade-toad-jump-banner.png',
    preview: '/games/jade-toad-jump/preview.webp',
    loadingTheme: {
      accent: '#34d399',
      accentSecondary: '#fde047',
      bg: 'radial-gradient(circle at 50% 30%, #0c4a32, #050f0d 78%)',
      tagline: 'Floating lily rafts across the pond…',
    },
    isTick: true,
  },
  'celestial-qilin-dash': {
    load: () => import('../celestial-qilin-dash/index'),
    orientation: 'any',
    howTo: [
      'Race across the 3D marble sky-causeway weaving smoothly around storm pylons.',
      'Double-Jump onto suspended glowing Jade Rails to grind cleanly over broken chasms!',
      'Use Cloud Dash (Space/Shift) and chime floating Bronze Bells!',
    ],
    art: '/artwork/celestial-qilin-dash-banner.png',
    preview: '/games/celestial-qilin-dash/preview.webp',
    loadingTheme: {
      accent: '#fde047',
      accentSecondary: '#818cf8',
      bg: 'radial-gradient(circle at 50% 30%, #271f6e, #08091a 78%)',
      tagline: 'Ascending 3D sky bridge…',
    },
    isTick: true,
  },
  'deep-tentacle-escape': {
    load: () => import('../deep-tentacle-escape/index'),
    orientation: 'any',
    howTo: [
      'Swim freely in 360° across the luminous abyss trench using WASD or drag.',
      'Blast glowing yellow sucker tips on giant Kraken Tentacles to sever them for Treasure Pearls!',
      'Trigger Ink Cloud Dash (Space/Shift) to slip past eels and mines!',
    ],
    art: '/artwork/deep-tentacle-escape-banner.png',
    preview: '/games/deep-tentacle-escape/preview.webp',
    loadingTheme: {
      accent: '#22d3ee',
      accentSecondary: '#c084fc',
      bg: 'radial-gradient(circle at 50% 30%, #063d5c, #040814 78%)',
      tagline: 'Deploying abyssal WebGL trench…',
    },
    isTick: true,
  },
  'emberwing-flight': {
    load: () => import('../emberwing-flight/index'),
    orientation: 'any',
    howTo: [
      'Bank & dive freely in full 3D through molten canyon arches—skim lava for Turbo Airspeed!',
      'Fire Solar Missiles (Click/F) to detonate Obsidian Turrets off ledges.',
      'Barrel Roll (Space/Shift) to smash through hazards and clear every Fire Ring!',
    ],
    art: '/artwork/emberwing-flight-banner.png',
    preview: '/games/emberwing-flight/preview.webp',
    loadingTheme: {
      accent: '#fb923c',
      accentSecondary: '#67e8f9',
      bg: 'radial-gradient(circle at 50% 30%, #6e2212, #0d0608 78%)',
      tagline: 'Launching 3D molten canyon flight…',
    },
    isTick: true,
  },
  'prairie-bison-run': {
    load: () => import('../prairie-bison-run/index'),
    orientation: 'any',
    howTo: [
      'Steer smoothly up/down to rescue calves into a 6-Bison Stampede Herd!',
      'Click or press Space to Lasso Vault cleanly over boulders and dynamite.',
      'Charge through wooden crates & armored Bandit Wagons for massive multipliers!',
    ],
    art: '/artwork/prairie-bison-run-banner.png',
    preview: '/games/prairie-bison-run/preview.webp',
    loadingTheme: {
      accent: '#fbbf24',
      accentSecondary: '#38bdf8',
      bg: 'radial-gradient(circle at 50% 30%, #78350f, #0d0805 78%)',
      tagline: 'Mobilizing the sunset stampede…',
    },
    isTick: true,
  },
};

const STAR_TIER2: Record<string, ClientGameInfo> = {
  'citadel-siege-run': {
    load: () => import('../citadel-siege-run/index'),
    orientation: 'any',
    howTo: [
      'Steer continuously across the 3D stone drawbridge with pointer or A/D.',
      'Hold Space / Shift (or hold on screen) to lower the Iron Ram and smash oak Castle Gates!',
      'Tap W / Up or VAULT to leap spike trenches and steer clear of blazing fireball craters.',
    ],
    art: '/artwork/citadel-siege-run-banner.png',
    preview: '/games/citadel-siege-run/preview.webp',
    loadingTheme: {
      accent: '#f59e0b',
      accentSecondary: '#38bdf8',
      bg: 'radial-gradient(circle at 50% 30%, #451a03, #090d16 78%)',
      tagline: 'Rolling up the Ironclad Battering Ram…',
    },
    isTick: true,
  },
  'midnight-outbreak-escape': {
    load: () => import('../midnight-outbreak-escape/index'),
    orientation: 'any',
    howTo: [
      'Move freely in 360° across the blackout subway using WASD / Arrows or pointer drag.',
      'Shine your dynamic flashlight toward threats—Silver Rounds fire automatically & upgrade via Crates.',
      'Press Space / Shift when surrounded to unleash a 210px UV Flashbang Shockwave.',
    ],
    art: '/artwork/midnight-outbreak-escape-banner.png',
    preview: '/games/midnight-outbreak-escape/preview.webp',
    loadingTheme: {
      accent: '#a855f7',
      accentSecondary: '#fef08a',
      bg: 'radial-gradient(circle at 50% 30%, #3b0764, #070510 78%)',
      tagline: 'Charging flashlight & silver rounds…',
    },
    isTick: true,
  },
  'savanna-trail-ride': {
    load: () => import('../savanna-trail-ride/index'),
    orientation: 'any',
    howTo: [
      'Steer the 3D Safari Buggy smoothly with pointer or A/D across terracotta trails.',
      'Hit orange Dune Ramps or press W / Up to vault thorny barriers cleanly!',
      'Hold Space / Shift for Nitro Surge through Golden Compass Checkpoints.',
    ],
    art: '/artwork/savanna-trail-ride-banner.png',
    preview: '/games/savanna-trail-ride/preview.webp',
    loadingTheme: {
      accent: '#fb923c',
      accentSecondary: '#38bdf8',
      bg: 'radial-gradient(circle at 50% 30%, #78350f, #0c0a09 78%)',
      tagline: 'Igniting Savanna Rally turbos…',
    },
    isTick: true,
  },
  'gorilla-canopy-dash': {
    load: () => import('../gorilla-canopy-dash/index'),
    orientation: 'any',
    howTo: [
      'Watch Kong swing along the pendulum vine and time your release with the dotted trajectory arc.',
      'Click / Tap / Space to fling forward through high Banana arcs & Golden bunches!',
      'Tap again mid-air near the next Canopy Vine to latch seamlessly without falling.',
    ],
    art: '/artwork/gorilla-canopy-dash-banner.png',
    preview: '/games/gorilla-canopy-dash/preview.webp',
    loadingTheme: {
      accent: '#22c55e',
      accentSecondary: '#facc15',
      bg: 'radial-gradient(circle at 50% 30%, #064e3b, #04120c 78%)',
      tagline: 'Braiding canopy vines aloft…',
    },
    isTick: true,
  },
  'snowfall-parcel-hunt': {
    load: () => import('../snowfall-parcel-hunt/index'),
    orientation: 'any',
    howTo: [
      'Pilot the winter Sleigh with WASD / Arrows or pointer drag high over chalet rooftops.',
      'Lead your shots with the white ballistic arc—parcels inherit Sleigh forward speed!',
      'Drop Parcels into Express Gold Chimneys for 2x bonus while dodging rising Fireworks.',
    ],
    art: '/artwork/snowfall-parcel-hunt-banner.png',
    preview: '/games/snowfall-parcel-hunt/preview.webp',
    loadingTheme: {
      accent: '#38bdf8',
      accentSecondary: '#fde047',
      bg: 'radial-gradient(circle at 50% 30%, #0c4a6e, #050b18 78%)',
      tagline: 'Packing winter parachute parcels…',
    },
    isTick: true,
  },
  'last-light-outpost': {
    load: () => import('../last-light-outpost/index'),
    orientation: 'any',
    howTo: [
      'Move around the central Outpost Core with WASD / Arrows—shield all 3 Core charges!',
      'Click anywhere to fire a piercing Cyan Railgun Beam through aligned drone swarms.',
      'When EMP reaches 100%, press Space / Shift to unleash a screen-clearing shockwave!',
    ],
    art: '/artwork/last-light-outpost-banner.png',
    preview: '/games/last-light-outpost/preview.webp',
    loadingTheme: {
      accent: '#06b6d4',
      accentSecondary: '#fef08a',
      bg: 'radial-gradient(circle at 50% 30%, #083344, #040914 78%)',
      tagline: 'Calibrating orbital railgun optics…',
    },
    isTick: true,
  },
  'bengal-tiger-trail': {
    load: () => import('../bengal-tiger-trail/index'),
    orientation: 'any',
    howTo: [
      'Creep between emerald Stealth Bushes with WASD to stay invisible to Ranger Spotlights!',
      'Aim cursor toward Drones & Golden Relics—click or press Space to lunge at 680 px/s.',
      'Ambush straight out of foliage cover for multiplied predator combo streaks.',
    ],
    art: '/artwork/bengal-tiger-trail-banner.png',
    preview: '/games/bengal-tiger-trail/preview.webp',
    loadingTheme: {
      accent: '#f97316',
      accentSecondary: '#22c55e',
      bg: 'radial-gradient(circle at 50% 30%, #14532d, #06120b 78%)',
      tagline: 'Stalking through mangrove shadows…',
    },
    isTick: true,
  },
  'wyrm-sentinel-trial': {
    load: () => import('../wyrm-sentinel-trial/index'),
    orientation: 'any',
    howTo: [
      'Orbit the Egg Altar with WASD / Arrows or pointer drag—protect all 3 Golden Gems!',
      'Scoop green Wyrm Scales dropped by raiders to evolve Dragonfire into a Triple Cone!',
      'Press Space / Shift for a blazing 230px Dragon Roar shockwave.',
    ],
    art: '/artwork/wyrm-sentinel-trial-banner.png',
    preview: '/games/wyrm-sentinel-trial/preview.webp',
    loadingTheme: {
      accent: '#ef4444',
      accentSecondary: '#34d399',
      bg: 'radial-gradient(circle at 50% 30%, #7c2d12, #090403 78%)',
      tagline: 'Stoking Emerald Wyrm embers…',
    },
    isTick: true,
  },
  'winter-surprise-search': {
    load: () => import('../winter-surprise-search/index'),
    orientation: 'any',
    howTo: [
      'Slide the overhead Magnetic Gantry Crane with pointer or A/D across all 3 conveyor belts.',
      'Click / Space to drop the claw—snag festive Toys and radiant Gold Chests for combos.',
      'Intercept ticking red Snow-Bombs before they roll off the belt edge!',
    ],
    art: '/artwork/winter-surprise-search-banner.png',
    preview: '/games/winter-surprise-search/preview.webp',
    loadingTheme: {
      accent: '#60a5fa',
      accentSecondary: '#fde047',
      bg: 'radial-gradient(circle at 50% 30%, #1e3a8a, #060b19 78%)',
      tagline: 'Powering magnetic gantry crane…',
    },
    isTick: true,
  },
  'feather-frenzy': {
    load: () => import('../feather-frenzy/index'),
    orientation: 'any',
    howTo: [
      'Fly freely across the 3D tropical canopy with pointer / drag or WASD / Arrows.',
      'Strike golden Spark Balloons to pop whole party clusters in explosive combos!',
      'Click / Space to perform an invulnerable Fiesta Swoop barrel-roll through Bamboo Windmills.',
    ],
    art: '/artwork/feather-frenzy-banner.png',
    preview: '/games/feather-frenzy/preview.webp',
    loadingTheme: {
      accent: '#f43f5e',
      accentSecondary: '#facc15',
      bg: 'radial-gradient(circle at 50% 30%, #064e3b, #090d16 78%)',
      tagline: 'Spreading Scarlet Macaw plumage…',
    },
    isTick: true,
  },
};

const STAR_TIER3: Record<string, ClientGameInfo> = {
  'haunted-relic-search': {
    load: () => import('../haunted-relic-search/index'),
    orientation: 'any',
    howTo: [
      'Incorporeal wisps solidify ONLY inside your Salt-Lamp cone—aim beams at spirits so bolts shatter them!',
      'Exorcise ghosts & Sealed Vault Caskets, then scoop purple Vials for Triple Salt Spread.',
      'Press Space / Shift when surrounded to ring the 220px Silver Bell Nova!',
    ],
    art: '/artwork/haunted-relic-search-banner.png',
    preview: '/games/haunted-relic-search/preview.webp',
    loadingTheme: { accent: '#a855f7', accentSecondary: '#fef08a', bg: 'radial-gradient(circle at 50% 30%, #4c1d95, #070510 78%)', tagline: 'Lighting Salt-Lamp lantern…' },
    isTick: true,
  },
  'wildlife-tracker-challenge': {
    load: () => import('../wildlife-tracker-challenge/index'),
    orientation: 'any',
    howTo: [
      'Hover Drone steadily inside emerald Tracks for 0.42s to lock high-value Wildlife Photos!',
      'Aim cursor toward crimson Poacher Drones & Click/Space to shoot Cyan Tranquilizer Nets.',
      'Scoop golden Thermal Bolts for supersonic Drone Turbo surges.',
    ],
    art: '/artwork/wildlife-tracker-challenge-banner.png',
    preview: '/games/wildlife-tracker-challenge/preview.webp',
    loadingTheme: { accent: '#22c55e', accentSecondary: '#38bdf8', bg: 'radial-gradient(circle at 50% 30%, #14532d, #05110a 78%)', tagline: 'Launching Recon Quad-Drone…' },
    isTick: true,
  },
  'river-angler-challenge': {
    load: () => import('../river-angler-challenge/index'),
    orientation: 'any',
    howTo: [
      'Steer continuously down the 3D alpine river rapids with pointer or A/D.',
      'Click / Space to Cast Spinner Hook ahead and reel jumping King Salmon & Trout!',
      'Tap W / Up or JUMP to leap over drifting timber logs cleanly.',
    ],
    art: '/artwork/river-angler-challenge-banner.png',
    preview: '/games/river-angler-challenge/preview.webp',
    loadingTheme: { accent: '#38bdf8', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #075985, #06101c 78%)', tagline: 'Rigging rapid river skiff…' },
    isTick: true,
  },
  'ducky-pond-rescue': {
    load: () => import('../ducky-pond-rescue/index'),
    orientation: 'any',
    howTo: [
      'Steer the Harbor Raft near lost Ducklings with WASD / drag to tow them toward Sanctuary Dock.',
      'Click or press Space for expanding Tidal Waves surfing Ducklings cleanly dockward!',
      'Splash away Snapping Turtles before 3 Ducklings are lost.',
    ],
    art: '/artwork/ducky-pond-rescue-banner.png',
    preview: '/games/ducky-pond-rescue/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#38bdf8', bg: 'radial-gradient(circle at 50% 30%, #075985, #05101c 78%)', tagline: 'Launching harbor rescue raft…' },
    isTick: true,
  },
  'coral-crown-expedition': {
    load: () => import('../coral-crown-expedition/index'),
    orientation: 'any',
    howTo: [
      'Pilot the 3D Bathysphere Sub in XY with pointer / drag or WASD / Arrows.',
      'Click or press Space to fire a Sonar Pulse shattering spiked Sea Mines ahead!',
      'Scoop sunken Royal Crowns & Pearls and ride Cyan Hydro-Turbo rings.',
    ],
    art: '/artwork/coral-crown-expedition-banner.png',
    preview: '/games/coral-crown-expedition/preview.webp',
    loadingTheme: { accent: '#06b6d4', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #083344, #040914 78%)', tagline: 'Pressurizing Bathysphere hull…' },
    isTick: true,
  },
  'eight-armed-reef-rescue': {
    load: () => import('../eight-armed-reef-rescue/index'),
    orientation: 'any',
    howTo: [
      'Watch the Reef Octopus swing along Barnacle anchors toward the dotted blue launch arc.',
      'Tap / Space on the upswing to Jet-Whip straight through locked Clownfish Cages!',
      'Tap again mid-swim near the next Barnacle Anchor while dodging Moray Eels.',
    ],
    art: '/artwork/eight-armed-reef-rescue-banner.png',
    preview: '/games/eight-armed-reef-rescue/preview.webp',
    loadingTheme: { accent: '#f43f5e', accentSecondary: '#22d3ee', bg: 'radial-gradient(circle at 50% 30%, #134e4a, #051018 78%)', tagline: 'Whipping reef tentacles aloft…' },
    isTick: true,
  },
  'ancient-shark-chase': {
    load: () => import('../ancient-shark-chase/index'),
    orientation: 'any',
    howTo: [
      'Steer continuously down the 3D Mariana Trench with pointer or A/D.',
      'Hold Space / touch hold for Jaw-Crush smashing yellow Research Bathyspheres!',
      'Tap W / Up or BREACH to vault spiked Depth Charges cleanly.',
    ],
    art: '/artwork/ancient-shark-chase-banner.png',
    preview: '/games/ancient-shark-chase/preview.webp',
    loadingTheme: { accent: '#60a5fa', accentSecondary: '#ef4444', bg: 'radial-gradient(circle at 50% 30%, #1e3a5f, #020617 78%)', tagline: 'Unleashing Abyssal Megalodon…' },
    isTick: true,
  },
  'sunny-duck-pond': {
    load: () => import('../sunny-duck-pond/index'),
    orientation: 'any',
    howTo: [
      'Aim the pier Water Cannon across the pond (pointer or A/D) with the ballistic bounce line.',
      'Click / Space to launch Golden Floats—bank off green Lotus Bumpers for bounce multipliers!',
      'Never ricochet into patrolling red Bullfrogs (3 chomps = Round Over).',
    ],
    art: '/artwork/sunny-duck-pond-banner.png',
    preview: '/games/sunny-duck-pond/preview.webp',
    loadingTheme: { accent: '#fbbf24', accentSecondary: '#4ade80', bg: 'radial-gradient(circle at 50% 30%, #78350f, #080e18 78%)', tagline: 'Angling lotus water cannon…' },
    isTick: true,
  },
  'clover-duck-pond': {
    load: () => import('../clover-duck-pond/index'),
    orientation: 'any',
    howTo: [
      'Steer your Clover Skiff against gentle river current drift with WASD or pointer drag!',
      'Grab glowing Gold 4-Leaf Clovers for Rainbow Magnet Rush & invulnerability.',
      'Press Space / Shift when Pike close in for a 190px Hydro-Splash deflect wave.',
    ],
    art: '/artwork/clover-duck-pond-banner.png',
    preview: '/games/clover-duck-pond/preview.webp',
    loadingTheme: { accent: '#34d399', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #065f46, #04120c 78%)', tagline: 'Navigating clover stream jets…' },
    isTick: true,
  },
  'velocity-breakpoint': {
    load: () => import('../velocity-breakpoint/index'),
    orientation: 'any',
    howTo: [
      'Hold Click / Space to climb to the Outer Orbit Rail; release to drop cleanly to Inner Rail!',
      'Thread glowing Blue/Gold Neon Gates to build Thermal Velocity Stages up to 8x.',
      'Press W / Enter / E (or tap bottom-right) for a Plasma Vent wave shattering Asteroids!',
    ],
    art: '/artwork/velocity-breakpoint-banner.png',
    preview: '/games/velocity-breakpoint/preview.webp',
    loadingTheme: { accent: '#818cf8', accentSecondary: '#38bdf8', bg: 'radial-gradient(circle at 50% 30%, #1e1b4b, #060714 78%)', tagline: 'Pressurizing plasma orbit rails…' },
    isTick: true,
  },
};

const STAR_TIER4: Record<string, ClientGameInfo> = {
  'twin-orbit-timing': {
    load: () => import('../twin-orbit-timing/index'),
    orientation: 'any',
    howTo: [
      'Hold Click / Space to hop onto Counter-Clockwise Outer Ring; release to drop Clockwise Inner!',
      'Thread luminous Cyan Gates to climb Binary Sync Stage from 1x up to 8x.',
      'Press W / E / Enter to blast nearby red Solar Flares with Polarity Shatter!',
    ],
    art: '/artwork/twin-orbit-timing-banner.png',
    preview: '/games/twin-orbit-timing/preview.webp',
    loadingTheme: { accent: '#38bdf8', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #0c4a6e, #060814 78%)', tagline: 'Syncing counter-spin binary rings…' },
    isTick: true,
  },
  'triple-orbit-challenge': {
    load: () => import('../triple-orbit-challenge/index'),
    orientation: 'any',
    howTo: [
      'Steer smoothly down the rotating 3D Astrolabe track with pointer or A/D.',
      'Hold Space / Shift (or touch hold) for Phase Armor smashing Amber Seals cleanly!',
      'Tap W / Up or VAULT over crimson Laser Beams and swinging Pendulum Blades.',
    ],
    art: '/artwork/triple-orbit-challenge-banner.png',
    preview: '/games/triple-orbit-challenge/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#38bdf8', bg: 'radial-gradient(circle at 50% 30%, #312e81, #090d16 78%)', tagline: 'Engaging brass Astrolabe gears…' },
    isTick: true,
  },
  'color-orbit-precision': {
    load: () => import('../color-orbit-precision/index'),
    orientation: 'any',
    howTo: [
      'Fly freely in 360° using WASD / Arrows or drag around the Chromatic Dynamo.',
      'Tap Space / Shift to cycle Shield Polarity between Cyan, Amber & Magenta!',
      'Shifting cleanly inside matching Prism Orbs unleashes a 160px Sync Nova.',
    ],
    art: '/artwork/color-orbit-precision-banner.png',
    preview: '/games/color-orbit-precision/preview.webp',
    loadingTheme: { accent: '#f43f5e', accentSecondary: '#22d3ee', bg: 'radial-gradient(circle at 50% 30%, #312e81, #090716 78%)', tagline: 'Tuning chromatic prism shields…' },
    isTick: true,
  },
  'number-constellation': {
    load: () => import('../number-constellation/index'),
    orientation: 'any',
    howTo: [
      'Pilot the Astral Satellite across 3 Star Nodes using WASD or drag to weave Cyan Tethers.',
      'Every 3rd Star completes a Constellation Triangle Supernova for x6 combo points!',
      'Click or press Space to blast nearby Meteors with a 210px Pulsar Wave.',
    ],
    art: '/artwork/number-constellation-banner.png',
    preview: '/games/number-constellation/preview.webp',
    loadingTheme: { accent: '#818cf8', accentSecondary: '#fde047', bg: 'radial-gradient(circle at 50% 30%, #1e1b4b, #060814 78%)', tagline: 'Charting cosmic constellation paths…' },
    isTick: true,
  },
  'number-galaxy-memory': {
    load: () => import('../number-galaxy-memory/index'),
    orientation: 'any',
    howTo: [
      'Dim Nebula Runes pay nearly double once illuminated by your 290px Sonar Echo Wave!',
      'Press Space / Shift / Click to trigger Echo Reveal AND stun Void Wraiths.',
      'Collecting Runes fires Void damage automatically at nearest threats.',
    ],
    art: '/artwork/number-galaxy-memory-banner.png',
    preview: '/games/number-galaxy-memory/preview.webp',
    loadingTheme: { accent: '#a855f7', accentSecondary: '#fef08a', bg: 'radial-gradient(circle at 50% 30%, #4c1d95, #070514 78%)', tagline: 'Warming nebula echolocation sonar…' },
    isTick: true,
  },
  'bright-star-constellations': {
    load: () => import('../bright-star-constellations/index'),
    orientation: 'any',
    howTo: [
      'Fly the 3D Delta Starfighter in XY with pointer / drag or WASD / Arrows.',
      'Click or press Space for Twin Ion Pulse shattering Rogue Asteroids ahead!',
      'Dive through Violet Star Crystals for supersonic Starlight Overdrive.',
    ],
    art: '/artwork/bright-star-constellations-banner.png',
    preview: '/games/bright-star-constellations/preview.webp',
    loadingTheme: { accent: '#22d3ee', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #0c4a6e, #040914 78%)', tagline: 'Igniting hyperspace warp thrusters…' },
    isTick: true,
  },
  'starlight-number-memory': {
    load: () => import('../starlight-number-memory/index'),
    orientation: 'any',
    howTo: [
      'Swipe cursor smoothly across flying Astral Orbs & Golden Starlight Comets!',
      'Click or press Space for a wide Starlight Cleave catching 2+ Orbs in one slash.',
      'Avoid slicing spiked crimson Void Bombs (3 detonations = Run Over).',
    ],
    art: '/artwork/starlight-number-memory-banner.png',
    preview: '/games/starlight-number-memory/preview.webp',
    loadingTheme: { accent: '#f59e0b', accentSecondary: '#a855f7', bg: 'radial-gradient(circle at 50% 30%, #4c1d95, #060714 78%)', tagline: 'Sharpening quantum starlight blade…' },
    isTick: true,
  },
  'fiesta-tile-parade': {
    load: () => import('../fiesta-tile-parade/index'),
    orientation: 'any',
    howTo: [
      'Drag toward a neighbor (or click two adjacent tiles) on the 7×7 grid to match 3+!',
      'Match 4 for Firecracker Rockets; match 5 for Color-Clearing Piñata Bombs.',
      'Keep cascading clears rolling to hold back Crowd Pressure before it hits 100%!',
    ],
    art: '/artwork/fiesta-tile-parade-banner.png',
    preview: '/games/fiesta-tile-parade/preview.webp',
    loadingTheme: { accent: '#fb7185', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #881337, #0e050c 78%)', tagline: 'Queuing confetti parade floats…' },
    isTick: true,
  },
  'yuletide-tile-lights': {
    load: () => import('../yuletide-tile-lights/index'),
    orientation: 'any',
    howTo: [
      'Click / Tap any copper wire tile to rotate it 90° clockwise across the 6×6 grid!',
      'Link Gold energized paths from Left Power Bus all the way to Right Holiday Finial.',
      'Completed Circuits surge points & melt Frost—press Space anytime for a quick Melt Spark.',
    ],
    art: '/artwork/yuletide-tile-lights-banner.png',
    preview: '/games/yuletide-tile-lights/preview.webp',
    loadingTheme: { accent: '#38bdf8', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #1e3a8a, #060a18 78%)', tagline: 'Wiring festive circuit bulbs…' },
    isTick: true,
  },
  'lantern-festival-tiles': {
    load: () => import('../lantern-festival-tiles/index'),
    orientation: 'any',
    howTo: [
      'Pilot Dragon Skiff across the festival river using WASD / Arrows or pointer drag.',
      'Collect 3 identical Crimson, Gold, or Jade Lanterns to ignite explosive Sky Salvos!',
      'Press Space / Shift when Firecracker Barges approach for a 200px Hydro Wake.',
    ],
    art: '/artwork/lantern-festival-tiles-banner.png',
    preview: '/games/lantern-festival-tiles/preview.webp',
    loadingTheme: { accent: '#34d399', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #064e3b, #04120c 78%)', tagline: 'Floating evening shrine lanterns…' },
    isTick: true,
  },
};

const STAR_TIER5: Record<string, ClientGameInfo> = {
  'moonlight-bingo-grid': {
    load: () => import('../moonlight-bingo-grid/index'),
    orientation: 'any',
    howTo: [
      'Steer A/D (or tap left/right) and rotate with W/Up to align matching Moonlight Gems.',
      'Connect 4 or more identical Moons, Stars, Suns, or Blossoms orthogonally to shatter!',
      'Press Space/Down to hard drop cleanly & ignite multi-step Gravity Cascades!',
    ],
    art: '/artwork/moonlight-bingo-grid-banner.png',
    preview: '/games/moonlight-bingo-grid/preview.webp',
    loadingTheme: { accent: '#c084fc', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #1e1b4b, #060918 78%)', tagline: 'Shifting moonlight matrix tiles…' },
    isTick: true,
  },
  'fox-crystal-trail': {
    load: () => import('../fox-crystal-trail/index'),
    orientation: 'any',
    howTo: [
      'Steer smoothly down the 3D Autumn Ridge with pointer drag or A/D.',
      'Hold Space / Shift (or hold touch) for Foxfire Dash smashing crimson Briar Walls!',
      'Tap W / Up or LEAP over Fallen Logs and Thorn Pits into purple Crystals.',
    ],
    art: '/artwork/fox-crystal-trail-banner.png',
    preview: '/games/fox-crystal-trail/preview.webp',
    loadingTheme: { accent: '#fb923c', accentSecondary: '#38bdf8', bg: 'radial-gradient(circle at 50% 30%, #7c2d12, #130704 78%)', tagline: 'Charging Foxfire spirit on the ridge…' },
    isTick: true,
  },
  'desert-lantern-quest': {
    load: () => import('../desert-lantern-quest/index'),
    orientation: 'any',
    howTo: [
      'Move in 360° across dunes with WASD / pointer drag while aiming your Sunfire Lantern.',
      'Ignite Shrines & slay Golems to scoop Gold Oil Vials for Triple Sunfire Spread!',
      'Press Space / Shift for Sandstorm Nova blasting all threats within 225px!',
    ],
    art: '/artwork/desert-lantern-quest-banner.png',
    preview: '/games/desert-lantern-quest/preview.webp',
    loadingTheme: { accent: '#fbbf24', accentSecondary: '#f43f5e', bg: 'radial-gradient(circle at 50% 30%, #78350f, #120802 78%)', tagline: 'Igniting dune shrine lanterns…' },
    isTick: true,
  },
  'serpent-temple-trial': {
    load: () => import('../serpent-temple-trial/index'),
    orientation: 'any',
    howTo: [
      'Steer the Jade Serpent continuously in 360° with pointer or A/D across temple stone.',
      'Eat glowing Emerald & Gold Lotus Gems to grow longer and chain x6 multipliers.',
      'Click or press Space for Venom Dash shattering Stone Trap Idols cleanly!',
    ],
    art: '/artwork/serpent-temple-trial-banner.png',
    preview: '/games/serpent-temple-trial/preview.webp',
    loadingTheme: { accent: '#34d399', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #064e3b, #02120d 78%)', tagline: 'Awakening the Jade Temple Serpent…' },
    isTick: true,
  },
  'marble-legion-route': {
    load: () => import('../marble-legion-route/index'),
    orientation: 'any',
    howTo: [
      'Steer the Roman Chariot across the 3D Aqueduct with pointer or A/D claiming Eagles.',
      'Hold Space / Shift (or hold touch) for Testudo Iron Ram smashing Barricades!',
      'Tap W / Up or VAULT over glowing Fire Pots and Ballista Trenches.',
    ],
    art: '/artwork/marble-legion-route-banner.png',
    preview: '/games/marble-legion-route/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#cbd5e1', bg: 'radial-gradient(circle at 50% 30%, #312e81, #0f172a 78%)', tagline: 'Preparing the Legion war chariot…' },
    isTick: true,
  },
  'sandstone-prince-quest': {
    load: () => import('../sandstone-prince-quest/index'),
    orientation: 'any',
    howTo: [
      'Time the pendulum swing arc through the sunlit Sandstone Courtyard.',
      'Click, tap, or press Space to Vault high into hovering Rubies and Crown Chests.',
      'Tap again near forward Gold Rings to latch seamlessly and clear Scorpions!',
    ],
    art: '/artwork/sandstone-prince-quest-banner.png',
    preview: '/games/sandstone-prince-quest/preview.webp',
    loadingTheme: { accent: '#fb923c', accentSecondary: '#fde047', bg: 'radial-gradient(circle at 50% 30%, #7c2d12, #1a0a04 78%)', tagline: 'Unfurling the Silk Grapple Sash…' },
    isTick: true,
  },
  'island-compass-quest': {
    load: () => import('../island-compass-quest/index'),
    orientation: 'any',
    howTo: [
      'Helm the Reef Catamaran in 3D with pointer drag or A/D claiming Doubloons.',
      'Hold Space / Shift (or hold touch) for Tailwind Surge smashing Supply Crates!',
      'Tap W / Up or LEAP over floating Powder Kegs and Coral Sandbars.',
    ],
    art: '/artwork/island-compass-quest-banner.png',
    preview: '/games/island-compass-quest/preview.webp',
    loadingTheme: { accent: '#22d3ee', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #0e7490, #04141d 78%)', tagline: 'Charting the Caribbean Reef Channel…' },
    isTick: true,
  },
  'polar-compass-board': {
    load: () => import('../polar-compass-board/index'),
    orientation: 'any',
    howTo: [
      'Steer the Icebreaker Hovercraft with WASD / pointer drag around drifting Icebergs.',
      'Scoop Gold Aurora Beacons to activate Magnet Rush sweeping nearby pickups.',
      'Press Space / Shift to unleash a Thermal Pulse shattering nearby Icebergs!',
    ],
    art: '/artwork/polar-compass-board-banner.png',
    preview: '/games/polar-compass-board/preview.webp',
    loadingTheme: { accent: '#7dd3fc', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #0369a1, #041220 78%)', tagline: 'Calibrating Arctic Compass Beacons…' },
    isTick: true,
  },
  'city-block-route': {
    load: () => import('../city-block-route/index'),
    orientation: 'any',
    howTo: [
      'Pilot the Express Courier across neon intersections avoiding moving Traffic & Barricades.',
      'Click any glowing Drop Pad (or aim + Space) to dispatch Express Parcels.',
      'Target Gold EXP pads before their ring expires for maximum x6 Express streaks!',
    ],
    art: '/artwork/city-block-route-banner.png',
    preview: '/games/city-block-route/preview.webp',
    loadingTheme: { accent: '#38bdf8', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #334155, #060913 78%)', tagline: 'Routing Neon Metro Express lanes…' },
    isTick: true,
  },
  'buccaneer-map-quest': {
    load: () => import('../buccaneer-map-quest/index'),
    orientation: 'any',
    howTo: [
      'Sail in 360° with WASD / drag while your Deck Cannons fire cleanly toward the cursor.',
      'Sink Ghost Sloops & Galleons and grab Gold Chests for Triple Spread Cannons!',
      'Press Space / Shift for Broadside Ring Nova blasting ships within 225px!',
    ],
    art: '/artwork/buccaneer-map-quest-banner.png',
    preview: '/games/buccaneer-map-quest/preview.webp',
    loadingTheme: { accent: '#fbbf24', accentSecondary: '#ef4444', bg: 'radial-gradient(circle at 50% 30%, #155e75, #03131b 78%)', tagline: 'Loading Broadside Cannon Salvage…' },
    isTick: true,
  },
};

const STAR_TIER6: Record<string, ClientGameInfo> = {
  'serpent-temple-expedition': {
    load: () => import('../serpent-temple-expedition/index'),
    orientation: 'any',
    howTo: [
      'Steer smoothly down the 3D desert canyon with pointer drag or A/D claiming Emerald Ankhs.',
      'Hold Space / Shift (or hold touch) for Solar Scarab Dash smashing Sandstone Seals!',
      'Tap W / Up or LEAP over spinning Saw Blades and glowing Magma Trenches.',
    ],
    art: '/artwork/serpent-temple-expedition-banner.png',
    preview: '/games/serpent-temple-expedition/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#10b981', bg: 'radial-gradient(circle at 50% 30%, #78350f, #140802 78%)', tagline: 'Launching the Solar Scarab Glider…' },
    isTick: true,
  },
  'night-citadel-maze': {
    load: () => import('../night-citadel-maze/index'),
    orientation: 'any',
    howTo: [
      'Move 360° with WASD / drag aiming your violet Torchlight Cone over Citadel Wraiths.',
      'Light Sealed Relic Braziers & banish Sentinels for Lv.3 Triple Spectral Bolts!',
      'Press Space / Shift for Silver Ward Nova damaging every ghost within 225px.',
    ],
    art: '/artwork/night-citadel-maze-banner.png',
    preview: '/games/night-citadel-maze/preview.webp',
    loadingTheme: { accent: '#c084fc', accentSecondary: '#fef08a', bg: 'radial-gradient(circle at 50% 30%, #4c1d95, #070512 78%)', tagline: 'Lighting Midnight Citadel Braziers…' },
    isTick: true,
  },
  'cavern-gold-rush': {
    load: () => import('../cavern-gold-rush/index'),
    orientation: 'any',
    howTo: [
      'Roll your Ore Cart with A/D (or drag) dodging crashing overhead Cave Boulders.',
      'Click gleaming Gold & Sapphire Ore Seams to fling Sonic Pickaxes overhead!',
      'Press Space when boulders crowd for a 3-way Seismic Vertical Drill Volley.',
    ],
    art: '/artwork/cavern-gold-rush-banner.png',
    preview: '/games/cavern-gold-rush/preview.webp',
    loadingTheme: { accent: '#fbbf24', accentSecondary: '#38bdf8', bg: 'radial-gradient(circle at 50% 30%, #713f12, #120a02 78%)', tagline: 'Rolling ore carts down gold seams…' },
    isTick: true,
  },
  'golden-wyrm-quest': {
    load: () => import('../golden-wyrm-quest/index'),
    orientation: 'any',
    howTo: [
      'Bank the 3D Golden Wyrm smoothly with pointer drag or A/D scooping Gold Hoards.',
      'Hold Space / Shift (or hold touch) for Wyrmfire shattering Obsidian Vault Gates!',
      'Tap W / Up or SOAR over Crystal Spires and glowing Magma Flows.',
    ],
    art: '/artwork/golden-wyrm-quest-banner.png',
    preview: '/games/golden-wyrm-quest/preview.webp',
    loadingTheme: { accent: '#fb923c', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #7c2d12, #140502 78%)', tagline: 'Waking the Golden Vault Wyrm…' },
    isTick: true,
  },
  'orchard-cluster-party': {
    load: () => import('../orchard-cluster-party/index'),
    orientation: 'any',
    howTo: [
      'Aim downward across hanging Mango & Berry pegs following the trajectory guide.',
      'Click or press Space firing Fruit Orbs into multi-bounce x6 ricochet chains!',
      'Clear entire Orchard Peg waves for +650 Fiesta Bonus and +4 Shots!',
    ],
    art: '/artwork/orchard-cluster-party-banner.png',
    preview: '/games/orchard-cluster-party/preview.webp',
    loadingTheme: { accent: '#f472b6', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #9d174d, #190512 78%)', tagline: 'Stringing fiesta orchard pegs…' },
    isTick: true,
  },
  'wyrm-crystal-cache': {
    load: () => import('../wyrm-crystal-cache/index'),
    orientation: 'any',
    howTo: [
      'Fly 360° around the Jade Wyrm Vault aiming Dragonfrost Beams toward raiding Miners.',
      'Crack armored Crystal Golems to drop Gold Eggs unlocking Triple Dragonfrost Fan!',
      'Press Space / Shift for Jade Tail Nova blasting nearby raiders within 225px.',
    ],
    art: '/artwork/wyrm-crystal-cache-banner.png',
    preview: '/games/wyrm-crystal-cache/preview.webp',
    loadingTheme: { accent: '#34d399', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #065f46, #02150e 78%)', tagline: 'Charging Jade Dragonfrost beams…' },
    isTick: true,
  },
  'jewel-cluster-gallery': {
    load: () => import('../jewel-cluster-gallery/index'),
    orientation: 'any',
    howTo: [
      'Slide Jewel Pairs with A/D (or tap sides) and rotate with W/Up cleanly.',
      'Connect 4 or more matching Rubies, Sapphires, Emeralds or Topaz orthogonally!',
      'Press Space / Down to Hard-Slam & chain multi-step Royal Gravity Cascades!',
    ],
    art: '/artwork/jewel-cluster-gallery-banner.png',
    preview: '/games/jewel-cluster-gallery/preview.webp',
    loadingTheme: { accent: '#38bdf8', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #312e81, #09071a 78%)', tagline: 'Sorting royal diamond gallery cuts…' },
    isTick: true,
  },
  'diamond-vault-clusters': {
    load: () => import('../diamond-vault-clusters/index'),
    orientation: 'any',
    howTo: [
      'Steer the 3D Sapphire Railcar smoothly down crystal rails collecting Diamonds.',
      'Hold Space / Shift (or hold touch) for Sonic Drill smashing towering Quartz Walls!',
      'Tap W / Up or HOP over crimson Laser Tripwires and green Acid Pools.',
    ],
    art: '/artwork/diamond-vault-clusters-banner.png',
    preview: '/games/diamond-vault-clusters/preview.webp',
    loadingTheme: { accent: '#60a5fa', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #1e3a8a, #050a1a 78%)', tagline: 'Spinning up the Sonic Diamond Drill…' },
    isTick: true,
  },
  'crystal-chain-crusher': {
    load: () => import('../crystal-chain-crusher/index'),
    orientation: 'any',
    howTo: [
      'Slide the Neon Energy Paddle smoothly with pointer or A/D deflecting Prism Orbs.',
      'Strike near paddle edges for sharp angled volleys shattering top Crystal waves.',
      'Press Space anytime to ignite Wide Magnetic Overcharge (+50% paddle width)!',
    ],
    art: '/artwork/crystal-chain-crusher-banner.png',
    preview: '/games/crystal-chain-crusher/preview.webp',
    loadingTheme: { accent: '#22d3ee', accentSecondary: '#f472b6', bg: 'radial-gradient(circle at 50% 30%, #0e7490, #050914 78%)', tagline: 'Energizing Neon Prism Deflectors…' },
    isTick: true,
  },
  'tropical-fruit-clusters': {
    load: () => import('../tropical-fruit-clusters/index'),
    orientation: 'any',
    howTo: [
      'Surf the Fiesta Lagoon with WASD / drag weaving clear of spinning Tiki Blades.',
      'Grab Gold Smoothies to trigger Magnet Vortex pulling all nearby Fruit Clusters!',
      'Press Space / Shift when surrounded for a 190px Citrus Pulse Shockwave!',
    ],
    art: '/artwork/tropical-fruit-clusters-banner.png',
    preview: '/games/tropical-fruit-clusters/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#fb7185', bg: 'radial-gradient(circle at 50% 30%, #047857, #031510 78%)', tagline: 'Blending sunlit lagoon fruit waves…' },
    isTick: true,
  },
};

const STAR_TIER7: Record<string, ClientGameInfo> = {
  'crown-jewel-cache': {
    load: () => import('../crown-jewel-cache/index'),
    orientation: 'any',
    howTo: [
      'Glide smoothly along the 3D vaulted stone nave with pointer drag or A/D to claim Sovereign Gems.',
      'Hold Space / Shift (or hold touch) for Sovereign Dash shattering Sealed Iron Gates cleanly!',
      'Tap W / Up or LEAP over Obsidian Pendulums and molten Lava Pits.',
    ],
    art: '/artwork/crown-jewel-cache-banner.png',
    preview: '/games/crown-jewel-cache/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#38bdf8', bg: 'radial-gradient(circle at 50% 30%, #1e3a8a, #070b18 78%)', tagline: 'Opening Sovereign Crown Vault…' },
    isTick: true,
  },
  'cat-relic-quest': {
    load: () => import('../cat-relic-quest/index'),
    orientation: 'any',
    howTo: [
      'Sweep your golden Moonbeam Cone in 360° with cursor or drag over Shadow Scarabs.',
      'Light Sealed Sphinx Shrines to drop Relics unlocking Lv.3 Triple Moonbolts!',
      'Press Space / Shift for Bastet Claw Nova slashing raiders within 225px!',
    ],
    art: '/artwork/cat-relic-quest-banner.png',
    preview: '/games/cat-relic-quest/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#c084fc', bg: 'radial-gradient(circle at 50% 30%, #581c87, #0a0514 78%)', tagline: 'Waking Bastet Moonblade Arena…' },
    isTick: true,
  },
  'winter-gift-workshop': {
    load: () => import('../winter-gift-workshop/index'),
    orientation: 'any',
    howTo: [
      'Steer beneath elf conveyors with A/D (or drag) dodging falling Nutcrackers!',
      'Click or tap floating Gift Crates to wrap them with Magnet Bolts (Gold Crates 2x!).',
      'Press Space / Shift for Triple Ribbon Salvo clearing overhead bombs & crates fast!',
    ],
    art: '/artwork/winter-gift-workshop-banner.png',
    preview: '/games/winter-gift-workshop/preview.webp',
    loadingTheme: { accent: '#38bdf8', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #0c4a6e, #060d1a 78%)', tagline: 'Powering Toymaker Magnet Cart…' },
    isTick: true,
  },
  'spring-rabbit-match': {
    load: () => import('../spring-rabbit-match/index'),
    orientation: 'any',
    howTo: [
      'Release on the rising forward arc (Tap / Space) to vault smoothly into hovering Blooms!',
      'Tap or press Space near forward Blossom Rings to latch cleanly above Brambles.',
      'Thread over bobbing Meadow Hornets to keep Golden Carrot & x6 chains flying!',
    ],
    art: '/artwork/spring-rabbit-match-banner.png',
    preview: '/games/spring-rabbit-match/preview.webp',
    loadingTheme: { accent: '#f472b6', accentSecondary: '#4ade80', bg: 'radial-gradient(circle at 50% 30%, #14532d, #06180e 78%)', tagline: 'Tying Meadow Blossom Ribbons…' },
    isTick: true,
  },
  'emerald-clover-cache': {
    load: () => import('../emerald-clover-cache/index'),
    orientation: 'any',
    howTo: [
      'Weave smoothly through the enchanted 3D forest glade with pointer drag or A/D gathering Clovers.',
      'Hold Space / Shift (or hold touch) for Stag Dash crashing straight through Bramble Gates!',
      'Tap W / Up or LEAP over Spinning Roots and Emerald Chasm Gaps.',
    ],
    art: '/artwork/emerald-clover-cache-banner.png',
    preview: '/games/emerald-clover-cache/preview.webp',
    loadingTheme: { accent: '#4ade80', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #065f46, #02120b 78%)', tagline: 'Charging Enchanted Clover Glade…' },
    isTick: true,
  },
  'pumpkin-light-match': {
    load: () => import('../pumpkin-light-match/index'),
    orientation: 'any',
    howTo: [
      'Sweep your amber Jack-o-Lantern Cone over Crows & Golems for 2x Ember damage!',
      'Ignite sealed Pumpkin Shrines dropping Upgrade Candies toward Lv.3 Triple Embers.',
      'Press Space / Shift when swarmed for Harvest Flare blasting raiders within 225px!',
    ],
    art: '/artwork/pumpkin-light-match-banner.png',
    preview: '/games/pumpkin-light-match/preview.webp',
    loadingTheme: { accent: '#f97316', accentSecondary: '#84cc16', bg: 'radial-gradient(circle at 50% 30%, #7c2d12, #0b0503 78%)', tagline: 'Kindling Hollow Harvester Lanterns…' },
    isTick: true,
  },
  'piglet-savings-match': {
    load: () => import('../piglet-savings-match/index'),
    orientation: 'any',
    howTo: [
      'Slide falling Coin, Note, Bar & Crown pairs across the 6×12 Treasury Matrix with A/D.',
      'Rotate pairs with W / Up (or tap center) to pre-align 4+ matching clusters cleanly.',
      'Press Space / Down (or tap base) to slam & detonate multi-step gravity jackpots!',
    ],
    art: '/artwork/piglet-savings-match-banner.png',
    preview: '/games/piglet-savings-match/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#f472b6', bg: 'radial-gradient(circle at 50% 30%, #831843, #12050e 78%)', tagline: 'Unlocking Treasury 6×12 Vault…' },
    isTick: true,
  },
  'mummy-relic-vault': {
    load: () => import('../mummy-relic-vault/index'),
    orientation: 'any',
    howTo: [
      'Surf down the 3D sandstone sepulchre with pointer drag or A/D snagging Scarab Seals.',
      'Hold Space / Shift (or hold touch) for Anubis Sprint smashing Ancient Stone Bars!',
      'Tap W / Up or LEAP over Spinning Ankhs and Cursed Acid Channels.',
    ],
    art: '/artwork/mummy-relic-vault-banner.png',
    preview: '/games/mummy-relic-vault/preview.webp',
    loadingTheme: { accent: '#fbbf24', accentSecondary: '#a855f7', bg: 'radial-gradient(circle at 50% 30%, #78350f, #110903 78%)', tagline: 'Unsealing Pyramid Sepulchre…' },
    isTick: true,
  },
  'pepper-triple-heat': {
    load: () => import('../pepper-triple-heat/index'),
    orientation: 'any',
    howTo: [
      'Surf 360° across the Volcanic Skillet with WASD / pointer drag collecting Searing Chilies.',
      'Snag Golden Salsa Relics for a 245px Magnetic Vortex pulling chilies right to you!',
      'Press Space / Shift when Cleavers close in for Triple Scoville Blast within 190px!',
    ],
    art: '/artwork/pepper-triple-heat-banner.png',
    preview: '/games/pepper-triple-heat/preview.webp',
    loadingTheme: { accent: '#ef4444', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #991b1b, #140404 78%)', tagline: 'Heating Volcanic Skillet Arena…' },
    isTick: true,
  },
  'jade-palace-relics': {
    load: () => import('../jade-palace-relics/index'),
    orientation: 'any',
    howTo: [
      'Glide the Imperial Lacquer Tray smoothly with pointer drag or A/D catching the Jade Orb!',
      'Bounce near tray edges to fire steep bank shots behind top Ming Ceramic rows.',
      'Press Space to ignite Wide Dynasty Magnet expanding tray width +45%!',
    ],
    art: '/artwork/jade-palace-relics-banner.png',
    preview: '/games/jade-palace-relics/preview.webp',
    loadingTheme: { accent: '#10b981', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #064e3b, #03120e 78%)', tagline: 'Polishing Jade Palace Relics…' },
    isTick: true,
  },
};

const STAR_TIER8: Record<string, ClientGameInfo> = {
  'sunstone-vault': {
    load: () => import('../sunstone-vault/index'),
    orientation: 'any',
    howTo: [
      'Steer down the 3D sunlit causeway with pointer drag or A/D sweeping Golden Sunstones.',
      'Hold Space / Shift (or hold touch) for Jaguar Dash smashing Basalt Seals!',
      'Tap W / Up or LEAP cleanly over spinning Saw Blades and glowing Magma Trenches.',
    ],
    art: '/artwork/sunstone-vault-banner.png',
    preview: '/games/sunstone-vault/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#fb923c', bg: 'radial-gradient(circle at 50% 30%, #78350f, #140802 78%)', tagline: 'Illuminating Sunstone Causeway…' },
    isTick: true,
  },
  'celestial-fortune-seals': {
    load: () => import('../celestial-fortune-seals/index'),
    orientation: 'any',
    howTo: [
      'Move 360° with WASD / drag sweeping your golden Starlight Cone over Void Wisps.',
      'Shatter Sealed Zodiac Urns to drop Relics unlocking Lv.3 Triple Starbolts!',
      'Press Space / Shift for Supernova Pulse blasting every raider within 225px!',
    ],
    art: '/artwork/celestial-fortune-seals-banner.png',
    preview: '/games/celestial-fortune-seals/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#a855f7', bg: 'radial-gradient(circle at 50% 30%, #312e81, #070918 78%)', tagline: 'Aligning Celestial Fortune Seals…' },
    isTick: true,
  },
  'bison-triple-stamp': {
    load: () => import('../bison-triple-stamp/index'),
    orientation: 'any',
    howTo: [
      'Steer along canyon rails with A/D (or drag) dodging falling Powder Kegs!',
      'Click or tap drifting Bison Crates to stamp seals (Gold Brands pay 2x!).',
      'Press Space / Shift for Triple Stampede Salvo clearing overhead waves fast!',
    ],
    art: '/artwork/bison-triple-stamp-banner.png',
    preview: '/games/bison-triple-stamp/preview.webp',
    loadingTheme: { accent: '#fb923c', accentSecondary: '#fde047', bg: 'radial-gradient(circle at 50% 30%, #7c2d12, #140703 78%)', tagline: 'Firing Frontier Rail Lassos…' },
    isTick: true,
  },
  'retro-triple-align': {
    load: () => import('../retro-triple-align/index'),
    orientation: 'any',
    howTo: [
      'Steer the Synthwave Chrome Paddle smoothly with pointer drag or A/D!',
      'Angle edge deflections behind upper 7-Bit CRT brick tiers cleanly.',
      'Press Space to activate Overdrive Wide Bar expanding paddle width +45%!',
    ],
    art: '/artwork/retro-triple-align-banner.png',
    preview: '/games/retro-triple-align/preview.webp',
    loadingTheme: { accent: '#ec4899', accentSecondary: '#22d3ee', bg: 'radial-gradient(circle at 50% 30%, #701a75, #090314 78%)', tagline: 'Booting Synthwave CRT Breaker…' },
    isTick: true,
  },
  'vintage-symbol-align': {
    load: () => import('../vintage-symbol-align/index'),
    orientation: 'any',
    howTo: [
      'Release on the rising swing arc (Tap / Space) to vault smoothly through Bells!',
      'Tap or press Space near forward Brass Cogs to grapple cleanly above Steam Vents.',
      'Thread above bobbing Steam Saws to preserve x6 Chronometer chains!',
    ],
    art: '/artwork/vintage-symbol-align-banner.png',
    preview: '/games/vintage-symbol-align/preview.webp',
    loadingTheme: { accent: '#fbbf24', accentSecondary: '#38bdf8', bg: 'radial-gradient(circle at 50% 30%, #713f12, #140c04 78%)', tagline: 'Winding Clockwork Pendulum…' },
    isTick: true,
  },
  'gilded-triple-align': {
    load: () => import('../gilded-triple-align/index'),
    orientation: 'any',
    howTo: [
      'Slide falling 7-Crest, Emerald, Star & Crown pairs across the 6×12 vault with A/D.',
      'Rotate pairs with W / Up (or tap center) to pre-align 4+ bullion clusters.',
      'Press Space / Down (or tap base) to slam & detonate multi-step gravity chains!',
    ],
    art: '/artwork/gilded-triple-align-banner.png',
    preview: '/games/gilded-triple-align/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#10b981', bg: 'radial-gradient(circle at 50% 30%, #78350f, #0d0904 78%)', tagline: 'Stacking Art-Deco 6×12 Bullion…' },
    isTick: true,
  },
  'molten-triple-align': {
    load: () => import('../molten-triple-align/index'),
    orientation: 'any',
    howTo: [
      'Surf 360° across the Foundry Floor with WASD / drag collecting Forge Ingots.',
      'Grab Gold Crucibles for a 245px Magnetic Vortex pulling Ingots right in!',
      'Press Space / Shift near Slag Blades for Quench Blast knockback within 190px!',
    ],
    art: '/artwork/molten-triple-align-banner.png',
    preview: '/games/molten-triple-align/preview.webp',
    loadingTheme: { accent: '#f97316', accentSecondary: '#fde047', bg: 'radial-gradient(circle at 50% 30%, #9a3412, #140402 78%)', tagline: 'Heating Foundry Anvil Arena…' },
    isTick: true,
  },
  'quantum-symbol-circuit': {
    load: () => import('../quantum-symbol-circuit/index'),
    orientation: 'any',
    howTo: [
      'Carve down the 3D fiber bus with pointer drag or A/D sweeping Quantum Nodes.',
      'Hold Space / Shift (or hold touch) for Hyper Boost breaching Firewall Gates!',
      'Tap W / Up or LEAP cleanly over Arc Conduits and Glitch Trenches.',
    ],
    art: '/artwork/quantum-symbol-circuit-banner.png',
    preview: '/games/quantum-symbol-circuit/preview.webp',
    loadingTheme: { accent: '#22d3ee', accentSecondary: '#f472b6', bg: 'radial-gradient(circle at 50% 30%, #0e7490, #040914 78%)', tagline: 'Routing Quantum Fiber Bus…' },
    isTick: true,
  },
  'twin-crystal-alignment': {
    load: () => import('../twin-crystal-alignment/index'),
    orientation: 'any',
    howTo: [
      'Sweep pointer downward across the Crystal Cavern to aim your Prism Cannon.',
      'Click or press Space firing Amethyst Orbs through Gold Twin Crystal pegs!',
      'Clear an entire peg constellation for +650 Wave Bonus and +4 fresh Orbs.',
    ],
    art: '/artwork/twin-crystal-alignment-banner.png',
    preview: '/games/twin-crystal-alignment/preview.webp',
    loadingTheme: { accent: '#38bdf8', accentSecondary: '#c084fc', bg: 'radial-gradient(circle at 50% 30%, #1e3a8a, #060918 78%)', tagline: 'Charging Ricochet Prism Cannon…' },
    isTick: true,
  },
  'midnight-triple-align': {
    load: () => import('../midnight-triple-align/index'),
    orientation: 'any',
    howTo: [
      'Surf down 3D twilight rooftops with pointer drag or A/D claiming Lunar Crests.',
      'Hold Space / Shift (or hold touch) for Eclipse Dash smashing Iron Seals!',
      'Tap W / Up or LEAP cleanly over Brass Scythes and Eclipse Chasms.',
    ],
    art: '/artwork/midnight-triple-align-banner.png',
    preview: '/games/midnight-triple-align/preview.webp',
    loadingTheme: { accent: '#c084fc', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #4c1d95, #070412 78%)', tagline: 'Expressing Midnight Clocktower…' },
    isTick: true,
  },
};

const STAR_TIER9: Record<string, ClientGameInfo> = {
  'golden-celestial-seal': {
    load: () => import('../golden-celestial-seal/index'),
    orientation: 'any',
    howTo: [
      'Carve down the 3D orbital sky-bridge with pointer drag or A/D sweeping Golden Seals.',
      'Hold Space / Shift (or hold touch) for Dawn Surge smashing Eclipse Gates!',
      'Tap W / Up or LEAP cleanly over Solar Lasers and Meteor Rifts.',
    ],
    art: '/artwork/golden-celestial-seal-banner.png',
    preview: '/games/golden-celestial-seal/preview.webp',
    loadingTheme: { accent: '#facc15', accentSecondary: '#38bdf8', bg: 'radial-gradient(circle at 50% 30%, #78350f, #0f0a04 78%)', tagline: 'Launching Sun Chariot Sky-Bridge…' },
    isTick: true,
  },
  'global-football-cup': {
    load: () => import('../global-football-cup/index'),
    orientation: 'any',
    howTo: [
      'Sprint touchline rails with A/D (or drag) dodging falling Red Cards!',
      'Click or tap Trophy Targets to fire volleys (Gold World Cups pay 2x!).',
      'Press Space / Shift for Hat-Trick Volley clearing cards & targets fast!',
    ],
    art: '/artwork/global-football-cup-banner.png',
    preview: '/games/global-football-cup/preview.webp',
    loadingTheme: { accent: '#4ade80', accentSecondary: '#fde047', bg: 'radial-gradient(circle at 50% 30%, #14532d, #051409 78%)', tagline: 'Floodlighting Global Stadium Pitch…' },
    isTick: true,
  },
  'solar-firebird-realm': {
    load: () => import('../solar-firebird-realm/index'),
    orientation: 'any',
    howTo: [
      'Sweep your amber Solar Cone over Ash Phantoms for 2x Firebolt damage!',
      'Kindle Phoenix Braziers to drop Plume Relics unlocking Lv.3 Triple Firebolts.',
      'Press Space / Shift for Solar Nova blasting every raider within 225px!',
    ],
    art: '/artwork/solar-firebird-realm-banner.png',
    preview: '/games/solar-firebird-realm/preview.webp',
    loadingTheme: { accent: '#f97316', accentSecondary: '#fde047', bg: 'radial-gradient(circle at 50% 30%, #7f1d1d, #140504 78%)', tagline: 'Kindling Phoenix Sky Sanctum…' },
    isTick: true,
  },
  'tiger-guardian-trial': {
    load: () => import('../tiger-guardian-trial/index'),
    orientation: 'any',
    howTo: [
      'Carve down the 3D bamboo path with pointer drag or A/D collecting Talismans.',
      'Hold Space / Shift (or hold touch) for Tiger Dash shattering Jade Ward Doors!',
      'Tap W / Up or LEAP cleanly over Bamboo Trap Stakes and Spike Trenches.',
    ],
    art: '/artwork/tiger-guardian-trial-banner.png',
    preview: '/games/tiger-guardian-trial/preview.webp',
    loadingTheme: { accent: '#10b981', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #064e3b, #03120b 78%)', tagline: 'Entering Bamboo Guardian Trial…' },
    isTick: true,
  },
  'bone-beat-festival': {
    load: () => import('../bone-beat-festival/index'),
    orientation: 'any',
    howTo: [
      'Release on the rising forward arc (Tap / Space) to vault smoothly into Sugar Skulls!',
      'Tap or press Space near forward Candle Rings to latch cleanly above Bone Spikes.',
      'Arc over oscillating Calavera Drones to keep x6 Gold Skull chains!',
    ],
    art: '/artwork/bone-beat-festival-banner.png',
    preview: '/games/bone-beat-festival/preview.webp',
    loadingTheme: { accent: '#f472b6', accentSecondary: '#fbbf24', bg: 'radial-gradient(circle at 50% 30%, #581c87, #0c0416 78%)', tagline: 'Tying Marigold Fiesta Ribbons…' },
    isTick: true,
  },
  'festival-beat-party': {
    load: () => import('../festival-beat-party/index'),
    orientation: 'any',
    howTo: [
      'Slide falling Piñata, Drum, Mask & Star pairs across the 6×12 stage with A/D.',
      'Rotate pairs with W / Up (or tap center) to pre-stage 4+ matching clusters.',
      'Press Space / Down (or tap base) to slam & detonate Samba gravity cascades!',
    ],
    art: '/artwork/festival-beat-party-banner.png',
    preview: '/games/festival-beat-party/preview.webp',
    loadingTheme: { accent: '#fde047', accentSecondary: '#f472b6', bg: 'radial-gradient(circle at 50% 30%, #9d174d, #160410 78%)', tagline: 'Dropping Samba 6×12 Dancefloor…' },
    isTick: true,
  },
  'coral-circuit-trials': {
    load: () => import('../coral-circuit-trials/index'),
    orientation: 'any',
    howTo: [
      'Surf 360° across reef currents with WASD / pointer drag collecting Neon Pearls.',
      'Grab Abyssal Conches for a 245px Magnetic Vortex pulling Pearls straight in!',
      'Press Space / Shift near Venom Spines for Tidal Pulse knockback within 190px!',
    ],
    art: '/artwork/coral-circuit-trials-banner.png',
    preview: '/games/coral-circuit-trials/preview.webp',
    loadingTheme: { accent: '#22d3ee', accentSecondary: '#fde047', bg: 'radial-gradient(circle at 50% 30%, #155e75, #04121a 78%)', tagline: 'Spinning Reef Turbine Arena…' },
    isTick: true,
  },
  'balance-dragon-rhythm': {
    load: () => import('../balance-dragon-rhythm/index'),
    orientation: 'any',
    howTo: [
      'Slide the Yin-Yang Paddle cleanly with pointer drag or A/D deflecting Spirit Orbs!',
      'Clip paddle edges to fire steep bank shots through Gold Lotus porcelain tiers.',
      'Press Space for Harmony Wide Bar expanding paddle span +45%!',
    ],
    art: '/artwork/balance-dragon-rhythm-banner.png',
    preview: '/games/balance-dragon-rhythm/preview.webp',
    loadingTheme: { accent: '#34d399', accentSecondary: '#fde047', bg: 'radial-gradient(circle at 50% 30%, #065f46, #03140e 78%)', tagline: 'Balancing Yin-Yang Dragon Orbs…' },
    isTick: true,
  },
  'thunder-crown-trial': {
    load: () => import('../thunder-crown-trial/index'),
    orientation: 'any',
    howTo: [
      'Carve down the 3D storm skyway with pointer drag or A/D sweeping Royal Bolts.',
      'Hold Space / Shift (or hold touch) for Lightning Dash shattering Tempest Pillars!',
      'Tap W / Up or LEAP cleanly over Arc Wires and Crimson Storm Trenches.',
    ],
    art: '/artwork/thunder-crown-trial-banner.png',
    preview: '/games/thunder-crown-trial/preview.webp',
    loadingTheme: { accent: '#38bdf8', accentSecondary: '#facc15', bg: 'radial-gradient(circle at 50% 30%, #1e3a8a, #050918 78%)', tagline: 'Charging Storm Spire Skyway…' },
    isTick: true,
  },
  'skeleton-rock-rhythm': {
    load: () => import('../skeleton-rock-rhythm/index'),
    orientation: 'any',
    howTo: [
      'Aim downward across hanging Skull Cymbals & Amps with mouse or touch.',
      'Click or press Space launching Gold Pick Orbs for multi-peg ricochets!',
      'Clear an entire peg array for +650 Encore Bonus and +4 fresh Picks!',
    ],
    art: '/artwork/skeleton-rock-rhythm-banner.png',
    preview: '/games/skeleton-rock-rhythm/preview.webp',
    loadingTheme: { accent: '#c084fc', accentSecondary: '#fde047', bg: 'radial-gradient(circle at 50% 30%, #4c1d95, #080414 78%)', tagline: 'Tuning Encore Stage Amps…' },
    isTick: true,
  },
};

const tick = (m: Record<string, TickClientEntry>): Record<string, ClientGameInfo> =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { ...v, isTick: true }]));

/**
 * Dynamic per-game registry using React.lazy code-splitting: each engine ships in its own chunk
 * and is never bundled into the initial Player entrypoint.
 */
const CLIENT_GAMES: Record<string, ClientGameInfo> = {
  ...LEGACY,
  ...tick(SHOOTING_CLIENT),
  ...tick(ARCADE_CLIENT),
  ...tick(PUZZLE_CLIENT),
  ...tick(RACING_CLIENT),
  ...tick(STRATEGY_CLIENT),
  ...tick(SPORTS_CLIENT),
  ...tick(STAR_CLIENT),
  ...STAR_TIER1,
  ...STAR_TIER2,
  ...STAR_TIER3,
  ...STAR_TIER4,
  ...STAR_TIER5,
  ...STAR_TIER6,
  ...STAR_TIER7,
  ...STAR_TIER8,
  ...STAR_TIER9,
};

export function getClientGameInfo(engineKey: string | null | undefined): ClientGameInfo | null {
  return (engineKey && Object.prototype.hasOwnProperty.call(CLIENT_GAMES, engineKey) && CLIENT_GAMES[engineKey]) || null;
}

/** Banner artwork by slug/engine key. */
export function getGameArt(key: string | null | undefined): string | undefined {
  return getClientGameInfo(key)?.art;
}

/** Short looping animated preview by slug/engine key. */
export function getGamePreview(key: string | null | undefined): string | undefined {
  return getClientGameInfo(key)?.preview;
}

const cachedComponents = new Map<string, LazyGameComponent>();
const preloadedModules = new Map<string, Promise<unknown>>();

function loadModuleWithRetry(
  engineKey: string,
  loader: () => Promise<{ default: ComponentType<GameEngineProps> }>,
): Promise<{ default: ComponentType<GameEngineProps> }> {
  return retryWithBackoff(loader, 2, 350).catch((err) => {
    preloadedModules.delete(engineKey);
    cachedComponents.delete(engineKey);
    throw err;
  });
}

export function resetGameModuleCache(engineKey: string | null | undefined): void {
  if (!engineKey) return;
  preloadedModules.delete(engineKey);
  cachedComponents.delete(engineKey);
}

export function preloadGameModule(engineKey: string | null | undefined): Promise<unknown> | null {
  const info = getClientGameInfo(engineKey);
  if (!info || !engineKey) return null;
  let promise = preloadedModules.get(engineKey);
  if (!promise) {
    promise = loadModuleWithRetry(engineKey, info.load);
    preloadedModules.set(engineKey, promise);
  }
  return promise;
}

export function getLazyGameComponent(engineKey: string | null | undefined): LazyGameComponent | null {
  const info = getClientGameInfo(engineKey);
  if (!info || !engineKey) return null;
  let comp = cachedComponents.get(engineKey);
  if (!comp) {
    comp = lazy(() => loadModuleWithRetry(engineKey, info.load));
    cachedComponents.set(engineKey, comp);
  }
  return comp;
}
