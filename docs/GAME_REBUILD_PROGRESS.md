# Individual game rebuild

## Current pass

### Step 0 (Platform Reliability, Timer Clarity & New Badge System)
- **Built & build-checked (`pnpm build`, `pnpm -r typecheck`), NOT runtime-tested in browser:**
  - `apps/web/src/games/tick/TickCanvasGame.tsx`: wrapped `game.draw` in `try/catch` with per-game error counter (`DRAW_ERROR_THRESHOLD = 3`) showing recoverable `Game problem` overlay + `Retry`; added last-5-seconds visual + sound warning and 850ms `Time's up!` transition.
  - `apps/web/src/components/player/launch/GamePlayContainer.tsx`, `apps/web/src/games/registry/game-client-registry.ts`, `apps/web/src/lib/retry.ts`: added game-level `GameErrorBoundary`, 2-retry backoff for lazy game chunks and images (`loadImageWithRetry`, `GameArt`).
  - `apps/web/public/sw.js` & `apps/web/src/main.tsx`: cache-clearing `activate`, `no-store` HTML navigations, rejecting HTML SPA fallbacks on `/assets/*.js`, and `{ updateViaCache: 'none' }` registration.
  - `apps/web/src/components/player/launch/GameLaunchOverlay.tsx`: shows round duration before start; `GameResultOverlay.tsx` displays target progress bar, streak, and post-round tip.
  - `packages/shared/src/gaming/release-dates.ts` & `apps/web/src/components/player/GameCard.tsx` + lobby filters: 30-day `New` badge, `New` filter toggle, and `New first` sort keyed by engine ID.

### Tier 1 — Complete Redesign (3 Three.js 3D + 2 Phaser 4 Arenas + 5 Full-Bleed Widescreen Physics/Cascade Games)
- **Architecture:** Screen-aware responsive play surface (`apps/web/src/games/star-kit/viewport.ts` + `GamePlayContainer.tsx`) that detects Mobile vs Tablet vs Desktop vs Big Screen (`>=1600px`) and expands games full-viewport (`100% × 100%`). Shared hosts: `Star3DHost` (Three.js `549.58 kB`, `gzip 139.57 kB`, lazy on 3D games), `StarPhaserHost` (`16.66 kB`, `gzip 6.06 kB`), and `StarGameHost` (`20.41 kB`, `gzip 7.30 kB`). All 10 dedicated simulations feature real elimination stakes (hearts/seals/flood/ammo limits) and verified deterministic replay.
- **Checks run & passed:** `pnpm build`, `pnpm -r typecheck`, `pnpm verify:games` (all 10 Tier 1 sims: deterministic replay, fuzz, tamper, schema), `pnpm verify:star` (100 Star engines & artwork/policy alignment), plus visual dark/light cutout inspection and live-scene banners/previews.
- **NOT verified yet:** Live browser interactive gameplay, touch/mouse playtest across mobile/desktop/large viewports, 3D WebGL frame pacing in browser, audio playback in browser, and SW update flows (awaiting owner playtest).

