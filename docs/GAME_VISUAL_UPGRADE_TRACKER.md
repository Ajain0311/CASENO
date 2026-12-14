# Game Visual Upgrade Tracker (Phase 5A)

Status keys:
- **Individually upgraded + Visually verified**: Game-specific rendering/animation overhaul implemented AND before/after sandbox screenshots verified.
- **Individually upgraded**: Game-specific rendering/animation overhaul implemented; browser before/after screenshots pending.
- **Shared utilities only**: Benefits from `fx.ts` cached gradients, circular spark bursts, and impact rings; game-specific visual overhaul pending.

## Phase 5A.1 — Underwater & Bubble Games (Complete)
| Game | Slug | Rendering File | Status | Key Upgrades | Screenshots |
|---|---|---|---|---|---|
| Ocean Hunter | `ocean-hunter` | `apps/web/src/games/ocean-hunter/OceanHunterScene.ts` | **Individually upgraded + Visually verified** | Distant reef silhouettes, animated sunlight rays, coral clusters, swaying kelp, drifting plankton, sinusoidal fish swimming oscillation | `docs/visual-review/phase-5a-1/ocean-hunter-{before,after}.png` |
| Deep Sea Dive | `deep-sea-dive` | `apps/web/src/games/tick/shooting/DeepSeaDiveGame.tsx` | **Individually upgraded + Visually verified** | Volumetric underwater light rays, rising ambient bubbles, sunken ruin pillars, swaying kelp, submersible propeller wake | `docs/visual-review/phase-5a-1/deep-sea-dive-{before,after}.png` |
| Shark Hunter | `shark-hunter` | `apps/web/src/games/tick/shooting/SharkHunterGame.tsx` | **Individually upgraded + Visually verified** | Distant patrolling shark silhouettes, seabed ridge, volumetric sunlight rays, swaying kelp | `docs/visual-review/phase-5a-1/shark-hunter-{before,after}.png` |
| Submarine Battle | `submarine-battle` | `apps/web/src/games/tick/shooting/SubmarineBattleGame.tsx` | **Individually upgraded + Visually verified** | Animated ocean surface wave, underwater light rays, rising bubbles, seabed kelp silhouettes | `docs/visual-review/phase-5a-1/submarine-battle-{before,after}.png` |
| Bubble Burst | `bubble-burst` | `apps/web/src/games/tick/shooting/BubbleBurstGame.tsx` | **Individually upgraded + Visually verified** | Glossy 3D bubbles with contact shadows, iridescent rims, inner caustic crescents, double specular highlights, background light rays | `docs/visual-review/phase-5a-1/bubble-burst-{before,after}.png` |

## Phase 5A.2 — Space & Arcade Games (Complete)
| Game | Slug | Rendering File | Status | Key Upgrades | Screenshots |
|---|---|---|---|---|---|
| Nova Raid | `nova-raid` | `apps/web/src/games/nova-raid/NovaRaidScene.ts` | **Individually upgraded + Visually verified** | Procedural nebula clouds, distant ringed planet & orbital station silhouette, animated engine exhaust plume, banking tilt, shield ripple pulse | `docs/visual-review/phase-5a-2/nova-raid-{before,after}.png` |
| Galaxy Defender | `galaxy-defender` | `apps/web/src/games/tick/shooting/GalaxyDefenderGame.tsx` | **Individually upgraded + Visually verified** | Rotating spiral galaxy arms in purple/cyan, faceted rotating energy crystal pickups | `docs/visual-review/phase-5a-2/galaxy-defender-{before,after}.png` |
| Alien Attack | `alien-attack` | `apps/web/src/games/tick/shooting/AlienAttackGame.tsx` | **Individually upgraded + Visually verified** | Distant ringed alien moon, bioluminescent alien flora on horizon hills, pulsing UFO scanner beam | `docs/visual-review/phase-5a-2/alien-attack-{before,after}.png` |
| Asteroid Blast | `asteroid-blast` | `apps/web/src/games/tick/shooting/AsteroidBlastGame.tsx` | **Individually upgraded + Visually verified** | Distant ringed planet & drifting distant asteroid belt silhouettes | `docs/visual-review/phase-5a-2/asteroid-blast-{before,after}.png` |
| Target Master | `target-master` | `apps/web/src/games/tick/shooting/TargetMasterGame.tsx` | **Individually upgraded + Visually verified** | Sweeping arcade stage spotlight rays, illuminated counter rim | `docs/visual-review/phase-5a-2/target-master-{before,after}.png` |

