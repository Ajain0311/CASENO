# Snowfall Parcel Hunt

## One-sentence hook
Pilot a swooping alpine delivery sleigh above a winter village—aiming gravity-pulled parachute parcels onto glowing rooftop chimneys while dodging stray fireworks and riding warm cocoa updrafts!

## 60–90 second arc
- **0–15s (Village Roofs)**: Steer your sleigh freely (`W/S/A/D` or pointer) across starry winter skies and drop weighted **Gift Parcels** (`Click`/`Space`) straight onto wide hearth chimneys below!
- **15–35s (Crosswinds & Firework Hazards)**: Chimney chutes drift faster, multi-story inns flash **Bonus Express Bells (`2x`)**, and whistling **Holiday Rockets** shoot skyward with telegraph sparks.
- **35–60s (Blizzard Rush)**: Tight high-altitude rooftop gaps, double-chimney drops, and **Starlight Sleigh Shield** rushes!

## 3 unique mechanics
1. **Lead-Aim Ballistic Drop Physics**: Dropped parcels inherit your sleigh’s forward horizontal momentum while falling under gravity (`vy += g*dt`), rewarding real lead-target calculation!
2. **Sleigh Agility + Express Roof Multiplier**: Steer smoothly through floating **Hot Cocoa Mugs** to replenish boost and earn `2x` combo chimneys on every clean drop!
3. **3 Sleigh Hearts**: Clipping ascending firework rockets or icy storm drones cracks 1 heart (`sim.over` at 0).
