# Havnegade 35 model notes

## Review

Run Node 22 with `npm ci`, then `npm run build` and `npm run preview`.
Visit [the local build](http://localhost:4173/cph-lightfestival/). The runtime is static WebGL 2 and uses only local files.

- On a phone, tap Start. Tap Right when the ball reaches the cyan marker and Left at the pink marker. Drag Move to walk, drag farther to sprint and lift your thumb to stop. Drag the scene with another finger to look around. Tap Jump to jump or time a bounce. Choose Game from Views to return to the opening position.
- Click the scene for mouse look. Escape releases the cursor. Walk with WASD, hold Shift to sprint and press Space to jump. Releasing movement keys slows the player to a stop. R restores the harbour camera. The exterior loop passes between the stairs and quay. The body, stairs, water and limits of the study have collision boundaries.
- From 07 Broadside, walk forward and slightly right onto the second trampoline. Look down to see the bed flex. Space starts a normal jump. Tap it again when the hint says “Tap Space now” to build height, up to about 3.9 m above the pavement. The timing window opens 0.28 seconds before landing and lasts until the bed reaches its lowest point. A foot overlapping the edge counts, even if you steer off during compression. Holding Space or skipping the tap lets the bounces die away. Steer with WASD to land on pavement. All four beds work in every mode.
- The page opens on **3D Pong**, seen from behind both player stands. A demo match starts unless you prefer reduced motion. 1 recalls that view and 2 stands just behind the left player’s ring. 3, 4 and 5 recall studio views 01, 07 and 11. The positions in `src/main.ts` are visual estimates at a 3:2 viewport. Portrait views widen vertically. Press M to cycle through **3D Pong**, **Knocked**, and **Sparks Will Fly 2025** without moving the camera. The match continues in **Knocked** and pauses in **Sparks Will Fly 2025**.
- Hold F for half a second or press Enter to start. Tap J as the ball reaches the cyan marker on the right, then F at the magenta marker on the left. The same controls read Left and Right on touchscreens. Each press counts once. Each player has three lives. Enter or Restart begins a fresh match.
- `src/game.ts` holds the independent pixel count, active length in metres and height. The default 70 addresses exclude the four muted leaders. The 7 m span uses 100 mm per address, and the line hangs 3 m above the pavement. `src/outline.ts` holds the sculpture and `src/stand.ts` the stands. All of these are design proposals. This browser study has no GPIO or strip driver.

## The proposal

**Player stands.** The break-beams used to sit on the wall, where a player looked along the line instead of at it. Two black stands now stand 4.1 m in front of the wall at x = ±3 m, with a fine ring on the paving 0.62 m behind each. `src/stand.ts` builds them: one rounded pillar, 1.06 m high, cut in two by a 70 mm slit that flares at the top. A flat hand chops down through it and breaks two level beams 80 mm apart. The time between them gives the speed of the hand, about 160 ms for a slow hand at 0.5 m/s and 20 ms for a fast one at 4 m/s. The game does not use that speed yet. The slit runs down to the foot, so a hand meets no hard stop. A light line in the outer half shines past the senders onto the opposite face. The festival pair moves 1.8 m east in this mode, out of the right-hand player’s view.

**Line.** The line keeps its look. It grew from 5 m to 7 m and moved from 1.65 m to 3 m high, above the player stands. The original trailer markings appear only in the 2025 reconstruction. The game logic still sees 70 addresses.

**Knocked.** The sculpture draws the edges of the container with 85 of the 87 tubes of _Sparks Will Fly_, as if a hard hit had knocked its outline loose. It is slightly larger than the body and tilted 3.9°. `src/outline.ts` holds the geometry. The tubes stand 0.2 m off the front, because the tyres already stand 0.15 m proud of it. The highest corner rises about 0.5 m above the roof. The lower edge leaves gaps at the glazed entrance and at the service door. Each 0.62 m tube carries six WS2811 addresses, 510 in all.

In **Knocked**, `src/sweep.ts` reads the live match and animates the sculpture.

| Match     | Outline                                                                   |
| --------- | ------------------------------------------------------------------------- |
| Idle      | Warm white drifts along the box and both ends breathe with the markers    |
| Rally     | A slice of light runs through all four long edges, level with the ball    |
| Return    | Light shoots in from that player’s end, in their colour, white if perfect |
| Miss      | The ball’s light runs once through the box in the winner’s colour         |
| Match won | The box fills from the winner’s end, then glitters                        |

The line blinks as in Fusion, but the outline only swells. A test holds it to three swings a second. With reduced motion the travelling light is left out.

## Fusion Pong and idle mode

The idle markers pulse every 2.6 seconds. After ten idle minutes, two automatic players take over at 30% volume, with a 15% miss chance and a 10% perfect chance on successful returns. Hold F for half a second to take over, or use Start. Demo games return directly to idle. The page also opens on one demo game, which is a choice of this walkthrough. The second pad’s rhythm game is outside this walkthrough. Switching to **Sparks Will Fly 2025** or hiding the tab pauses the arcade clock.

The first white serve travels from index 8 to 61 in two seconds. A return within one address is perfect and within four is good, on either side of the marker. The hit test uses the continuous position before rounding. Returns take on the player’s colour and increase rally speed by 3%. A perfect adds 30% for the next traversal. After a miss, the winner’s half flashes five times, then the losing player serves at base speed. The Python loop uses full brightness and starts the next serve immediately after the flashes. It never applies the configured extra serve delay or point intensity. Match scores fill in 11-address steps, followed by ten winner flashes and a return to idle.

F and J act as qualified input edges. The browser assumes the players are present during a match. It has no pad circuits to measure airtime or to trigger the five-second empty-pad shutdown. Browser frame scheduling, optical spread and speakers can differ from the physical unit. See the [strip dimensions and diffuser references](led-strip-reference.md).

## Source and reconstruction

Run from the root with Python 3.11 and Blender's Python module. The checked-in GLB can also be imported directly into Blender.

```sh
mkdir -p .codex-tmp public
python3.11 -m venv .codex-tmp/model
.codex-tmp/model/bin/pip install bpy==4.3.0 'numpy<2'
.codex-tmp/model/bin/python author/trailer.py
```

This writes a Cycles scene to `.codex-tmp/trailer.blend` and named bevelled parts with metallic/roughness materials to `public/trailer.glb`. Blender maps (x, y, z) from the study to (x, -z, y). The GLB returns to Y up with X along the trailer. The pavement origin is below the centre. The 10 × 2.438 × 2.7 m body starts 0.6 m above ground. Width is borrowed from ISO, with remaining dimensions estimated from photos. Verify before fabrication.

The continuous side faces +Z. The blue end is +X. The raised entrance hood faces the harbour at -Z, with the narrow service door at -X. The placement of tandem wheels, jack feet, chassis, stair risers, glazing, handles, door, hood and all hidden structure is inferred. The shell is solid with dark glazing. Interior coverage was insufficient to model the room. The installation sign and open hatch draw on GNIST's entrance shot, so camera 11 differs from the shutter state in the studio image. The surrounding blocks, waterline, bollards and slab pattern are schematic, with no surveyed alignment or crowd.

`src/fixtures.ts` holds the tube positions, channel spacing and palettes. The 25 channels per long face before openings, six per end and 0.62 m tubes are estimates. Tube heights repeat in threes, as in view 01. `src/facade.ts` paints the wall art and builds the hanging frames, caps and tubes. `src/site.ts` assembles the three installation modes, and `src/props.ts` adds the pallets, tables, door step and covered crate. `src/street.ts` holds the terraces, trees and cars.

`src/bake.ts` works out the light once per study while the page loads: a map for the pavement, one for each wall, and a coarse 3D volume that lights everything else. No fixture is a live light, so extra tubes add load time and very little frame time. The warm fill on the festival pair is the exception. Reload after editing a fixture. The bake covers direct light with approximate falloff. It has no bounced light or traced shadows. `src/shadows.ts` projects the shell, visitor and festival pair onto the pavement, and `src/quay.ts` paints the soft contact shadows. The pavement and water shaders are in `src/surfaces.ts`.

`src/lens.ts` draws the scene into its own buffer, builds the glare from six small buffers and develops the result to the canvas. `src/beam.ts` draws the live Pong line over the finished picture, and `src/tubes.ts` adds the sculpture, so a rally does not redraw the harbour. Both read the depth of the scene, so people and props in front hide the light. The halos are drawn at a quarter of the resolution. `src/wash.ts` sums their light on the front wall and the paving from weights worked out at load. Everything else takes a fixed average colour, so the figures and the water do not follow the animation. Without a GPU the sculpture updates about three times a second and the ball keeps its full rate. The skyline, glass and lighting remain visibly simplified compared with the photography.

### Photograph alignment

View 01 uses a perspective fit to six trailer corner points, the wheel contact and the nearest jack in the 540 × 360 supplied image. The eye is at (11.02, 1.57, 8.755) m with 46.79° vertical field of view at 3:2. The nominal camera and shell project these eight anchors within about 3 pixels RMS. This is a fit to manually chosen landmarks, with no lens metadata. The number describes the landmarks only.

The four trampolines, timber benches and sign were located by intersecting approximate sight lines with the ground. The openings, fixed rims and landing tests share the dimensions in `src/trampoline.ts`. Each perforated bed in `src/quay.ts` bows around the impact point for 175 ms, then oscillates with diminishing amplitude. Reduced motion softens the compression and recoil while keeping the jump timing and height. These values tune the walkthrough and do not describe the physical installation. `src/seats.ts` lists the bench positions and boards. The plank tops, boxed bases and second row follow view 01, while the count, board sizes and joints are estimates. Keep parts of different materials out of a shared face plane, which flickers as the camera moves. `tests/seats.mjs` checks this. `src/visitor.ts` adds a static scale figure.

`src/duo.ts` places two posed visitors on the promenade in all three modes. Their standing heights are 1.85 m and 1.90 m before posing, measured from the ground to the crown of the head, excluding hair and headwear. The blue channel of the paving shadow texture carries their shared projection. The heads use millimetre-scale meshes, vertex colours and geometric facial hair in `src/sculpt.ts`, `src/portrait.ts` and `src/hair.ts`. The two figures share a warm fill light. At startup, `src/finish.ts` projects the posed meshes from five directions to shade folds and recessed areas. It also supplies procedural skin and fabric grain and an approximation of the reflections on the glasses and trophy. The live line is tested against the depth of the scene, so the figures hide the LEDs behind them. If you reposition them, update the camera boundaries in `src/motion.ts`.

`src/harbour.ts` supplies both window textures and a reflection source. The ferry, buildings, railings and all material details are interpretations. The water samples the approximate far-bank plane, so it cannot reproduce every reflected object. The installation, figure, props and city are generated in Three.js around the Blender shell. Reference photos remain outside the static build.

## Credits and release

See the [reference index](walkthrough-research.md) for all 12 studio links, [dimensions](trailer-reference.md) and [Fusion strip assumptions](led-strip-reference.md). Sparks Will Fly is the 2025 work by Jakob Kvist with TEC apprentices and Atopos/GNIST. Studio gallery photography credited to Kim Høltermand and Jakob Kvist. The GNIST entrance image and supplied user photo informed the reconstruction. No reference images are shipped. Lettering and marks were redrawn procedurally for study. Rights to the artwork and marks require review before publication.

The geometry and shader textures were made for this study. Three.js and its GLTFLoader are MIT licensed. The browser game adapts the [supplied Fusion source](../vendor/toxic-game/README.md). Vite bundles the four original samples mapped in `pong.sfx` for serve/good, perfect, miss and applause. The game emits score-step chime events, but the pinned Pong sound configuration leaves that sample unset. The rhythm configuration alone maps `chime.mp3`. Web Audio varies playback rate from 0.9 to 1.1, following the Python player. Check redistribution rights for the game and samples before release. The upstream snapshot has no license file.

The Pages workflow deploys from `main` on push and via manual dispatch, publishing the entire `dist` directory including all three modes.

## Verification

Run `npm run lint`, `npm test` and `npm run build`. The tests need Python 3.11 or later on PATH as `python3`. They compare the TypeScript game against the unmodified Python package on controlled timelines, and check movement around the player stands and the historical installation, the bench geometry, the resolution control and the proposal: tube count and length, clearances, free doors, sight lines from both rings and the light animation. The comparison covered 3,004 snapshots, including all 210 RGB bytes per frame, cue order, marker boundaries, returns, misses, score reveals and idle brightness.

Set `URL` to test another address. With the production preview running, use `npx playwright install chromium`, `npm run smoke` and `npm run play`. Run `node tests/touch.mjs` to check the phone layouts, simultaneous movement and camera drag, jumping, view reset and touch returns in Chromium. CHROME may point to a compatible executable. Screenshots go to `.codex-tmp/after` and `.codex-tmp/play`. Smoke checks the default Pong mode, installation switching, bookmarks, pose preservation, jump and landing, sprint collision, reset and failed requests. Play exercises both beams in real time, checks non-silent decoded buffers and playback rates, checks that the harbour stays behind the live line, watches a match to idle and advances the browser clock through the ten-minute wait to test demo takeover. It checks audio engine playback, not acoustic output.

### Local measurement

These figures predate the sculpture. Its cost on the T14s has not been measured. In SwiftShader a Pong rally kept its median frame time of 16 to 17 ms at 1200 × 800, with more late frames than before.

The target was a ThinkPad T14s with a Ryzen 5 PRO 4650U and its integrated Vega GPU, driving a 2560 × 1440 monitor at 1.25 scaling. Each figure below compares `7d2c45a`, the version before the baked lighting, with the rewrite over 10 s of walking and turning. The two versions alternated, with three runs each. Values are the median frame time of the middle run and the range of frames that took longer than 20 ms.

| Browser and place         | Before | Over 20 ms |   After | Over 20 ms |
| ------------------------- | -----: | ---------: | ------: | ---------: |
| Chromium, view 01         |  17 ms |     3–53 % | 16.7 ms |  0.5–2.2 % |
| Chromium, close to a wall |  23 ms |    74–80 % | 16.7 ms |      0–1 % |
| Chromium, by the pair     |  28 ms |      100 % | 16.7 ms |  1.3–3.9 % |
| Zen, view 01              |  19 ms |    22–80 % | 16.7 ms | 1.7–12.4 % |
| Zen, close to a wall      |  26 ms |     9–95 % | 16.7 ms |      5–8 % |
| Zen, by the pair          |  17 ms |    10–98 % | 16.8 ms |   5–11.6 % |

The old version drew 2048 × 1152 pixels. The new one draws up to 2560 × 1440 with four samples. `src/governor.ts` lowers the resolution of the scene when frames run late, and settled between 0.72 and 1 in these runs. Changing it only moves the viewport inside a buffer of fixed size. Allocating a new buffer at each step used to stall Zen and Chromium for up to 324 ms.

The baked light costs loading time. The scene was ready after about 5.2 s in Chromium and 5.5 s in Zen, against 3.5 s before. Zen still shows single frames of 40 to 180 ms with no known cause, and one run of a still Pong rally there was less even than before. The timings in the table, the loading times and the Pong rally come from the build just before the fixed-size buffer.

Without a GPU, the canvas shrinks to 420 pixels while the visitor walks and returns to full size at rest. In SwiftShader on a Ryzen 7 5825U, walking took 64 to 71 ms a frame and a still Pong rally 17 ms at 1920 × 1080. The build transfers 2.76 MB including sound, within the 25 MB budget.

Two independent reviewers preferred the retained view 01 over its predecessor for the left skyline and wheel detail. Both flagged the static figure. The paving, lighting and building detail remain visibly different from the photograph.
