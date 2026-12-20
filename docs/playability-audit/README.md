# CASENO playability audit for Antigravity

Baseline main 522d362. No gameplay changes. Prioritize the four reproductions below before rolling changes out to siblings. Preserve the server replay, logical input bounds, scoring and 180-second clocks. Do not change legacy engines or financial code in this pass.

![Boat Racing, Rocket Dash, Serpent Temple Trial and Velocity Breakpoint in portrait](portrait.jpg)

## What was measured

Chromium with touch emulation, seed 412. The Vite sandbox was temporarily mounted in a viewport-sized flex parent with fullscreen=true via browser request interception. This isolates the real game components from the sandbox's normal max-width wrapper. No authenticated launcher, browser chrome, device notch or physical device was tested. The production launch bar can take additional space. The percentages below use the logical game rectangle inside the canvas, excluding decorative backgrounds. Each entry gives CSS pixels and percentage of viewport area, rounded.

| Game | 390×844 portrait | 844×390 landscape | 1366×768 desktop |
|---|---|---|---|
| Rocket Dash | 390×219 (26%) | 612×344 (64%) | 1284×722 (88%) |
| Boat Racing | 390×576 (68%) | 233×344 (24%) | 489×722 (34%) |
| Velocity Breakpoint | 390×228 (27%) | 578×337 (59%) | 1226×715 (84%) |
| Serpent Temple Trial | 390×228 (27%) | 578×337 (59%) | 1226×715 (84%) |

## P0 input failures

Synthetic pointer events dispatched on each real canvas. Instrumentation recorded simulation input arguments before sim.input. Paths below are relative to apps/web/src/games.

1. Rocket Dash. Hold at 13.3% width and 89.2% height for 300 ms, dispatch pointercancel and wait 450 ms. Only action 1 arrived. Release action 2 was missing. tick/racing/RocketDashGame.tsx lines 215–228 stores pointer IDs on down and removes them only on up. Clear holds on cancellation, blur and pause, then emit the neutral transition on the next permitted tick. Retest normal release as well.
2. Boat Racing. Repeat on the left steering pad. Only [1,0] arrived, with no neutral [1,1]. Clear the steering map on cancel. tick/TickCanvasGame.tsx lines 272–307 admits one active pointer while tick/racing/BoatRacingGame.tsx lines 160–173 expects steering plus a separate boost. Support independent capture per finger for multi-touch games. Verify steering survives boost release. The 64-unit steering pad is about 36 CSS px across on landscape phones. Set a 44 CSS px minimum and separate the controls from the world camera.
3. Serpent Temple Trial. Pointer down at center logged aim and dash together. A same-tick burst of 30 moves ending at 88% width stopped at logical x=442 instead of about 845. serpent-temple-trial/index.tsx lines 38–49 and star-kit/StarGameHost.tsx lines 457–468. Give dash a separate visible control. Coalesce aim updates to the latest sample and reserve capacity for critical press/release transitions within the replay rate limit. Also test real sustained dragging and keyboard turns.
4. Velocity Breakpoint. Tap at 94% width and 96% height in the portrait canvas, below the actual game. It sent vent [2] then release [1]. StarGameHost.tsx lines 494–498 clamps the decorative margin into the world. velocity-breakpoint/index.tsx lines 37–45 treats the lower right as vent and every up as release. Use an explicit vent button, paired hold/release ownership and cancellation cleanup. Blank margins should not dispatch world actions. Replace the tiny desktop key legend on phones.

## P1 shared viewport work

[All 155 tick titles](viewport.csv) are classified by renderer. The CSV is an optimistic geometry estimate before HUD and safe areas, not a browser pass. For fixed worlds use min(viewportWidth/worldWidth, viewportHeight/worldHeight) squared times world area divided by viewport area. Of 129 fixed-fit games, 77 fall below half the portrait viewport and 52 below half the desktop viewport. Do not infer a percentage of unplayable games from these counts.

- 65 TickCanvasGame titles. Lines 481–495 size the canvas by contain while a cover image fills its parent. Offer genre-specific camera/layout adapters. Reframe Rocket Dash with a taller view and visible upcoming hazards. Boat Racing needs a wide course composition on desktop with hull, gates and controls kept together.
- 41 StarGameHost games. Lines 650–674 draw background cover then fit the 960×560 world inside it. Velocity needs a responsive rail radius and touch deck. Serpent needs a camera following the head with off-screen hazard guidance. Use one shared transform and inverse per frame for drawing and input.
- 23 StarPhaserHost games. Line 456 uses Phaser.Scale.FIT. Audit scale manager, camera and pointer coordinates together. Reflow HUD and controls before adjusting camera bounds.
- 26 Star3DHost titles. Dynamic camera aspect and FOV at lines 467–468. Inspect framing and touch alignment separately. No static percentage assigned.
- The five legacy games need a separate regression pass. GamePlayContainer.tsx already requests 100dvh and fullscreen. Changing the outer wrapper alone cannot correct these nested layouts.

## Acceptance before rollout

Capture actual launched rounds on portrait, landscape and desktop, with native fullscreen both available and denied. Rotate mid-hold, switch tabs, resume and verify the first touch. Test two fingers, keyboard, pointer loss, release after a fast drag and safe-area edges. Confirm visible controls align with hits and remain usable without zoom. Record active bounds separately from decorative art. Do not stretch physics or crop essential hazards to meet a coverage number. Check a complete round, score, input log and server replay for each pilot, then expand by host. Keep before/after captures for each viewport. Run recursive typecheck and build, and verify:games if simulation code changes.
