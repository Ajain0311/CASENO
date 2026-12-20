# Crimson Bull Charge

## One-sentence hook
Tear forward in full 3D third-person chase behind Rojo the Longhorn across a sunlit sandstone canyon—drifting continuously to hit jump ramps, leaping chasms, and unleashing Horn Charge to smash barricades into flying 3D splinters before your armor breaks!

## 60–90 second arc
- **0–15s (Canyon Stampede)**: Steer Rojo smoothly (full continuous track width) from behind as the canyon floor scrolls beneath 4 animated galloping hooves. Hit Wooden Ramps to launch over canyon trenches and shatter single timber barricades.
- **15–35s (Avalanche & Ramp Chains)**: Giant rolling sandstone boulders tumble across lanes while mixed timber+ramp gates force alternating Charge Smashes and Ramp Leaps. A choking dust storm creeps closer when you stumble.
- **35–60s (Fury Stampede)**: High-speed canyon narrows with Golden Salt Lick pickups igniting **Unstoppable Horn Fury**, letting Rojo obliterate solid granite pillars in slow-mo screen-shake streaks.

## 3 unique mechanics
1. **True 3D Chase Camera & Articulated Bull Rig**: Camera rides directly behind Rojo facing down-canyon (`-Z`) with articulated 4-leg gallop phases, horn lowering during Charge, banking lean into turns, and leaping arcs off 3D canyon ramps.
2. **Stamina-Driven Charge Smash + Ramp Aerials**: Hold Charge to lower horns and smash timber barricades (`+60` + flying plank explosions) at heavier steering grip; release Charge for razor-sharp drift around granite boulders, or press Jump/Space off wooden ramps for aerial rings!
3. **Real Armor Hearts (3 HP)**: Colliding uncharged into granite or falling into a chasm costs 1 Bull Heart and briefly knocks back speed; losing all 3 hearts ends the run immediately (`sim.over`).

## Combo / streak system
- Smashing barricades cleanly, clearing ramp rings, and dodging boulders advances **Horn Combo** (`x1` → `x6`); taking damage resets combo to `x1`.

## Power-ups & special elements
- **Golden Salt Lick**: Restores full horn stamina and triggers 4.5s **Unstoppable Fury** (destroys granite boulders on impact + bonus multiplier).

## Difficulty ramp
- Speed accelerates smoothly from `22 u/s` to `40 u/s`; multi-boulder + ramp-over-chasm formations appear after 16s.

## Controls, art & audio
- **Controls**: Mouse/touch drag or `A/D` (`Left/Right`) for continuous steering; `W`/`Up`/right-side tap to Jump; `Space`/`Shift`/hold for Horn Charge. Desktop plays fullscreen 3D; mobile portrait widens camera FOV automatically.
- **Art**: Three.js PBR WebGL canyon with sandstone cliffs (`world.webp` sky/horizon), directional sunlight shadows, dust plumes, and exploding timber planks.
- **Audio**: Hoofbeat gallop, woody plank shatter, ramp whoosh, stone thud, and brass horn blast.
