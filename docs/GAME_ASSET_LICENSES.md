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

## Individual game scenes

Each upgraded Tier 1–9 game ships its local runtime assets under `apps/web/public/games/<slug>/` (`hero.webp`, `prop.webp` defringed on dark & light backgrounds, `world.webp`, `banner.png`, and `preview.webp`) plus its lobby banner in `apps/web/public/artwork/<slug>-banner.png`. Remaining un-upgraded scenes ship three WebP files under `apps/web/public/scenes/<slug>/`. The hero and prop cutouts are original AI-generated illustrations authored for CASENO, while only the photographic environments below are [CC0](https://polyhaven.com/license) resized crops from the linked Poly Haven panorama. All banners and animated WebP previews for Tiers 1–9 are rendered directly from each game's scene elements with synthesized Web Audio cues.

The per-game budgets are 384 KiB for decoded-on-demand WebP downloads combined and 640 KiB for the separate lobby PNG. Audio is synthesized. To reproduce posters, start the web Vite server on localhost port 5173, install playwright-core in a directory on NODE_PATH, and run `node scripts/render-posters.cjs <slug> ...` from the repository root with Chromium installed. Each poster combines a live sandbox frame with its scene art and title.

Tier 10 reuses the credited Star scene cutouts. Sports, shooting and arcade add original AI-generated hero and prop cutouts prepared as WebP sprites. These original cutouts carry no third-party CC0 claim. The linked Poly Haven panoramas are [CC0](https://polyhaven.com/license). These 36 titles use local scenes in `apps/web/public/scenes/<slug>/` and headless canvas captures for the posters and preview animations. Recreate the latter with `node scripts/game-previews.cjs <slug> ...` using Vite, playwright-core, Chromium and ffmpeg. The separate 320×200 preview budget is 160 KiB per title.

| Game | Poly Haven environment |
|---|---|
| leopard-relic-hunt | [bellapais_abbey_ruins](https://polyhaven.com/a/bellapais_abbey_ruins) |
| moonwolf-trail | [misty_pines](https://polyhaven.com/a/misty_pines) |
| piggy-vault-puzzle | [bank_vault](https://polyhaven.com/a/bank_vault) |
| mummy-relic-vault | [roofless_ruins](https://polyhaven.com/a/roofless_ruins) |
| ember-imp-rush | [industrial_pipe_and_valve_01](https://polyhaven.com/a/industrial_pipe_and_valve_01) |
| lucky-hog-savings | [leadenhall_market](https://polyhaven.com/a/leadenhall_market) |
| crimson-bull-charge | [valley_of_desolation](https://polyhaven.com/a/valley_of_desolation) |
| pepper-triple-heat | [roof_garden](https://polyhaven.com/a/roof_garden) |
| velocity-breakpoint | [aerodynamics_workshop](https://polyhaven.com/a/aerodynamics_workshop) |
| river-angler-challenge | [monbachtal_riverbank](https://polyhaven.com/a/monbachtal_riverbank) |
| twin-orbit-timing | [horn-koppe_snow](https://polyhaven.com/a/horn-koppe_snow) |
| cat-relic-quest | [pine_attic](https://polyhaven.com/a/pine_attic) |
| ducky-pond-rescue | [pond](https://polyhaven.com/a/pond) |
| fox-crystal-trail | [dark_autumn_forest](https://polyhaven.com/a/dark_autumn_forest) |
| triple-orbit-challenge | [machine_shop_03](https://polyhaven.com/a/machine_shop_03) |
| jade-palace-relics | [courtyard](https://polyhaven.com/a/courtyard) |
| desert-lantern-quest | [courtyard_night](https://polyhaven.com/a/courtyard_night) |
| cavern-gold-rush | [small_cave](https://polyhaven.com/a/small_cave) |
| winter-gift-workshop | [christmas_photo_studio_04](https://polyhaven.com/a/christmas_photo_studio_04) |
| sunstone-vault | [amphitheatre_zanzibar_fort](https://polyhaven.com/a/amphitheatre_zanzibar_fort) |
| fiesta-tile-parade | [pretville_street](https://polyhaven.com/a/pretville_street) |
| global-football-cup | [orlando_stadium](https://polyhaven.com/a/orlando_stadium) |
| snowfall-parcel-hunt | [passendorf_snow](https://polyhaven.com/a/passendorf_snow) |
| jade-toad-jump | [lakeside](https://polyhaven.com/a/lakeside) |
| golden-wyrm-quest | [cave_wall](https://polyhaven.com/a/cave_wall) |
| coral-crown-expedition | [simons_town_rocks](https://polyhaven.com/a/simons_town_rocks) |
| celestial-qilin-dash | [autumn_field_puresky](https://polyhaven.com/a/autumn_field_puresky) |
| deep-tentacle-escape | [aristea_wreck_puresky](https://polyhaven.com/a/aristea_wreck_puresky) |
| solar-firebird-realm | [blouberg_sunrise_1](https://polyhaven.com/a/blouberg_sunrise_1) |
| last-light-outpost | [frozen_lake](https://polyhaven.com/a/frozen_lake) |
| bengal-tiger-trail | [epping_forest_01](https://polyhaven.com/a/epping_forest_01) |
| emberwing-flight | [industrial_sunset](https://polyhaven.com/a/industrial_sunset) |
| eight-armed-reef-rescue | [ushaka_sea_world_aquarium](https://polyhaven.com/a/ushaka_sea_world_aquarium) |
| prairie-bison-run | [grasslands_sunset](https://polyhaven.com/a/grasslands_sunset) |
| tiger-guardian-trial | [spooky_bamboo_morning](https://polyhaven.com/a/spooky_bamboo_morning) |
| ancient-shark-chase | [forest_cave](https://polyhaven.com/a/forest_cave) |
| bone-beat-festival | [clarens_night_01](https://polyhaven.com/a/clarens_night_01) |
| citadel-siege-run | [monkstown_castle](https://polyhaven.com/a/monkstown_castle) |
| wyrm-sentinel-trial | [castle_zavelstein_cellar](https://polyhaven.com/a/castle_zavelstein_cellar) |
| serpent-temple-trial | [bellapais_abbey_cloister](https://polyhaven.com/a/bellapais_abbey_cloister) |
| celestial-fortune-seals | [artist_workshop](https://polyhaven.com/a/artist_workshop) |
| marble-legion-route | [kourion_stadium](https://polyhaven.com/a/kourion_stadium) |
| sandstone-prince-quest | [stone_alley_02](https://polyhaven.com/a/stone_alley_02) |
| number-constellation | [blue_lagoon_night](https://polyhaven.com/a/blue_lagoon_night) |
| bison-triple-stamp | [belfast_sunset](https://polyhaven.com/a/belfast_sunset) |
| winter-surprise-search | [winter_evening](https://polyhaven.com/a/winter_evening) |
| island-compass-quest | [secluded_beach](https://polyhaven.com/a/secluded_beach) |
| festival-beat-party | [st_peters_square_night](https://polyhaven.com/a/st_peters_square_night) |
| retro-triple-align | [neon_photostudio](https://polyhaven.com/a/neon_photostudio) |
| sunny-duck-pond | [hamburg_canal](https://polyhaven.com/a/hamburg_canal) |
| orchard-cluster-party | [citrus_orchard](https://polyhaven.com/a/citrus_orchard) |
| capital-debate-duel | [brown_photostudio_01](https://polyhaven.com/a/brown_photostudio_01) |
| twenty-one-studio | [blue_photo_studio](https://polyhaven.com/a/blue_photo_studio) |
| jazz-crown-cards | [warm_bar](https://polyhaven.com/a/warm_bar) |
| wyrm-crystal-cache | [blue_grotto](https://polyhaven.com/a/blue_grotto) |
| yuletide-tile-lights | [christmas_photo_studio_01](https://polyhaven.com/a/christmas_photo_studio_01) |
| coral-circuit-trials | [blue_lagoon](https://polyhaven.com/a/blue_lagoon) |
| number-galaxy-memory | [belfast_sunset_puresky](https://polyhaven.com/a/belfast_sunset_puresky) |
| balance-dragon-rhythm | [lauter_waterfall](https://polyhaven.com/a/lauter_waterfall) |
| vintage-symbol-align | [industrial_wooden_attic](https://polyhaven.com/a/industrial_wooden_attic) |
| gilded-triple-align | [empty_workshop](https://polyhaven.com/a/empty_workshop) |
| polar-compass-board | [winter_lake_01](https://polyhaven.com/a/winter_lake_01) |
| spring-rabbit-match | [abandoned_greenhouse](https://polyhaven.com/a/abandoned_greenhouse) |
| midnight-outbreak-escape | [dresden_station_night](https://polyhaven.com/a/dresden_station_night) |
| city-block-route | [modern_evening_street](https://polyhaven.com/a/modern_evening_street) |
| color-orbit-precision | [blocky_photo_studio](https://polyhaven.com/a/blocky_photo_studio) |
| feather-frenzy | [bamboo_tunnel](https://polyhaven.com/a/bamboo_tunnel) |
| thunder-crown-trial | [approaching_storm](https://polyhaven.com/a/approaching_storm) |
| carnival-wild-cards | [music_hall_02](https://polyhaven.com/a/music_hall_02) |
| savanna-trail-ride | [dikhololo_sunset](https://polyhaven.com/a/dikhololo_sunset) |
| molten-triple-align | [boiler_room](https://polyhaven.com/a/boiler_room) |
| lantern-festival-tiles | [pond_bridge_night](https://polyhaven.com/a/pond_bridge_night) |
| bright-star-constellations | [blaubeuren_night](https://polyhaven.com/a/blaubeuren_night) |
| haunted-relic-search | [church_museum](https://polyhaven.com/a/church_museum) |
| jewel-cluster-gallery | [entrance_hall](https://polyhaven.com/a/entrance_hall) |
| buccaneer-map-quest | [small_harbour_sunset](https://polyhaven.com/a/small_harbour_sunset) |
| emerald-clover-cache | [meadow](https://polyhaven.com/a/meadow) |
| wildlife-tracker-challenge | [waterbuck_trail](https://polyhaven.com/a/waterbuck_trail) |
| pumpkin-light-match | [waterkloof_farm](https://polyhaven.com/a/waterkloof_farm) |
| crown-combination-cards | [ballroom](https://polyhaven.com/a/ballroom) |
| diamond-vault-clusters | [vintage_measuring_lab](https://polyhaven.com/a/vintage_measuring_lab) |
| gorilla-canopy-dash | [green_sanctuary](https://polyhaven.com/a/green_sanctuary) |
| skeleton-rock-rhythm | [music_hall_01](https://polyhaven.com/a/music_hall_01) |
| crystal-chain-crusher | [peppermint_powerplant](https://polyhaven.com/a/peppermint_powerplant) |
| prosperity-puzzle-vault | [machine_shop_02](https://polyhaven.com/a/machine_shop_02) |
| piglet-savings-match | [lythwood_room](https://polyhaven.com/a/lythwood_room) |
| serpent-temple-expedition | [drackenstein_quarry](https://polyhaven.com/a/drackenstein_quarry) |
| tropical-fruit-clusters | [fish_hoek_beach](https://polyhaven.com/a/fish_hoek_beach) |
| quantum-symbol-circuit | [moon_lab](https://polyhaven.com/a/moon_lab) |
| twin-crystal-alignment | [hikers_cave](https://polyhaven.com/a/hikers_cave) |
| neon-night-beat | [cobblestone_street_night](https://polyhaven.com/a/cobblestone_street_night) |
| tropical-parade-rhythm | [illovo_beach_balcony](https://polyhaven.com/a/illovo_beach_balcony) |
| crown-jewel-cache | [chapel_day](https://polyhaven.com/a/chapel_day) |
| moonlight-bingo-grid | [lake_pier](https://polyhaven.com/a/lake_pier) |
| starlight-number-memory | [abandoned_workshop_02](https://polyhaven.com/a/abandoned_workshop_02) |
| night-citadel-maze | [neurathen_rock_castle](https://polyhaven.com/a/neurathen_rock_castle) |
| midnight-triple-align | [freight_station](https://polyhaven.com/a/freight_station) |
| golden-celestial-seal | [rocky_ridge](https://polyhaven.com/a/rocky_ridge) |
| clover-duck-pond | [near_the_river_01](https://polyhaven.com/a/near_the_river_01) |
| capitol-strategy-cards | [church_meeting_room](https://polyhaven.com/a/church_meeting_room) |
| merge-tiles | [art_studio](https://polyhaven.com/a/art_studio) |
| sudoku-sprint | [church_museum_table](https://polyhaven.com/a/church_museum_table) |
| pair-flip | [brown_photostudio_03](https://polyhaven.com/a/brown_photostudio_03) |
| block-fit | [industrial_workshop_foundry](https://polyhaven.com/a/industrial_workshop_foundry) |
| gem-swap | [evening_museum_courtyard](https://polyhaven.com/a/evening_museum_courtyard) |
| liquid-sort | [abandoned_tiled_room](https://polyhaven.com/a/abandoned_tiled_room) |
| maze-escape | [mosaic_tunnel](https://polyhaven.com/a/mosaic_tunnel) |
| word-hunt | [garden_nook](https://polyhaven.com/a/garden_nook) |
| slide-tiles | [outdoor_workshop](https://polyhaven.com/a/outdoor_workshop) |
| number-drop | [empty_warehouse_01](https://polyhaven.com/a/empty_warehouse_01) |
| highway-racer | [dry_cracked_lake](https://polyhaven.com/a/dry_cracked_lake) |
| rocket-dash | [concrete_tunnel](https://polyhaven.com/a/concrete_tunnel) |
| ninja-run | [vignaioli_night](https://polyhaven.com/a/vignaioli_night) |
| bike-rush | [fouriesburg_mountain_lookout](https://polyhaven.com/a/fouriesburg_mountain_lookout) |
| drift-master | [small_harbor_02](https://polyhaven.com/a/small_harbor_02) |
| traffic-escape | [venetian_crossroads](https://polyhaven.com/a/venetian_crossroads) |
| boat-racing | [petit_port](https://polyhaven.com/a/petit_port) |
| hill-rider | [bambanani_sunset](https://polyhaven.com/a/bambanani_sunset) |
| zombie-escape | [graveyard_pathways](https://polyhaven.com/a/graveyard_pathways) |
| tank-battle | [overcast_industrial_courtyard](https://polyhaven.com/a/overcast_industrial_courtyard) |
| four-in-a-row | [abandoned_games_room_01](https://polyhaven.com/a/abandoned_games_room_01) |
| mine-sweep | [abandoned_workshop](https://polyhaven.com/a/abandoned_workshop) |
| tic-tac-toe-plus | [brown_photostudio_06](https://polyhaven.com/a/brown_photostudio_06) |
| checkers-duel | [wooden_studio_11](https://polyhaven.com/a/wooden_studio_11) |
| klondike-solitaire | [lythwood_lounge](https://polyhaven.com/a/lythwood_lounge) |
| sea-battle | [simons_town_harbour](https://polyhaven.com/a/simons_town_harbour) |
| mahjong-tiles | [wooden_studio_15](https://polyhaven.com/a/wooden_studio_15) |
| ludo-race | [dancing_hall](https://polyhaven.com/a/dancing_hall) |
| chess-duel | [sepulchral_chapel_rotunda](https://polyhaven.com/a/sepulchral_chapel_rotunda) |
| hoop-shot | [netball_court](https://polyhaven.com/a/netball_court) |
| darts-pro | [wooden_studio_07](https://polyhaven.com/a/wooden_studio_07) |
| archery-pro | [alps_field](https://polyhaven.com/a/alps_field) |
| penalty-kick | [stadium_01](https://polyhaven.com/a/stadium_01) |
| bowling-strike | [cinema_hall](https://polyhaven.com/a/cinema_hall) |
| mini-golf | [limpopo_golf_course](https://polyhaven.com/a/limpopo_golf_course) |
| cricket-hit | [suburban_soccer_park](https://polyhaven.com/a/suburban_soccer_park) |
| air-hockey | [squash_court](https://polyhaven.com/a/squash_court) |
| table-tennis | [school_hall](https://polyhaven.com/a/school_hall) |
| pool-shot | [billiard_hall](https://polyhaven.com/a/billiard_hall) |
| galaxy-defender | [qwantani_moonrise](https://polyhaven.com/a/qwantani_moonrise) |
| alien-attack | [minedump_flats](https://polyhaven.com/a/minedump_flats) |
| bubble-burst | [river_alcove](https://polyhaven.com/a/river_alcove) |
| asteroid-blast | [rogland_moonlit_night](https://polyhaven.com/a/rogland_moonlit_night) |
| shark-hunter | [aristea_wreck](https://polyhaven.com/a/aristea_wreck) |
| target-master | [circus_arena](https://polyhaven.com/a/circus_arena) |
| submarine-battle | [small_harbour_morning](https://polyhaven.com/a/small_harbour_morning) |
| deep-sea-dive | [golden_bay](https://polyhaven.com/a/golden_bay) |
| snake-rush | [chinese_garden](https://polyhaven.com/a/chinese_garden) |
| sky-hopper | [citrus_orchard_puresky](https://polyhaven.com/a/citrus_orchard_puresky) |
| stack-tower | [brick_factory_02](https://polyhaven.com/a/brick_factory_02) |
| ball-bounce | [brown_photostudio_04](https://polyhaven.com/a/brown_photostudio_04) |
| neon-runner | [industrial_sunset_02](https://polyhaven.com/a/industrial_sunset_02) |
| coin-collector | [the_lost_city](https://polyhaven.com/a/the_lost_city) |
| jump-master | [drakensberg_solitary_mountain](https://polyhaven.com/a/drakensberg_solitary_mountain) |
| endless-road | [autumn_road](https://polyhaven.com/a/autumn_road) |