## Phase 5A.3 — Racing Games (Complete)
| Game | Slug | Rendering File | Status | Key Upgrades | Screenshots |
|---|---|---|---|---|---|
| Highway Racer | `highway-racer` | `apps/web/src/games/tick/racing/HighwayRacerGame.tsx` | **Individually upgraded + Visually verified** | Overhead highway gantry signboards, metallic guardrail posts, dual forward headlight cones | `docs/visual-review/phase-5a-3/highway-racer-{before,after}.png` |
| Bike Rush | `bike-rush` | `apps/web/src/games/tick/racing/BikeRushGame.tsx` | **Individually upgraded + Visually verified** | Distant urban skyline silhouettes, animated rear tire tread, dual exhaust pipes, fairing highlight, handlebars, helmet visor reflection | `docs/visual-review/phase-5a-3/bike-rush-{before,after}.png` |
| Drift Master | `drift-master` | `apps/web/src/games/tick/racing/DriftMasterGame.tsx` | **Individually upgraded + Visually verified** | Nighttime dark-grid backdrop, neon cyan/rose track boundaries, forward headlight cones, carbon rear wing & windshield reflection | `docs/visual-review/phase-5a-3/drift-master-{before,after}.png` |
| Boat Racing | `boat-racing` | `apps/web/src/games/tick/racing/BoatRacingGame.tsx` | **Individually upgraded + Visually verified** | Flowing water foam & sun glints, windshield specular glint, animated bow spray | `docs/visual-review/phase-5a-3/boat-racing-{before,after}.png` |
| Hill Rider | `hill-rider` | `apps/web/src/games/tick/racing/HillRiderGame.tsx` | **Individually upgraded + Visually verified** | Dynamic ground contact shadow scaling with jump height, grounded rear-wheel dust puffs, forward headlight cone | `docs/visual-review/phase-5a-3/hill-rider-{before,after}.png` |

## Phase 5A.4 — Running & Jumping Games (Complete)
| Game | Slug | Rendering File | Status | Key Upgrades | Screenshots |
|---|---|---|---|---|---|
| Ninja Run | `ninja-run` | `apps/web/src/games/tick/racing/NinjaRunGame.tsx` | **Individually upgraded + Visually verified** | Warm glowing paper lanterns on pagoda silhouettes, rooftop & moonlight parallax | `docs/visual-review/phase-5a-4/ninja-run-{before,after}.png` |
| Zombie Escape | `zombie-escape` | `apps/web/src/games/tick/racing/ZombieEscapeGame.tsx` | **Individually upgraded + Visually verified** | Outstretched zombie arms & shuffling animation, survivor lantern aura & headlamp | `docs/visual-review/phase-5a-4/zombie-escape-{before,after}.png` |
| Jump Master | `jump-master` | `apps/web/src/games/tick/arcade/JumpMasterGame.tsx` | **Individually upgraded + Visually verified** | Velocity-based squash-and-stretch on hopper, rotating coins & crumble physics | `docs/visual-review/phase-5a-4/jump-master-{before,after}.png` |
| Sky Hopper | `sky-hopper` | `apps/web/src/games/tick/arcade/SkyHopperGame.tsx` | **Individually upgraded + Visually verified** | Sparkling wing trail behind flying character, expressive wing flap & tilt | `docs/visual-review/phase-5a-4/sky-hopper-{before,after}.png` |
| Neon Runner | `neon-runner` | `apps/web/src/games/tick/arcade/NeonRunnerGame.tsx` | **Individually upgraded + Visually verified** | Trailing cyan energy ribbons behind runner, cyberpunk skyline & neon grid | `docs/visual-review/phase-5a-4/neon-runner-{before,after}.png` |

## Other Categories (Pending Individual Overhaul)
- **Puzzle (`merge-tiles`)**: **Individually upgraded** (`bevelRect` 3D tiles in `MergeTilesGame.tsx`; before/after screenshots pending).
- **Remaining 39 games**: **Shared utilities only** (`fx.ts` cached `vgrad`, circular spark bursts, pooled impact rings, `TickCanvasGame.tsx` DPR cap); individual game-specific overhauls pending in subsequent Phase 5A batches.