| Tier 1 Game | Engine / Genre | Chunk kB (gzip) | Brief | Assets & License | Build & Sim Checks | Browser Test |
|---|---|---|---|---|---|---|
| [leopard-relic-hunt](game-briefs/leopard-relic-hunt.md) | 2D Full-Bleed 7×7 Match-3 Cascade | 8.20 (3.60) | Written | Defringed cutouts + Bellapais ruins (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [moonwolf-trail](game-briefs/moonwolf-trail.md) | 2D Full-Bleed 360° Territory Loop-Carver | 6.40 (2.98) | Written | Defringed cutouts + Misty pines (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [piggy-vault-puzzle](game-briefs/piggy-vault-puzzle.md) | 2D Full-Bleed Peggle Ricochet Cannon | 5.80 (2.77) | Written | Defringed cutouts + Bank vault (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [ember-imp-rush](game-briefs/ember-imp-rush.md) | Phaser 4 360° Volcanic Twin-Stick Shooter | 9.09 (3.96) | Written | Defringed cutouts + Industrial pipes (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [crimson-bull-charge](game-briefs/crimson-bull-charge.md) | Three.js 3D Canyon Chase (Articulated Longhorn) | 12.70 (5.39) | Written | 3D PBR rig + Valley of desolation (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [jade-toad-jump](game-briefs/jade-toad-jump.md) | 2D Full-Bleed Slingshot-Leap & Tongue Grapple | 6.60 (3.15) | Written | Defringed cutouts + Lakeside (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [celestial-qilin-dash](game-briefs/celestial-qilin-dash.md) | Three.js 3D Sky-Bridge & Jade Rail Grind | 9.90 (4.44) | Written | 3D PBR rig + Autumn sky (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [deep-tentacle-escape](game-briefs/deep-tentacle-escape.md) | Phaser 4 360° Abyssal Kraken Boss Hunter | 9.18 (3.87) | Written | Defringed cutouts + Aristea wreck (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [emberwing-flight](game-briefs/emberwing-flight.md) | Three.js 3D Canyon Dive-Bomber & Ring Flight | 10.15 (4.39) | Written | 3D PBR rig + Industrial sunset (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [prairie-bison-run](game-briefs/prairie-bison-run.md) | 2D Full-Bleed Rodeo Stampede & Wagon Smasher | 6.36 (2.91) | Written | Defringed cutouts + Grasslands sunset (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |

The legacy engine directories match their baseline. Typecheck, build, `verify:games` (Tier 1), and `verify:star` passed; interactive browser testing is deferred to owner playtesting.

### Tier 2 — Complete Redesign (3 Three.js 3D + 3 Phaser 4 Arenas + 4 Full-Bleed Widescreen Physics Games)
- **Architecture:** Remaining 4 `dash` games + first 6 `hunt` games rebuilt onto screen-aware hosts (`Star3DHost`, `StarPhaserHost`, `StarGameHost`) with 10 new dedicated simulations (`packages/shared/src/gaming/tick/games/star/`), calibrated targets (`roster.ts` + `enable-competitive-settlement.sql`), defringed dark/light-checked cutouts, custom scene banners (`banner.png` + `public/artwork/<slug>-banner.png`), 12fps animated `preview.webp`, and synthesized Web Audio cues.
- **Checks run & passed:** `pnpm build`, `pnpm -r typecheck`, `pnpm verify:games` (all 10 Tier 2 sims: deterministic replay, fuzz, tamper, schema), `pnpm verify:star` (100 Star engines & artwork/policy alignment), plus visual dark/light cutout inspection and scene banners/previews.
- **NOT verified yet:** Live browser interactive gameplay across mobile/desktop/large viewports and runtime audio/WebGL frame pacing (deferred to owner playtesting).

| Tier 2 Game | Engine / Genre | Chunk kB (gzip) | Brief | Assets & License | Build & Sim Checks | Browser Test |
|---|---|---|---|---|---|---|
| [citadel-siege-run](game-briefs/citadel-siege-run.md) | Three.js 3D Stone Drawbridge Siege Ram | 11.97 (5.16) | Written | Defringed cutouts + Monkstown castle (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [midnight-outbreak-escape](game-briefs/midnight-outbreak-escape.md) | Phaser 4 360° Torchlight Subway Survival | 9.18 (4.01) | Written | Defringed cutouts + Dresden station night (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [savanna-trail-ride](game-briefs/savanna-trail-ride.md) | Three.js 3D Dune Rally Buggy Chase | 11.03 (4.80) | Written | Defringed cutouts + Dikhololo sunset (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [gorilla-canopy-dash](game-briefs/gorilla-canopy-dash.md) | 2D Full-Bleed Pendulum Vine Physics | 6.33 (3.00) | Written | Defringed cutouts + Green sanctuary (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [snowfall-parcel-hunt](game-briefs/snowfall-parcel-hunt.md) | 2D Full-Bleed Ballistic Sleigh Delivery | 6.11 (2.97) | Written | Defringed cutouts + Passendorf snow (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [last-light-outpost](game-briefs/last-light-outpost.md) | Phaser 4 360° Railgun Core Defense | 8.51 (3.78) | Written | Defringed cutouts + Frozen lake (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [bengal-tiger-trail](game-briefs/bengal-tiger-trail.md) | 2D Full-Bleed Stealth Pounce Hunt | 6.33 (2.99) | Written | Defringed cutouts + Epping forest (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [wyrm-sentinel-trial](game-briefs/wyrm-sentinel-trial.md) | Phaser 4 360° Dragonfire Altar Guard | 8.84 (3.86) | Written | Defringed cutouts + Zavelstein cellar (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [winter-surprise-search](game-briefs/winter-surprise-search.md) | 2D Full-Bleed Magnetic Claw Crane | 6.45 (2.93) | Written | Defringed cutouts + Winter evening (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [feather-frenzy](game-briefs/feather-frenzy.md) | Three.js 3D Macaw Balloon Pop & Windmills | 9.76 (4.34) | Written | Defringed cutouts + Bamboo tunnel (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |

### Tier 3 — Complete Redesign (3 Three.js 3D + 2 Phaser 4 Arenas + 5 Full-Bleed Widescreen Physics Games)
- **Architecture:** Remaining 2 `hunt` games + all 7 `fish` games + first `wheel` game (`velocity-breakpoint`) rebuilt onto screen-aware hosts (`Star3DHost`, `StarPhaserHost`, `StarGameHost`) with 10 new dedicated simulations, calibrated targets (`roster.ts` + `enable-competitive-settlement.sql`), defringed dark/light-checked cutouts, custom scene banners, 12fps animated `preview.webp`, and synthesized Web Audio cues.
- **Checks run & passed:** `pnpm build`, `pnpm -r typecheck`, `pnpm verify:games` (all 10 Tier 3 sims), `pnpm verify:star`, plus visual dark/light cutout inspection and scene banners/previews.
- **NOT verified yet:** Live browser interactive gameplay across mobile/desktop/large viewports and runtime audio/WebGL frame pacing (deferred to owner playtesting).

| Tier 3 Game | Engine / Genre | Chunk kB (gzip) | Brief | Assets & License | Build & Sim Checks | Browser Test |
|---|---|---|---|---|---|---|
| [haunted-relic-search](game-briefs/haunted-relic-search.md) | Phaser 4 360° Spectral Lantern Exorcist | 8.99 (3.89) | Written | Defringed cutouts + Church museum (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [wildlife-tracker-challenge](game-briefs/wildlife-tracker-challenge.md) | 2D Full-Bleed Drone Photo & Net Safari | 5.85 (2.80) | Written | Defringed cutouts + Waterbuck trail (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [river-angler-challenge](game-briefs/river-angler-challenge.md) | Three.js 3D Canyon Fly-Fishing Skiff | 9.22 (4.24) | Written | Defringed cutouts + Monbachtal riverbank (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [ducky-pond-rescue](game-briefs/ducky-pond-rescue.md) | 2D Full-Bleed Tidal Wave Raft Rescue | 5.33 (2.60) | Written | Defringed cutouts + Pond (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [coral-crown-expedition](game-briefs/coral-crown-expedition.md) | Three.js 3D Reef Bathysphere Dive | 8.79 (4.02) | Written | Defringed cutouts + Simons town rocks (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [eight-armed-reef-rescue](game-briefs/eight-armed-reef-rescue.md) | 2D Full-Bleed Tentacle-Whip Slingshot | 5.30 (2.62) | Written | Defringed cutouts + Ushaka aquarium (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [ancient-shark-chase](game-briefs/ancient-shark-chase.md) | Three.js 3D Mariana Megalodon Hunt | 9.21 (4.15) | Written | Defringed cutouts + Forest cave (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [sunny-duck-pond](game-briefs/sunny-duck-pond.md) | 2D Full-Bleed Lotus Ricochet Cannon | 6.01 (2.77) | Written | Defringed cutouts + Hamburg canal (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [clover-duck-pond](game-briefs/clover-duck-pond.md) | Phaser 4 Top-Down Stream Skiff & Splash | 7.76 (3.44) | Written | Defringed cutouts + Near the river (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [velocity-breakpoint](game-briefs/velocity-breakpoint.md) | 2D Full-Bleed Plasma Orbit Slingshot | 5.15 (2.54) | Written | Defringed cutouts + Aerodynamics workshop (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |

### Tier 4 — Complete Redesign (2 Three.js 3D + 3 Phaser 4 Arenas + 5 Full-Bleed Widescreen Physics & Puzzle Games)
- **Architecture:** Remaining 3 `wheel` games + all 4 `keno` games + first 3 `bingo` games rebuilt onto screen-aware hosts (`Star3DHost`, `StarPhaserHost`, `StarGameHost`) with 10 new dedicated simulations, calibrated targets (`roster.ts` + `enable-competitive-settlement.sql`), defringed dark/light-checked cutouts, custom scene banners, 12fps animated `preview.webp`, and synthesized Web Audio cues.
- **Checks run & passed:** `pnpm build`, `pnpm -r typecheck`, `pnpm verify:games` (all 10 Tier 4 sims), `pnpm verify:star`, plus visual dark/light cutout inspection and scene banners/previews.
- **NOT verified yet:** Live browser interactive gameplay across mobile/desktop/large viewports and runtime audio/WebGL frame pacing (deferred to owner playtesting).

| Tier 4 Game | Engine / Genre | Chunk kB (gzip) | Brief | Assets & License | Build & Sim Checks | Browser Test |
|---|---|---|---|---|---|---|
| [twin-orbit-timing](game-briefs/twin-orbit-timing.md) | 2D Full-Bleed Counter-Spin Binary Rings | 5.13 (2.57) | Written | Defringed cutouts + Horn-Koppe snow (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [triple-orbit-challenge](game-briefs/triple-orbit-challenge.md) | Three.js 3D Royal Astrolabe Corridor | 9.13 (4.09) | Written | Defringed cutouts + Machine shop (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [color-orbit-precision](game-briefs/color-orbit-precision.md) | Phaser 4 360° Chroma Polarity Arena | 7.35 (3.41) | Written | Defringed cutouts + Blocky studio (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [number-constellation](game-briefs/number-constellation.md) | 2D Full-Bleed Cosmic Triangle Tether | 5.29 (2.60) | Written | Defringed cutouts + Blue lagoon night (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [number-galaxy-memory](game-briefs/number-galaxy-memory.md) | Phaser 4 360° Nebula Sonar Echo | 7.26 (3.28) | Written | Defringed cutouts + Belfast sunset (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [bright-star-constellations](game-briefs/bright-star-constellations.md) | Three.js 3D Hyperspace Delta Starfighter | 8.33 (3.82) | Written | Defringed cutouts + Blaubeuren night (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [starlight-number-memory](game-briefs/starlight-number-memory.md) | 2D Full-Bleed Quantum Blade Slicer | 4.89 (2.45) | Written | Defringed cutouts + Abandoned workshop (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [fiesta-tile-parade](game-briefs/fiesta-tile-parade.md) | 2D Full-Bleed 7×7 Match-3 Cascade | 5.96 (2.96) | Written | Defringed cutouts + Pretville street (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [yuletide-tile-lights](game-briefs/yuletide-tile-lights.md) | 2D Full-Bleed 6×6 Wire Circuit Rotator | 5.50 (2.73) | Written | Defringed cutouts + Christmas studio (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [lantern-festival-tiles](game-briefs/lantern-festival-tiles.md) | Phaser 4 River Lantern Trio Weaver | 7.65 (3.42) | Written | Defringed cutouts + Pond bridge night (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |

### Tier 5 — Complete Redesign (3 Three.js 3D + 3 Phaser 4 Arenas + 4 Full-Bleed Widescreen Physics & Matrix Games)
- **Architecture:** Final `bingo` game (`moonlight-bingo-grid`) + first 9 `board` games rebuilt onto screen-aware hosts (`Star3DHost`, `StarPhaserHost`, `StarGameHost`) with 10 new dedicated simulations, calibrated targets (`roster.ts` + `enable-competitive-settlement.sql`), defringed dark/light-checked cutouts, custom scene banners, 12fps animated `preview.webp`, and synthesized Web Audio cues.
- **Checks run & passed:** `pnpm build`, `pnpm -r typecheck`, `pnpm verify:games` (all 10 Tier 5 sims), `pnpm verify:star`, plus visual dark/light cutout inspection and scene banners/previews.
- **NOT verified yet:** Live browser interactive gameplay across mobile/desktop/large viewports and runtime audio/WebGL frame pacing (deferred to owner playtesting).

| Tier 5 Game | Engine / Genre | Chunk kB (gzip) | Brief | Assets & License | Build & Sim Checks | Browser Test |
|---|---|---|---|---|---|---|
| [moonlight-bingo-grid](game-briefs/moonlight-bingo-grid.md) | 2D Full-Bleed 6×12 Lunar Matrix Cascade | 5.31 (2.80) | Written | Defringed cutouts + Lake pier (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [fox-crystal-trail](game-briefs/fox-crystal-trail.md) | Three.js 3D Autumn Forest Ridge Slalom | 9.51 (4.27) | Written | 3D PBR rig + Dark autumn forest (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [desert-lantern-quest](game-briefs/desert-lantern-quest.md) | Phaser 4 360° Oasis Dune Exorcist | 8.91 (3.86) | Written | Defringed cutouts + Courtyard night (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [serpent-temple-trial](game-briefs/serpent-temple-trial.md) | 2D Full-Bleed 360° Kinetic Jade Serpent | 5.67 (2.73) | Written | Defringed cutouts + Bellapais cloister (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [marble-legion-route](game-briefs/marble-legion-route.md) | Three.js 3D Aqueduct War Chariot | 9.23 (4.15) | Written | 3D PBR rig + Kourion stadium (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [sandstone-prince-quest](game-briefs/sandstone-prince-quest.md) | 2D Full-Bleed Silk Grapple Sash Swing | 5.68 (2.72) | Written | Defringed cutouts + Stone alley 02 (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [island-compass-quest](game-briefs/island-compass-quest.md) | Three.js 3D Caribbean Reef Catamaran | 9.14 (4.10) | Written | 3D PBR rig + Secluded beach (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [polar-compass-board](game-briefs/polar-compass-board.md) | Phaser 4 Icebreaker Hovercraft Arena | 7.82 (3.46) | Written | Defringed cutouts + Winter lake 01 (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [city-block-route](game-briefs/city-block-route.md) | 2D Full-Bleed Neon Metro Courier Grid | 5.90 (2.84) | Written | Defringed cutouts + Modern evening street (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [buccaneer-map-quest](game-briefs/buccaneer-map-quest.md) | Phaser 4 360° Corsair Armada Arena | 8.76 (3.79) | Written | Defringed cutouts + Small harbour sunset (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |

### Tier 6 — Complete Redesign (3 Three.js 3D + 3 Phaser 4 Arenas + 4 Full-Bleed Widescreen Physics & Matrix Games)
- **Architecture:** Remaining 2 `board` games + first 8 `gem` games rebuilt onto screen-aware hosts (`Star3DHost`, `StarPhaserHost`, `StarGameHost`) with 10 new dedicated simulations set to 1-minute (`60s`) default round duration, calibrated targets (`roster.ts` + `enable-competitive-settlement.sql`), defringed dark/light-checked cutouts, custom scene banners, 12fps animated `preview.webp`, and synthesized Web Audio cues.
- **Checks run & passed:** `pnpm build`, `pnpm -r typecheck`, `pnpm verify:games` (all 10 Tier 6 sims), `pnpm verify:star`, plus visual dark/light cutout inspection and scene banners/previews.
- **NOT verified yet:** Live browser interactive gameplay across mobile/desktop/large viewports and runtime audio/WebGL frame pacing (deferred to owner playtesting).

| Tier 6 Game | Engine / Genre | Chunk kB (gzip) | Brief | Assets & License | Build & Sim Checks | Browser Test |
|---|---|---|---|---|---|---|
| [serpent-temple-expedition](game-briefs/serpent-temple-expedition.md) | Three.js 3D Canyon Scarab Glider | 9.10 (4.08) | Written | 3D PBR rig + Drackenstein quarry (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [night-citadel-maze](game-briefs/night-citadel-maze.md) | Phaser 4 360° Citadel Phantom Warden | 8.90 (3.87) | Written | Defringed cutouts + Neurathen rock castle (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [cavern-gold-rush](game-briefs/cavern-gold-rush.md) | 2D Full-Bleed Sonic Pickaxe Ore Cart | 5.51 (2.71) | Written | Defringed cutouts + Small cave (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [golden-wyrm-quest](game-briefs/golden-wyrm-quest.md) | Three.js 3D Volcanic Wyrm Flight | 9.06 (4.06) | Written | 3D PBR rig + Cave wall (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [orchard-cluster-party](game-briefs/orchard-cluster-party.md) | 2D Full-Bleed Ricochet Fruit Peg Pinball | 4.84 (2.40) | Written | Defringed cutouts + Citrus orchard (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [wyrm-crystal-cache](game-briefs/wyrm-crystal-cache.md) | Phaser 4 360° Jade Wyrm Cache Defender | 8.70 (3.80) | Written | Defringed cutouts + Blue grotto (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [jewel-cluster-gallery](game-briefs/jewel-cluster-gallery.md) | 2D Full-Bleed 6×12 Royal Jewel Cascade | 5.29 (2.78) | Written | Defringed cutouts + Entrance hall (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [diamond-vault-clusters](game-briefs/diamond-vault-clusters.md) | Three.js 3D Sapphire Railcar Sonic Drill | 8.88 (4.02) | Written | 3D PBR rig + Vintage measuring lab (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [crystal-chain-crusher](game-briefs/crystal-chain-crusher.md) | 2D Full-Bleed Neon Prism Breaker | 4.99 (2.50) | Written | Defringed cutouts + Peppermint powerplant (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [tropical-fruit-clusters](game-briefs/tropical-fruit-clusters.md) | Phaser 4 Lagoon Blender & Citrus Pulse | 7.85 (3.45) | Written | Defringed cutouts + Fish hoek beach (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |

### Tier 7 — Complete Redesign (3 Three.js 3D + 3 Phaser 4 Arenas + 4 Full-Bleed Widescreen Physics & Matrix Games)
- **Architecture:** Remaining 1 `gem` game + all 6 `match` games + first 3 `reels` games rebuilt onto screen-aware hosts (`Star3DHost`, `StarPhaserHost`, `StarGameHost`) with 10 new dedicated simulations set to 1-minute (`60s`) default round duration, calibrated targets (`roster.ts` + `enable-competitive-settlement.sql` `CASENO_STAR_TIER7_V4`), defringed dark/light-checked cutouts, custom scene banners, 12fps animated `preview.webp`, and synthesized Web Audio cues.
- **Checks run & passed:** `pnpm build`, `pnpm -r typecheck`, `pnpm verify:games` (all 10 Tier 7 sims), `pnpm verify:star`, plus visual dark/light cutout inspection and scene banners/previews.
- **NOT verified yet:** Live browser interactive gameplay across mobile/desktop/large viewports and runtime audio/WebGL frame pacing (deferred to owner playtesting).

| Tier 7 Game | Engine / Genre | Chunk kB (gzip) | Brief | Assets & License | Build & Sim Checks | Browser Test |
|---|---|---|---|---|---|---|
| [crown-jewel-cache](game-briefs/crown-jewel-cache.md) | Three.js 3D Sovereign Vault Runner | 8.89 (3.99) | Written | 3D PBR rig + Chapel day (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [cat-relic-quest](game-briefs/cat-relic-quest.md) | Phaser 4 360° Bastet Moonblade Arena | 8.82 (3.81) | Written | Defringed cutouts + Pine attic (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [winter-gift-workshop](game-briefs/winter-gift-workshop.md) | 2D Full-Bleed Toymaker Magnet Cart | 5.29 (2.64) | Written | Defringed cutouts + Christmas photo studio (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [spring-rabbit-match](game-briefs/spring-rabbit-match.md) | 2D Full-Bleed Meadow Blossom Ribbon Swing | 5.32 (2.62) | Written | Defringed cutouts + Abandoned greenhouse (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [emerald-clover-cache](game-briefs/emerald-clover-cache.md) | Three.js 3D Enchanted Glade Stag Runner | 9.10 (4.11) | Written | 3D PBR rig + Meadow (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [pumpkin-light-match](game-briefs/pumpkin-light-match.md) | Phaser 4 360° Hollow Harvester Arena | 8.90 (3.86) | Written | Defringed cutouts + Waterkloof farm (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [piglet-savings-match](game-briefs/piglet-savings-match.md) | 2D Full-Bleed 6×12 Treasury Vault Matrix | 5.57 (2.78) | Written | Defringed cutouts + Lythwood room (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [mummy-relic-vault](game-briefs/mummy-relic-vault.md) | Three.js 3D Pyramid Sepulchre Escape | 8.98 (4.06) | Written | 3D PBR rig + Roofless ruins (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [pepper-triple-heat](game-briefs/pepper-triple-heat.md) | Phaser 4 360° Volcanic Skillet Arena | 7.90 (3.50) | Written | Defringed cutouts + Roof garden (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [jade-palace-relics](game-briefs/jade-palace-relics.md) | 2D Full-Bleed Imperial Ming Relic Breaker | 4.94 (2.47) | Written | Defringed cutouts + Courtyard (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |

### Tier 8 — Complete Redesign (3 Three.js 3D + 2 Phaser 4 Arenas + 5 Full-Bleed Widescreen Physics, Pinball & Matrix Games)
- **Architecture:** Next 10 `reels` games rebuilt onto screen-aware hosts (`Star3DHost`, `StarPhaserHost`, `StarGameHost`) with 10 new dedicated simulations set to 1-minute (`60s`) default round duration, calibrated targets (`roster.ts` + `enable-competitive-settlement.sql` `CASENO_STAR_TIER8_V5`), defringed dark/light-checked cutouts, custom scene banners, 12fps animated `preview.webp`, and synthesized Web Audio cues.
- **Checks run & passed:** `pnpm build`, `pnpm -r typecheck`, `pnpm verify:games` (all 10 Tier 8 sims), `pnpm verify:star`, plus visual dark/light cutout inspection and scene banners/previews.
- **NOT verified yet:** Live browser interactive gameplay across mobile/desktop/large viewports and runtime audio/WebGL frame pacing (deferred to owner playtesting).

| Tier 8 Game | Engine / Genre | Chunk kB (gzip) | Brief | Assets & License | Build & Sim Checks | Browser Test |
|---|---|---|---|---|---|---|
| [sunstone-vault](game-briefs/sunstone-vault.md) | Three.js 3D Aztec Solar Causeway | 8.88 (3.97) | Written | 3D PBR rig + Zanzibar fort (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [celestial-fortune-seals](game-briefs/celestial-fortune-seals.md) | Phaser 4 360° Astral Shrine Arena | 8.86 (3.82) | Written | Defringed cutouts + Artist workshop (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [bison-triple-stamp](game-briefs/bison-triple-stamp.md) | 2D Full-Bleed Canyon Rail-Turret | 5.25 (2.62) | Written | Defringed cutouts + Belfast sunset (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [retro-triple-align](game-briefs/retro-triple-align.md) | 2D Full-Bleed Synthwave CRT Breaker | 4.94 (2.48) | Written | Defringed cutouts + Neon photostudio (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [vintage-symbol-align](game-briefs/vintage-symbol-align.md) | 2D Full-Bleed Clockwork Pendulum Vault | 5.33 (2.60) | Written | Defringed cutouts + Wooden attic (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [gilded-triple-align](game-briefs/gilded-triple-align.md) | 2D Full-Bleed 6×12 Bullion Matrix | 5.53 (2.76) | Written | Defringed cutouts + Empty workshop (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [molten-triple-align](game-briefs/molten-triple-align.md) | Phaser 4 360° Forge Anvil Arena | 7.92 (3.52) | Written | Defringed cutouts + Boiler room (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [quantum-symbol-circuit](game-briefs/quantum-symbol-circuit.md) | Three.js 3D Cybernetic Data Bus | 8.92 (4.01) | Written | 3D PBR rig + Moon lab (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [twin-crystal-alignment](game-briefs/twin-crystal-alignment.md) | 2D Full-Bleed Ricochet Prism Cannon | 4.81 (2.40) | Written | Defringed cutouts + Hikers cave (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [midnight-triple-align](game-briefs/midnight-triple-align.md) | Three.js 3D Midnight Clocktower Express | 9.01 (4.00) | Written | 3D PBR rig + Freight station (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |

### Tier 9 — Complete Redesign (3 Three.js 3D + 2 Phaser 4 Arenas + 5 Full-Bleed Widescreen Physics, Pinball & Matrix Games)
- **Architecture:** Remaining 1 `reels` game + first 9 `rhythm` games rebuilt onto screen-aware hosts (`Star3DHost`, `StarPhaserHost`, `StarGameHost`) with 10 new dedicated simulations set to 1-minute (`60s`) default round duration, calibrated targets (`roster.ts` + `enable-competitive-settlement.sql` `CASENO_STAR_TIER9_V6`), defringed dark/light-checked cutouts, custom scene banners, 12fps animated `preview.webp`, and synthesized Web Audio cues.
- **Checks run & passed:** `pnpm build`, `pnpm -r typecheck`, `pnpm verify:games` (all 10 Tier 9 sims), `pnpm verify:star`, plus visual dark/light cutout inspection and scene banners/previews.
- **NOT verified yet:** Live browser interactive gameplay across mobile/desktop/large viewports and runtime audio/WebGL frame pacing (deferred to owner playtesting).

| Tier 9 Game | Engine / Genre | Chunk kB (gzip) | Brief | Assets & License | Build & Sim Checks | Browser Test |
|---|---|---|---|---|---|---|
| [golden-celestial-seal](game-briefs/golden-celestial-seal.md) | Three.js 3D Orbital Sky-Bridge Runner | 8.87 (3.96) | Written | 3D PBR rig + Rocky ridge (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [global-football-cup](game-briefs/global-football-cup.md) | 2D Full-Bleed Stadium Volley Striker | 5.28 (2.62) | Written | Defringed cutouts + Orlando stadium (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [solar-firebird-realm](game-briefs/solar-firebird-realm.md) | Phaser 4 360° Phoenix Sky Sanctum | 8.85 (3.81) | Written | Defringed cutouts + Blouberg sunrise (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [tiger-guardian-trial](game-briefs/tiger-guardian-trial.md) | Three.js 3D Bamboo Temple Gauntlet | 8.90 (3.98) | Written | 3D PBR rig + Spooky bamboo morning (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [bone-beat-festival](game-briefs/bone-beat-festival.md) | 2D Full-Bleed Marigold Ribbon Grapple | 5.29 (2.59) | Written | Defringed cutouts + Clarens night (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [festival-beat-party](game-briefs/festival-beat-party.md) | 2D Full-Bleed Samba 6×12 Dancefloor | 5.49 (2.72) | Written | Defringed cutouts + St Peters Square night (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [coral-circuit-trials](game-briefs/coral-circuit-trials.md) | Phaser 4 360° Reef Turbine Arena | 7.82 (3.50) | Written | Defringed cutouts + Blue lagoon (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [balance-dragon-rhythm](game-briefs/balance-dragon-rhythm.md) | 2D Full-Bleed Yin-Yang Pearl Breaker | 4.94 (2.46) | Written | Defringed cutouts + Lauter waterfall (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [thunder-crown-trial](game-briefs/thunder-crown-trial.md) | Three.js 3D Storm Spire Skyway | 8.92 (3.97) | Written | 3D PBR rig + Approaching storm (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |
| [skeleton-rock-rhythm](game-briefs/skeleton-rock-rhythm.md) | 2D Full-Bleed Encore Stage Ricochet | 4.81 (2.40) | Written | Defringed cutouts + Music hall (CC0) + banner + `preview.webp` + synth audio | `pnpm build`, `typecheck`, `verify:games`, `verify:star` | NOT tested |

### Three-minute rollout across 155 tick games

- All 100 Star titles and the 55 other tick titles default to 180 seconds. The five legacy engines are excluded. An exhausted life pool, finished board or completed race starts another seeded stage. The total clock and banked score carry over. Explicit player exits are still available.
- The first 90 Star simulations suspend passive point gains after ten seconds without input. No tick game scored in the idle regression run. Sky Hopper gets fresh hover time on each life.
- The four targets use the reference bot distribution. High-volume games convert raw points to keep targets within the platform limit. Chess banks capture points. The 32-round calibration per game recorded 4,960 completed rounds of 180 seconds with accepted replay. At entry 50, observed bot success ranged from 25% to 44%. These are bot results, not human win probabilities.
- Final checks passed for recursive typecheck, production build, verify:games, verify:star and scripts/check-three-minute-games.mjs. This last check covers 155 idle sessions and compares all four targets to the SQL.
- For deployment pause launches, drain active sessions, deploy the matching code and run [the single SQL migration](../scripts/three-minute-games.sql) with a migration role before reopening. Requires all 155 tick games already seeded. The migration replaces their target arrays, retains other settings, records audit and version rows and aborts on missing games or open rounds. The existing settlement rollout contains matching target data and is not required for this update.
- A local PGlite fixture exercised rollback on missing rows and active sessions, repeated application, version counts, audit counts, legacy exclusion and unrelated settings. No hosted database was used.

### Tier 10 and the final regular-game scenes

Ten Star games use individual rule classes with shared controls and timing. Sports (10), shooting (8) and arcade (8) retain their game-specific physics and controls with new WebP scenes, moving sprites and synthesized cues. All 36 received headless 640×400 posters and animated previews.

| Game | Rules |
|---|---|
| [capital-debate-duel](game-briefs/capital-debate-duel.md) | Balance two speeches. Pick a longer time then a shorter time for the exact gap. |
| [capitol-strategy-cards](game-briefs/capitol-strategy-cards.md) | Build a coalition with one bloc from each column for the exact vote total. |
| [carnival-wild-cards](game-briefs/carnival-wild-cards.md) | Use the wild star as a missing rank between two cards. Pick all three in any order. |
| [crown-combination-cards](game-briefs/crown-combination-cards.md) | Find a pair of heirs and their crown, worth exactly double their rank. |
| [jazz-crown-cards](game-briefs/jazz-crown-cards.md) | Play a rising or falling three-note arpeggio with intervals of two. |
| [lucky-hog-savings](game-briefs/lucky-hog-savings.md) | Combine signed deposits and expenses to hit the order. Include one negative basket. |
| [neon-night-beat](game-briefs/neon-night-beat.md) | Tap the horizontal track as the pulse reaches the wheel. The train accelerates after each station. |
| [prosperity-puzzle-vault](game-briefs/prosperity-puzzle-vault.md) | Choose two masses that multiply to the stamped vault code. |
| [tropical-parade-rhythm](game-briefs/tropical-parade-rhythm.md) | Follow the parade cadence. Hit a long beat followed by two quick steps on the stripe. |
| [twenty-one-studio](game-briefs/twenty-one-studio.md) | Reach exactly 21. An ace marked A counts as 1 or 11. |

The sandbox smoke run covered pause, resume and early completion payloads on a simulated phone for Capital Debate Duel, Neon Night Beat, Hoop Shot, Asteroid Blast and Jump Master. Live authenticated play, physical phones, audio listening and human difficulty testing remain open.

## Full Catalog Roster Status

| Game and design brief | Assets | Build | Checks |
|---|---|---|---|
| [air-hockey](game-briefs/air-hockey.md) | Original hero and prop, squash_court, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [alien-attack](game-briefs/alien-attack.md) | Original hero and prop, minedump_flats, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [ancient-shark-chase](game-briefs/ancient-shark-chase.md) | Tier 3: defringed cutouts, forest_cave, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [archery-pro](game-briefs/archery-pro.md) | Original hero and prop, alps_field, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [asteroid-blast](game-briefs/asteroid-blast.md) | Original hero and prop, rogland_moonlit_night, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [balance-dragon-rhythm](game-briefs/balance-dragon-rhythm.md) | Tier 9: defringed cutouts, lauter_waterfall, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [ball-bounce](game-briefs/ball-bounce.md) | Original hero and prop, brown_photostudio_04, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [bengal-tiger-trail](game-briefs/bengal-tiger-trail.md) | Tier 2: defringed cutouts, epping_forest_01, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [bike-rush](game-briefs/bike-rush.md) | Original hero and prop, fouriesburg_mountain_lookout, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [bison-triple-stamp](game-briefs/bison-triple-stamp.md) | Tier 8: defringed cutouts, belfast_sunset, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [block-fit](game-briefs/block-fit.md) | Original hero and prop, industrial_workshop_foundry, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [boat-racing](game-briefs/boat-racing.md) | Original hero and prop, petit_port, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [bone-beat-festival](game-briefs/bone-beat-festival.md) | Tier 9: defringed cutouts, clarens_night_01, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [bowling-strike](game-briefs/bowling-strike.md) | Original hero and prop, cinema_hall, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [bright-star-constellations](game-briefs/bright-star-constellations.md) | Tier 4: defringed cutouts, blaubeuren_night, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [bubble-burst](game-briefs/bubble-burst.md) | Original hero and prop, river_alcove, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [buccaneer-map-quest](game-briefs/buccaneer-map-quest.md) | Tier 5: defringed cutouts, small_harbour_sunset, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [capital-debate-duel](game-briefs/capital-debate-duel.md) | Original hero and prop, brown_photostudio_01, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [capitol-strategy-cards](game-briefs/capitol-strategy-cards.md) | Original hero and prop, church_meeting_room, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [carnival-wild-cards](game-briefs/carnival-wild-cards.md) | Original hero and prop, music_hall_02, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [cat-relic-quest](game-briefs/cat-relic-quest.md) | Tier 7: defringed cutouts, pine_attic, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [cavern-gold-rush](game-briefs/cavern-gold-rush.md) | Tier 6: defringed cutouts, small_cave, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [celestial-fortune-seals](game-briefs/celestial-fortune-seals.md) | Tier 8: defringed cutouts, artist_workshop, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [celestial-qilin-dash](game-briefs/celestial-qilin-dash.md) | Tier 1: defringed cutouts, autumn_field_puresky, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [checkers-duel](game-briefs/checkers-duel.md) | Original hero and prop, wooden_studio_11, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [chess-duel](game-briefs/chess-duel.md) | Original hero and prop, sepulchral_chapel_rotunda, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [citadel-siege-run](game-briefs/citadel-siege-run.md) | Tier 2: defringed cutouts, monkstown_castle, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [city-block-route](game-briefs/city-block-route.md) | Tier 5: defringed cutouts, modern_evening_street, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [clover-duck-pond](game-briefs/clover-duck-pond.md) | Tier 3: defringed cutouts, near_the_river_01, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [coin-collector](game-briefs/coin-collector.md) | Original hero and prop, the_lost_city, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [color-orbit-precision](game-briefs/color-orbit-precision.md) | Tier 4: defringed cutouts, blocky_photo_studio, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [coral-circuit-trials](game-briefs/coral-circuit-trials.md) | Tier 9: defringed cutouts, blue_lagoon, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [coral-crown-expedition](game-briefs/coral-crown-expedition.md) | Tier 3: defringed cutouts, simons_town_rocks, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [cricket-hit](game-briefs/cricket-hit.md) | Original hero and prop, suburban_soccer_park, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [crimson-bull-charge](game-briefs/crimson-bull-charge.md) | Tier 1: defringed cutouts, valley_of_desolation, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [crown-combination-cards](game-briefs/crown-combination-cards.md) | Original hero and prop, ballroom, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [crown-jewel-cache](game-briefs/crown-jewel-cache.md) | Tier 7: defringed cutouts, chapel_day, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [crystal-chain-crusher](game-briefs/crystal-chain-crusher.md) | Tier 6: defringed cutouts, peppermint_powerplant, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [darts-pro](game-briefs/darts-pro.md) | Original hero and prop, wooden_studio_07, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [deep-sea-dive](game-briefs/deep-sea-dive.md) | Original hero and prop, golden_bay, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [deep-tentacle-escape](game-briefs/deep-tentacle-escape.md) | Tier 1: defringed cutouts, aristea_wreck_puresky, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [desert-lantern-quest](game-briefs/desert-lantern-quest.md) | Tier 5: defringed cutouts, courtyard_night, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [diamond-vault-clusters](game-briefs/diamond-vault-clusters.md) | Tier 6: defringed cutouts, vintage_measuring_lab, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [drift-master](game-briefs/drift-master.md) | Original hero and prop, small_harbor_02, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [ducky-pond-rescue](game-briefs/ducky-pond-rescue.md) | Tier 3: defringed cutouts, pond, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [eight-armed-reef-rescue](game-briefs/eight-armed-reef-rescue.md) | Tier 3: defringed cutouts, ushaka_sea_world_aquarium, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [ember-imp-rush](game-briefs/ember-imp-rush.md) | Tier 1: defringed cutouts, industrial_pipe_and_valve_01, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [emberwing-flight](game-briefs/emberwing-flight.md) | Tier 1: defringed cutouts, industrial_sunset, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [emerald-clover-cache](game-briefs/emerald-clover-cache.md) | Tier 7: defringed cutouts, meadow, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [endless-road](game-briefs/endless-road.md) | Original hero and prop, autumn_road, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [feather-frenzy](game-briefs/feather-frenzy.md) | Tier 2: defringed cutouts, bamboo_tunnel, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [festival-beat-party](game-briefs/festival-beat-party.md) | Tier 9: defringed cutouts, st_peters_square_night, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [fiesta-tile-parade](game-briefs/fiesta-tile-parade.md) | Tier 4: defringed cutouts, pretville_street, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [four-in-a-row](game-briefs/four-in-a-row.md) | Original hero and prop, abandoned_games_room_01, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [fox-crystal-trail](game-briefs/fox-crystal-trail.md) | Tier 5: defringed cutouts, dark_autumn_forest, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [galaxy-defender](game-briefs/galaxy-defender.md) | Original hero and prop, qwantani_moonrise, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [gem-swap](game-briefs/gem-swap.md) | Original hero and prop, evening_museum_courtyard, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [gilded-triple-align](game-briefs/gilded-triple-align.md) | Tier 8: defringed cutouts, empty_workshop, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [global-football-cup](game-briefs/global-football-cup.md) | Tier 9: defringed cutouts, orlando_stadium, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [golden-celestial-seal](game-briefs/golden-celestial-seal.md) | Tier 9: defringed cutouts, rocky_ridge, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [golden-wyrm-quest](game-briefs/golden-wyrm-quest.md) | Tier 6: defringed cutouts, cave_wall, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [gorilla-canopy-dash](game-briefs/gorilla-canopy-dash.md) | Tier 2: defringed cutouts, green_sanctuary, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [haunted-relic-search](game-briefs/haunted-relic-search.md) | Tier 3: defringed cutouts, church_museum, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [highway-racer](game-briefs/highway-racer.md) | Original hero and prop, dry_cracked_lake, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [hill-rider](game-briefs/hill-rider.md) | Original hero and prop, bambanani_sunset, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [hoop-shot](game-briefs/hoop-shot.md) | Original hero and prop, netball_court, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [island-compass-quest](game-briefs/island-compass-quest.md) | Tier 5: defringed cutouts, secluded_beach, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [jade-palace-relics](game-briefs/jade-palace-relics.md) | Tier 7: defringed cutouts, courtyard, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [jade-toad-jump](game-briefs/jade-toad-jump.md) | Tier 1: defringed cutouts, lakeside, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [jazz-crown-cards](game-briefs/jazz-crown-cards.md) | Original hero and prop, warm_bar, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [jewel-cluster-gallery](game-briefs/jewel-cluster-gallery.md) | Tier 6: defringed cutouts, entrance_hall, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [jump-master](game-briefs/jump-master.md) | Original hero and prop, drakensberg_solitary_mountain, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [klondike-solitaire](game-briefs/klondike-solitaire.md) | Original hero and prop, lythwood_lounge, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [lantern-festival-tiles](game-briefs/lantern-festival-tiles.md) | Tier 4: defringed cutouts, pond_bridge_night, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [last-light-outpost](game-briefs/last-light-outpost.md) | Tier 2: defringed cutouts, frozen_lake, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [leopard-relic-hunt](game-briefs/leopard-relic-hunt.md) | Tier 1: defringed cutouts, bellapais_abbey_ruins, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [liquid-sort](game-briefs/liquid-sort.md) | Original hero and prop, abandoned_tiled_room, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [lucky-hog-savings](game-briefs/lucky-hog-savings.md) | Original hero and prop, leadenhall_market, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [ludo-race](game-briefs/ludo-race.md) | Original hero and prop, dancing_hall, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [mahjong-tiles](game-briefs/mahjong-tiles.md) | Original hero and prop, wooden_studio_15, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [marble-legion-route](game-briefs/marble-legion-route.md) | Tier 5: defringed cutouts, kourion_stadium, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [maze-escape](game-briefs/maze-escape.md) | Original hero and prop, mosaic_tunnel, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [merge-tiles](game-briefs/merge-tiles.md) | Original hero and prop, art_studio, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [midnight-outbreak-escape](game-briefs/midnight-outbreak-escape.md) | Tier 2: defringed cutouts, dresden_station_night, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [midnight-triple-align](game-briefs/midnight-triple-align.md) | Tier 8: defringed cutouts, freight_station, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [mine-sweep](game-briefs/mine-sweep.md) | Original hero and prop, abandoned_workshop, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [mini-golf](game-briefs/mini-golf.md) | Original hero and prop, limpopo_golf_course, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [molten-triple-align](game-briefs/molten-triple-align.md) | Tier 8: defringed cutouts, boiler_room, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [moonlight-bingo-grid](game-briefs/moonlight-bingo-grid.md) | Tier 5: defringed cutouts, lake_pier, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [moonwolf-trail](game-briefs/moonwolf-trail.md) | Tier 1: defringed cutouts, misty_pines, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [mummy-relic-vault](game-briefs/mummy-relic-vault.md) | Tier 7: defringed cutouts, roofless_ruins, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [neon-night-beat](game-briefs/neon-night-beat.md) | Original hero and prop, cobblestone_street_night, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [neon-runner](game-briefs/neon-runner.md) | Original hero and prop, industrial_sunset_02, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [night-citadel-maze](game-briefs/night-citadel-maze.md) | Tier 6: defringed cutouts, neurathen_rock_castle, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [ninja-run](game-briefs/ninja-run.md) | Original hero and prop, vignaioli_night, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [number-constellation](game-briefs/number-constellation.md) | Tier 4: defringed cutouts, blue_lagoon_night, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [number-drop](game-briefs/number-drop.md) | Original hero and prop, empty_warehouse_01, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [number-galaxy-memory](game-briefs/number-galaxy-memory.md) | Tier 4: defringed cutouts, belfast_sunset_puresky, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [orchard-cluster-party](game-briefs/orchard-cluster-party.md) | Tier 6: defringed cutouts, citrus_orchard, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [pair-flip](game-briefs/pair-flip.md) | Original hero and prop, brown_photostudio_03, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [penalty-kick](game-briefs/penalty-kick.md) | Original hero and prop, stadium_01, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [pepper-triple-heat](game-briefs/pepper-triple-heat.md) | Tier 7: defringed cutouts, roof_garden, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [piggy-vault-puzzle](game-briefs/piggy-vault-puzzle.md) | Tier 1: defringed cutouts, bank_vault, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [piglet-savings-match](game-briefs/piglet-savings-match.md) | Tier 7: defringed cutouts, lythwood_room, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [polar-compass-board](game-briefs/polar-compass-board.md) | Tier 5: defringed cutouts, winter_lake_01, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [pool-shot](game-briefs/pool-shot.md) | Original hero and prop, billiard_hall, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [prairie-bison-run](game-briefs/prairie-bison-run.md) | Tier 1: defringed cutouts, grasslands_sunset, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [prosperity-puzzle-vault](game-briefs/prosperity-puzzle-vault.md) | Original hero and prop, machine_shop_02, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [pumpkin-light-match](game-briefs/pumpkin-light-match.md) | Tier 7: defringed cutouts, waterkloof_farm, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [quantum-symbol-circuit](game-briefs/quantum-symbol-circuit.md) | Tier 8: defringed cutouts, moon_lab, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [retro-triple-align](game-briefs/retro-triple-align.md) | Tier 8: defringed cutouts, neon_photostudio, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [river-angler-challenge](game-briefs/river-angler-challenge.md) | Tier 3: defringed cutouts, monbachtal_riverbank, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [rocket-dash](game-briefs/rocket-dash.md) | Original hero and prop, concrete_tunnel, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [sandstone-prince-quest](game-briefs/sandstone-prince-quest.md) | Tier 5: defringed cutouts, stone_alley_02, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [savanna-trail-ride](game-briefs/savanna-trail-ride.md) | Tier 2: defringed cutouts, dikhololo_sunset, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [sea-battle](game-briefs/sea-battle.md) | Original hero and prop, simons_town_harbour, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [serpent-temple-expedition](game-briefs/serpent-temple-expedition.md) | Tier 6: defringed cutouts, drackenstein_quarry, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [serpent-temple-trial](game-briefs/serpent-temple-trial.md) | Tier 5: defringed cutouts, bellapais_abbey_cloister, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [shark-hunter](game-briefs/shark-hunter.md) | Original hero and prop, aristea_wreck, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [skeleton-rock-rhythm](game-briefs/skeleton-rock-rhythm.md) | Tier 9: defringed cutouts, music_hall_01, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [sky-hopper](game-briefs/sky-hopper.md) | Original hero and prop, citrus_orchard_puresky, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [slide-tiles](game-briefs/slide-tiles.md) | Original hero and prop, outdoor_workshop, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [snake-rush](game-briefs/snake-rush.md) | Original hero and prop, chinese_garden, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [snowfall-parcel-hunt](game-briefs/snowfall-parcel-hunt.md) | Tier 2: defringed cutouts, passendorf_snow, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [solar-firebird-realm](game-briefs/solar-firebird-realm.md) | Tier 9: defringed cutouts, blouberg_sunrise_1, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [spring-rabbit-match](game-briefs/spring-rabbit-match.md) | Tier 7: defringed cutouts, abandoned_greenhouse, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [stack-tower](game-briefs/stack-tower.md) | Original hero and prop, brick_factory_02, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [starlight-number-memory](game-briefs/starlight-number-memory.md) | Tier 4: defringed cutouts, abandoned_workshop_02, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [submarine-battle](game-briefs/submarine-battle.md) | Original hero and prop, small_harbour_morning, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [sudoku-sprint](game-briefs/sudoku-sprint.md) | Original hero and prop, church_museum_table, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [sunny-duck-pond](game-briefs/sunny-duck-pond.md) | Tier 3: defringed cutouts, hamburg_canal, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [sunstone-vault](game-briefs/sunstone-vault.md) | Tier 8: defringed cutouts, amphitheatre_zanzibar_fort, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [table-tennis](game-briefs/table-tennis.md) | Original hero and prop, school_hall, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [tank-battle](game-briefs/tank-battle.md) | Original hero and prop, overcast_industrial_courtyard, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [target-master](game-briefs/target-master.md) | Original hero and prop, circus_arena, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [thunder-crown-trial](game-briefs/thunder-crown-trial.md) | Tier 9: defringed cutouts, approaching_storm, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [tic-tac-toe-plus](game-briefs/tic-tac-toe-plus.md) | Original hero and prop, brown_photostudio_06, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [tiger-guardian-trial](game-briefs/tiger-guardian-trial.md) | Tier 9: defringed cutouts, spooky_bamboo_morning, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [traffic-escape](game-briefs/traffic-escape.md) | Original hero and prop, venetian_crossroads, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [triple-orbit-challenge](game-briefs/triple-orbit-challenge.md) | Tier 4: defringed cutouts, machine_shop_03, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [tropical-fruit-clusters](game-briefs/tropical-fruit-clusters.md) | Tier 6: defringed cutouts, fish_hoek_beach, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [tropical-parade-rhythm](game-briefs/tropical-parade-rhythm.md) | Original hero and prop, illovo_beach_balcony, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [twenty-one-studio](game-briefs/twenty-one-studio.md) | Original hero and prop, blue_photo_studio, synthesized cue, 320×200 animated WebP | Passed | Typecheck, build, headless poster review, preview capture, replay and idle clock |
| [twin-crystal-alignment](game-briefs/twin-crystal-alignment.md) | Tier 8: defringed cutouts, hikers_cave, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [twin-orbit-timing](game-briefs/twin-orbit-timing.md) | Tier 4: defringed cutouts, horn-koppe_snow, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [velocity-breakpoint](game-briefs/velocity-breakpoint.md) | Tier 3: defringed cutouts, aerodynamics_workshop, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [vintage-symbol-align](game-briefs/vintage-symbol-align.md) | Tier 8: defringed cutouts, industrial_wooden_attic, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [wildlife-tracker-challenge](game-briefs/wildlife-tracker-challenge.md) | Tier 3: defringed cutouts, waterbuck_trail, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [winter-gift-workshop](game-briefs/winter-gift-workshop.md) | Tier 7: defringed cutouts, christmas_photo_studio_04, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [winter-surprise-search](game-briefs/winter-surprise-search.md) | Tier 2: defringed cutouts, winter_evening, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [word-hunt](game-briefs/word-hunt.md) | Original hero and prop, garden_nook, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |
| [wyrm-crystal-cache](game-briefs/wyrm-crystal-cache.md) | Tier 6: defringed cutouts, blue_grotto, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [wyrm-sentinel-trial](game-briefs/wyrm-sentinel-trial.md) | Tier 2: defringed cutouts, castle_zavelstein_cellar, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [yuletide-tile-lights](game-briefs/yuletide-tile-lights.md) | Tier 4: defringed cutouts, christmas_photo_studio_01, banner, preview.webp, synth SFX | Passed (`pnpm build`, `typecheck`, `verify:games`, `verify:star`) | Build + sim replay verified; NOT runtime browser-tested |
| [zombie-escape](game-briefs/zombie-escape.md) | Original hero and prop, graveyard_pathways, synthesized cue | Passed | Recursive typecheck, headless canvas capture, poster review |

## Historical rebuild log

Paths are relative to apps/web/src/games/tick. Star entries list theme/motif, variant and targets in 10/20/50/100 fee order. Standalone targets follow their own definitions.

## Scope and handoff

The 97 expansion titles load 13 family modules. Each uses per-title artwork data. The first three games load separate puzzle modules. The old Star renderers have been removed. The 55 category entries have new scene art integrated in place. Their existing input code, animation logic, effects, HUDs and parts of the foreground rendering remain. These are partial renderer rewrites. A full replacement of the remaining older artwork and full visual review are outstanding.

The initial 21 commits were subsequently pushed to main. No tests, screenshots, replay checks or performance measurements were run. The build statuses below cover TypeScript and production bundling only.

## Reuse map

- All titles use TickCanvasGame.tsx, the kit/stage.ts buffer and ambient helpers, kit/StageSurface.ts, existing adaptive quality, audio and feedback. GamePlayContainer owns native fullscreen, touch controls, rotation hints, safe areas, visibility and orientation management. The launch overlays remain in use. The host fits the interactive canvas and extends light from its edges with an oversized ambient layer.
- Expansion families share star/scene.tsx for feedback, key and pointer handling, plus a per-round texture cache. The kit provides lighting, panels and labels. Dash, rhythm and reels use laneHit. Grid families use gridHit. Cards and poker use star/cardHit.ts. Wheel and fish use single-action controls. Standalone games share star/puzzle.tsx.
- Other categories use kit/scenery.ts for cached layers, paths, illumination, skylines, texture washes and fields of stars. The existing cached boards, courts and venue renderers use these primitives directly when they already own an offscreen canvas.
- All original asset credits are in GAME_ASSET_LICENSES.md. No new production dependencies were introduced.

## Star · reels (14)

Built, build-checked, NOT tested · star/Reels.tsx + star/reelSkins.ts (formerly star/StarExpansionGame.tsx)

- mummy-relic-vault · desert/ankh v3 · 5400/8600/12400/16800 (Tier 7 rebuilt)
- pepper-triple-heat · ember/pepper v1 · 32000/40500/48500/60000 (Tier 7 rebuilt)
- jade-palace-relics · jade/palace v2 · 15500/17800/19500/23200 (Tier 7 rebuilt)
- sunstone-vault · gold/sun v0 · 3800/5600/7400/10200 (Tier 8 rebuilt)
- celestial-fortune-seals · gold/sun v2 · 14500/19800/24500/29500 (Tier 8 rebuilt)
- bison-triple-stamp · desert/bull v0 · 22000/30500/38500/47500 (Tier 8 rebuilt)
- retro-triple-align · retro/seven v3 · 15500/17800/19500/23200 (Tier 8 rebuilt)
- vintage-symbol-align · retro/seven v0 · 5500/6500/8200/10800 (Tier 8 rebuilt)
- gilded-triple-align · gold/seven v2 · 1650/2550/3450/4650 (Tier 8 rebuilt)
- molten-triple-align · ember/seven v2 · 32000/40500/48500/60000 (Tier 8 rebuilt)
- quantum-symbol-circuit · neon/bolt v3 · 5400/8600/12400/16800 (Tier 8 rebuilt)
- twin-crystal-alignment · royal/diamond v0 · 2200/4200/5800/8200 (Tier 8 rebuilt)
- midnight-triple-align · violet/seven v4 · 3800/5600/7400/10200 (Tier 8 rebuilt)
- golden-celestial-seal · gold/sun v1 · 3800/5600/7400/10200 (Tier 9 rebuilt)

## Star · dash (11)

Built, build-checked, NOT tested · star/Dash.ts (formerly star/StarExpansionGame.tsx)

- ember-imp-rush · ember/flame v0 · 1150/1525/1875/2275
- crimson-bull-charge · ember/bull v4 · 800/1050/1300/1600
- jade-toad-jump · jade/frog v3 · 850/1125/1375/1675
- celestial-qilin-dash · royal/qilin v4 · 800/1050/1300/1600
- deep-tentacle-escape · ocean/octo v1 · 1025/1350/1675/2025
- emberwing-flight · ember/bird v4 · 800/1050/1300/1575
- prairie-bison-run · desert/bull v3 · 850/1100/1375/1675
- citadel-siege-run · royal/castle v1 · 1025/1350/1675/2025
- midnight-outbreak-escape · violet/skull v3 · 850/1125/1375/1675
- savanna-trail-ride · desert/compass v0 · 1150/1500/1850/2250
- gorilla-canopy-dash · forest/paw v4 · 800/1050/1300/1575

## Star · board (11)

Built, build-checked, NOT tested · star/Board.ts (formerly star/StarExpansionGame.tsx)

- fox-crystal-trail · forest/fox v3 · 5200/8200/12800/17500 (Tier 5 rebuilt)
- desert-lantern-quest · desert/lamp v4 · 12500/17500/22500/25500 (Tier 5 rebuilt)
- serpent-temple-trial · jade/snake v0 · 21000/28000/33500/37500 (Tier 5 rebuilt)
- marble-legion-route · desert/helmet v4 · 5200/9200/13000/16500 (Tier 5 rebuilt)
- sandstone-prince-quest · desert/lamp v1 · 5500/8200/10800/13000 (Tier 5 rebuilt)
- island-compass-quest · ocean/ship v4 · 5800/7800/10800/14800 (Tier 5 rebuilt)
- polar-compass-board · winter/compass v4 · 45500/47200/49500/51200 (Tier 5 rebuilt)
- city-block-route · royal/city v0 · 14500/19200/25000/31500 (Tier 5 rebuilt)
- buccaneer-map-quest · ocean/ship v2 · 12000/20000/24200/26000 (Tier 5 rebuilt)
- serpent-temple-expedition · desert/snake v4 · 5200/8200/12400/16800 (Tier 6 rebuilt)
- night-citadel-maze · violet/castle v2 · 15000/24500/30500/35500 (Tier 6 rebuilt)

## Star · rhythm (11)

Built, build-checked, NOT tested · star/Rhythm.ts (formerly star/StarExpansionGame.tsx)

- global-football-cup · forest/ball v4 · 22000/30500/38500/47500 (Tier 9 rebuilt)
- solar-firebird-realm · ember/bird v3 · 14500/19800/24500/29500 (Tier 9 rebuilt)
- tiger-guardian-trial · forest/tiger v0 · 3800/5600/7400/10200 (Tier 9 rebuilt)
- bone-beat-festival · violet/bone v4 · 5500/6500/8200/10800 (Tier 9 rebuilt)
- festival-beat-party · fiesta/party v1 · 1650/2550/3450/4650 (Tier 9 rebuilt)
- coral-circuit-trials · ocean/octo v4 · 32000/40500/48500/60000 (Tier 9 rebuilt)
- balance-dragon-rhythm · jade/dragon v3 · 15500/17800/19500/23200 (Tier 9 rebuilt)
- thunder-crown-trial · royal/bolt v1 · 3800/5600/7400/10200 (Tier 9 rebuilt)
- skeleton-rock-rhythm · violet/bone v1 · 2200/4200/5800/8200 (Tier 9 rebuilt)
- neon-night-beat · neon/party v2 · 900/1175/1450/1775
- tropical-parade-rhythm · fiesta/flower v4 · 875/1150/1425/1725

## Star · gem (9)

Built, build-checked, NOT tested · star/Gem.ts (formerly star/StarExpansionGame.tsx)

- cavern-gold-rush · gold/pick v1 · 28500/41500/49500/59500 (Tier 6 rebuilt)
- golden-wyrm-quest · gold/dragon v0 · 7600/11500/14200/18500 (Tier 6 rebuilt)
- orchard-cluster-party · fiesta/fruit v2 · 2200/4200/5800/8200 (Tier 6 rebuilt)
- wyrm-crystal-cache · jade/dragon v0 · 12000/16500/19800/26500 (Tier 6 rebuilt)
- jewel-cluster-gallery · royal/diamond v0 · 1800/2800/4200/5600 (Tier 6 rebuilt)
- diamond-vault-clusters · royal/diamond v2 · 5200/8200/12400/16800 (Tier 6 rebuilt)
- crystal-chain-crusher · neon/diamond v3 · 15500/17800/19500/23200 (Tier 6 rebuilt)
- tropical-fruit-clusters · fiesta/fruit v1 · 24500/45000/55000/65000 (Tier 6 rebuilt)
- crown-jewel-cache · royal/crown v1 · 5400/8600/12400/16800 (Tier 7 rebuilt)

## Star · hunt (8)

Built, build-checked, NOT tested · star/Hunt.ts (formerly star/StarExpansionGame.tsx)

- snowfall-parcel-hunt · winter/gift v1 · 3725/4875/6025/7300
- last-light-outpost · neon/bolt v0 · 3750/4900/6050/7350
- bengal-tiger-trail · forest/tiger v2 · 3700/4850/6000/7275
- wyrm-sentinel-trial · ember/dragon v3 · 3725/4875/6025/7300
- winter-surprise-search · winter/gift v2 · 3700/4825/5975/7250
- feather-frenzy · fiesta/bird v4 · 3675/4825/5950/7225
- haunted-relic-search · violet/ghost v3 · 3750/4900/6050/7325
- wildlife-tracker-challenge · forest/paw v1 · 3725/4875/6000/7300

## Star · fish (7)

Built, build-checked, NOT tested · star/Fish.ts (formerly star/StarExpansionGame.tsx)

- river-angler-challenge · ocean/fish v0 · 1300/1700/2100/2550
- ducky-pond-rescue · ocean/duck v1 · 1125/1450/1800/2200
- coral-crown-expedition · ocean/crown v2 · 575/750/925/1125
- eight-armed-reef-rescue · ocean/octo v1 · 1175/1525/1875/2275
- ancient-shark-chase · ocean/shark v2 · 500/650/800/975
- sunny-duck-pond · gold/duck v0 · 1250/1625/2025/2450
- clover-duck-pond · forest/duck v3 · 950/1250/1525/1850

## Star · match (6)

Built, build-checked, NOT tested · star/Match.ts (formerly star/StarExpansionGame.tsx)

- cat-relic-quest · royal/cat v4 · 14500/19800/24500/29500 (Tier 7 rebuilt)
- winter-gift-workshop · winter/gift v3 · 22000/30500/38500/47500 (Tier 7 rebuilt)
- spring-rabbit-match · rose/rabbit v1 · 5500/6500/8200/10800 (Tier 7 rebuilt)
- emerald-clover-cache · forest/clover v4 · 5400/8600/12400/16800 (Tier 7 rebuilt)
- pumpkin-light-match · ember/pumpkin v3 · 16800/21200/25500/30800 (Tier 7 rebuilt)
- piglet-savings-match · rose/pig v2 · 1650/2550/3450/4650 (Tier 7 rebuilt)

## Star · cards (5)

Built, build-checked, NOT tested · star/Cards.ts (formerly star/StarExpansionGame.tsx)

- lucky-hog-savings · rose/pig v2 · 2400/3125/3875/4700
- capital-debate-duel · royal/ballot v4 · 2400/3125/3875/4700
- twenty-one-studio · retro/cards v1 · 1600/2075/2575/3125
- prosperity-puzzle-vault · gold/coin v0 · 2375/3100/3825/4650
- capitol-strategy-cards · royal/ballot v0 · 2400/3125/3875/4700

## Star · wheel (4)

Built, build-checked, NOT tested · star/Wheel.ts (formerly star/StarExpansionGame.tsx)

- velocity-breakpoint · neon/rocket v3 · 1050/1375/1700/2050
- twin-orbit-timing · neon/wheel v2 · 775/1000/1225/1500
- triple-orbit-challenge · royal/wheel v0 · 600/800/975/1200
- color-orbit-precision · retro/wheel v2 · 1225/1600/2000/2425

## Star · bingo (4)

Built, build-checked, NOT tested · star/Bingo.ts (formerly star/StarExpansionGame.tsx)

- fiesta-tile-parade · fiesta/flower v2 · 1750/2275/2825/3425
- yuletide-tile-lights · winter/tree v2 · 1725/2275/2800/3400
- lantern-festival-tiles · jade/lamp v4 · 1725/2275/2800/3400
- moonlight-bingo-grid · violet/stars v3 · 1700/2225/2750/3350

## Star · keno (4)

Built, build-checked, NOT tested · star/Keno.ts (formerly star/StarExpansionGame.tsx)

- number-constellation · neon/stars v3 · 500/650/825/1000
- number-galaxy-memory · violet/stars v1 · 625/825/1000/1225
- bright-star-constellations · neon/stars v1 · 625/800/1000/1225
- starlight-number-memory · neon/stars v0 · 725/950/1175/1425

## Star · poker (3)

Built, build-checked, NOT tested · star/Poker.ts (formerly star/StarExpansionGame.tsx)

- jazz-crown-cards · royal/crown v3 · 1575/2050/2525/3075
- carnival-wild-cards · fiesta/cards v3 · 1550/2050/2525/3050
- crown-combination-cards · royal/cards v0 · 1575/2050/2550/3100

## Star · standalone puzzles

Built, build-checked, NOT tested · star/LeopardRelicHunt.ts, star/MoonwolfTrail.ts, star/PiggyVaultPuzzle.ts (formerly star/StarPuzzleGames.tsx)

- Relic matching · leopard-relic-hunt · 1250/1500/1750/2000
- Ordered tracks · moonwolf-trail · 700/950/1150/1450
- Arithmetic pairs · piggy-vault-puzzle · 1150/1450/1700/2000

## shooting

Built, build-checked, NOT tested · partial rewrite of scenery and actor art

- galaxy-defender · shooting/GalaxyDefenderGame.tsx
- alien-attack · shooting/AlienAttackGame.tsx
- bubble-burst · shooting/BubbleBurstGame.tsx
- asteroid-blast · shooting/AsteroidBlastGame.tsx
- shark-hunter · shooting/SharkHunterGame.tsx
- target-master · shooting/TargetMasterGame.tsx
- submarine-battle · shooting/SubmarineBattleGame.tsx
- deep-sea-dive · shooting/DeepSeaDiveGame.tsx

## arcade

Built, build-checked, NOT tested · partial rewrite of scenery and actor art

- snake-rush · arcade/SnakeRushGame.tsx
- sky-hopper · arcade/SkyHopperGame.tsx
- stack-tower · arcade/StackTowerGame.tsx
- ball-bounce · arcade/BallBounceGame.tsx
- neon-runner · arcade/NeonRunnerGame.tsx
- coin-collector · arcade/CoinCollectorGame.tsx
- jump-master · arcade/JumpMasterGame.tsx
- endless-road · arcade/EndlessRoadGame.tsx

## puzzle

Built, build-checked, NOT tested · partial rewrite of board and piece art

- merge-tiles · puzzle/MergeTilesGame.tsx
- sudoku-sprint · puzzle/SudokuSprintGame.tsx
- pair-flip · puzzle/PairFlipGame.tsx
- block-fit · puzzle/BlockFitGame.tsx
- gem-swap · puzzle/GemSwapGame.tsx
- liquid-sort · puzzle/LiquidSortGame.tsx
- maze-escape · puzzle/MazeEscapeGame.tsx
- word-hunt · puzzle/WordHuntGame.tsx
- slide-tiles · puzzle/SlideTilesGame.tsx
- number-drop · puzzle/NumberDropGame.tsx

## racing

Built, build-checked, NOT tested · partial rewrite of scenery and actor art

- highway-racer · racing/HighwayRacerGame.tsx
- rocket-dash · racing/RocketDashGame.tsx
- ninja-run · racing/NinjaRunGame.tsx
- bike-rush · racing/BikeRushGame.tsx
- drift-master · racing/DriftMasterGame.tsx
- traffic-escape · racing/TrafficEscapeGame.tsx
- boat-racing · racing/BoatRacingGame.tsx
- hill-rider · racing/HillRiderGame.tsx
- zombie-escape · racing/ZombieEscapeGame.tsx
- tank-battle · racing/TankBattleGame.tsx

## strategy

Built, build-checked, NOT tested · partial rewrite of board and piece art

- four-in-a-row · strategy/FourInARowGame.tsx
- mine-sweep · strategy/MineSweepGame.tsx
- tic-tac-toe-plus · strategy/TicTacToePlusGame.tsx
- checkers-duel · strategy/CheckersDuelGame.tsx
- klondike-solitaire · strategy/KlondikeSolitaireGame.tsx
- sea-battle · strategy/SeaBattleGame.tsx
- mahjong-tiles · strategy/MahjongTilesGame.tsx
- ludo-race · strategy/LudoRaceGame.tsx
- chess-duel · strategy/ChessDuelGame.tsx

## sports

Built, build-checked, NOT tested · partial rewrite of scenery and actor art

- hoop-shot · sports/HoopShotGame.tsx
- darts-pro · sports/DartsProGame.tsx
- archery-pro · sports/ArcheryProGame.tsx
- penalty-kick · sports/PenaltyKickGame.tsx
- bowling-strike · sports/BowlingStrikeGame.tsx
- mini-golf · sports/MiniGolfGame.tsx
- cricket-hit · sports/CricketHitGame.tsx
- air-hockey · sports/AirHockeyGame.tsx
- table-tennis · sports/TableTennisGame.tsx
- pool-shot · sports/PoolShotGame.tsx


## Production chunks

Vite output in decimal kB. Each Star family size is shared by all titles in that family. Imports and shared vendor files are separate. These figures exclude the network cost of loading shared modules.

| Chunk | kB | gzip kB |
|---|---:|---:|
| TickCanvasGame | 16.45 | 6.59 |
| scenery | 1.13 | 0.63 |
| scene | 1.34 | 0.80 |
| puzzle | 1.52 | 0.89 |
| Reels | 4.36 | 2.34 |
| Board | 3.54 | 1.95 |
| Dash | 3.82 | 2.00 |
| Rhythm | 3.09 | 1.71 |
| Gem | 2.86 | 1.54 |
| Hunt | 2.92 | 1.62 |
| Fish | 2.98 | 1.58 |
| Match | 2.27 | 1.34 |
| Cards | 1.99 | 1.18 |
| Wheel | 2.09 | 1.14 |
| Bingo | 2.03 | 1.20 |
| Keno | 1.96 | 1.12 |
| Poker | 1.91 | 1.13 |
| LeopardRelicHunt | 1.49 | 0.84 |
| MoonwolfTrail | 1.60 | 0.91 |
| PiggyVaultPuzzle | 1.53 | 0.88 |
| GalaxyDefenderGame | 11.15 | 4.71 |
| AlienAttackGame | 7.34 | 3.45 |
| BubbleBurstGame | 7.31 | 3.41 |
| AsteroidBlastGame | 7.91 | 3.63 |
| SharkHunterGame | 8.96 | 3.97 |
| TargetMasterGame | 6.80 | 3.30 |
| SubmarineBattleGame | 9.27 | 4.07 |
| DeepSeaDiveGame | 6.58 | 3.27 |
| SnakeRushGame | 7.58 | 3.55 |
| SkyHopperGame | 7.16 | 3.33 |
| StackTowerGame | 6.46 | 3.15 |
| BallBounceGame | 7.48 | 3.50 |
| NeonRunnerGame | 8.53 | 3.90 |
| CoinCollectorGame | 7.97 | 3.63 |
| JumpMasterGame | 7.95 | 3.68 |
| EndlessRoadGame | 9.01 | 4.07 |
| MergeTilesGame | 3.30 | 1.87 |
| SudokuSprintGame | 6.58 | 3.32 |
| PairFlipGame | 8.52 | 3.87 |
| BlockFitGame | 7.19 | 3.58 |
| GemSwapGame | 8.91 | 4.22 |
| LiquidSortGame | 6.88 | 3.39 |
| MazeEscapeGame | 6.01 | 2.99 |
| WordHuntGame | 5.78 | 2.87 |
| SlideTilesGame | 3.52 | 1.98 |
| NumberDropGame | 3.93 | 2.21 |
| HighwayRacerGame | 8.45 | 3.92 |
| RocketDashGame | 7.80 | 3.60 |
| NinjaRunGame | 8.10 | 3.65 |
| BikeRushGame | 8.74 | 4.20 |
| DriftMasterGame | 6.38 | 3.14 |
| TrafficEscapeGame | 7.85 | 3.72 |
| BoatRacingGame | 5.57 | 2.77 |
| HillRiderGame | 7.08 | 3.41 |
| ZombieEscapeGame | 5.14 | 2.75 |
| TankBattleGame | 5.42 | 2.77 |
| FourInARowGame | 6.04 | 2.99 |
| MineSweepGame | 7.93 | 3.78 |
| TicTacToePlusGame | 8.48 | 3.81 |
| CheckersDuelGame | 7.79 | 3.82 |
| KlondikeSolitaireGame | 10.21 | 4.57 |
| SeaBattleGame | 9.17 | 3.86 |
| MahjongTilesGame | 8.96 | 4.11 |
| LudoRaceGame | 7.92 | 3.98 |
| ChessDuelGame | 9.15 | 4.36 |
| HoopShotGame | 9.22 | 4.19 |
| DartsProGame | 8.41 | 3.77 |
| ArcheryProGame | 10.35 | 4.48 |
| PenaltyKickGame | 10.17 | 4.21 |
| BowlingStrikeGame | 8.26 | 3.80 |
| MiniGolfGame | 8.35 | 3.74 |
| CricketHitGame | 8.25 | 3.89 |
| AirHockeyGame | 5.54 | 2.72 |
| TableTennisGame | 6.80 | 3.11 |
| PoolShotGame | 7.29 | 3.31 |
