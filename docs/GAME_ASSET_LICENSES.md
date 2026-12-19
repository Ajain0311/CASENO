# GAME_ASSET_LICENSES.md — Open-Source & Original Asset Attribution

Phase 8 requires zero paid assets or copyrighted casino artwork.

## Asset Inventory

| Asset Category | Source / Implementation | License / Ownership |
| --- | --- | --- |
| Playing Cards & Suit Graphics (`SolitaireGame`) | Original React + CSS card UI and Unicode suits (`♠ ♥ ♦ ♣`) | Original project source (CASENO) |
| Puzzle Tiles & UI Icons (`Puzzle2048Game`, `MemoryMatchGame`, `TicTacToeGame`) | `lucide-react` vector icons & pure Tailwind CSS surfaces | ISC License (`lucide-react`) / Original CASENO source |
| Arcade Canvas Rendering (`SnakeGame`, `BrickBreakerGame`) | Original HTML5 2D Canvas geometry rendering | Original project source (CASENO) |
| Sound Effects (`apps/web/src/games/shared/sound.ts`) | Original Web Audio API oscillator tones (`AudioContext`), user-mutable & autoplay-compliant | Original project source (CASENO) |

No proprietary game packs, ROMs, images, or paid audio bundles are included.

## Star reels and stage
The 14 packs in tick/star/reelSkins.ts, paths, horizons, seal textures, rays, motes and lighting in tick/star/Reels.tsx and kit/stage.ts are original procedural CASENO artwork authored for this repository. Same terms as project source. System fonts and existing CASENO sound events only. No external assets.

Star board maps in tick/star/Board.ts use original procedural tokens, island cuts, scenery and obstacle paths authored for CASENO under project source terms. Existing sound events only.

Star dash in tick/star/Dash.ts uses original CASENO actor silhouettes, skyline paths, roadway and collectible illustrations under project source terms. Existing sound events only.

Star rhythm · tick/star/Rhythm.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Star gem · tick/star/Gem.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Star hunt · tick/star/Hunt.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Star fish · tick/star/Fish.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Star match · tick/star/Match.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Star cards · tick/star/Cards.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Star wheel · tick/star/Wheel.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Star bingo · tick/star/Bingo.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Star keno · tick/star/Keno.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Star poker · tick/star/Poker.ts uses original procedural CASENO paths, textures and scenery under project source terms and existing sound events.

Standalone Star puzzles · LeopardRelicHunt.ts, MoonwolfTrail.ts and PiggyVaultPuzzle.ts contain original procedural animal portraits, foliage, ice and coins drawn for CASENO. Project source terms apply.

Shooting · All eight clients under tick/shooting use original procedural scenery and foreground art created for CASENO, including the fairground, abyss, crystal valley, asteroid belt, galactic core, flooded ruins, industrial port and pearl grotto. kit/scenery.ts contains the drawing and caching routines. Project source terms apply. Existing audio retained.

Arcade · All eight clients in tick/arcade use original CASENO character and landscape paths, tower windows, floor inlays, orchard fruit and enamel collectibles created with kit/scenery.ts. Project source terms apply.

puzzle · Original CASENO procedural facets, enclosures, medallions, fox, card backs, embossed tiles, woodwork, station and laboratory backgrounds in tick/puzzle use kit/scenery.ts under project source terms. Existing audio retained.

racing · Original CASENO procedural rider silhouettes, hulls, vehicle bodies, helmets, skyline plates, coast foliage, track details and garden creatures in tick/racing use kit/scenery.ts under project source terms. Existing audio retained.

strategy · Original CASENO procedural board inlays, crown counters, card table, festival pawns, pin flags, ship decks, tile profiles, enamel linework and piece finishes in tick/strategy use kit/scenery.ts under project source terms. Existing audio retained.

sports · Original CASENO procedural field scenery, crowd and lighting, court and table finishes, paddle and mallet silhouettes, dart flights, pins, archery, cricket and goalkeeper artwork in tick/sports use kit/scenery.ts under project source terms. Existing audio retained.
