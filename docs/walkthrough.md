# Havnegade 35 model notes

## Review

Run Node 22 with `npm ci`, then `npm run build` and `npm run preview`.
Visit [the local build](http://localhost:4173/cph-lightfestival/). The runtime is static WebGL 2 and uses only local files.

- Click the scene for mouse look. Escape releases the cursor. Walk with WASD, hold Shift to sprint and press Space to jump. Releasing movement keys slows the player to a stop. R restores the harbour camera. The exterior loop passes between the stairs and quay. The body, stairs, water and limits of the study have collision boundaries.
- From 07 Broadside, walk forward and slightly right onto the second trampoline. Look down to see the bed flex. Space starts a normal jump. Tap it again when the hint says “Tap Space now” to build height, up to about 3.9 m above the pavement. The timing window opens 0.28 seconds before landing and lasts until the bed reaches its lowest point. A foot overlapping the edge counts, even if you steer off during compression. Holding Space or skipping the tap lets the bounces die away. Steer with WASD to land on pavement. All four beds work in both lighting modes.
- 1, 2 and 3 recall studio views 01, 07 and 11. The positions in `src/main.ts` are visual estimates at a 3:2 viewport. Portrait views widen vertically. M switches the fixture groups without moving the observer. The historical view pauses the match.
- For Pong select 07 with 2, then switch with M. Hold F for half a second or press Enter to start. Tap J as the ball reaches the cyan marker on the right, then F at the magenta marker on the left. The on-screen F and J controls also accept touch. Each press counts once. Each player has three lives. Enter or Restart begins a fresh match.
- `src/game.ts` holds the independent pixel count, active length in metres and height. The default 70 addresses exclude the four muted leaders. A 5 m span assumes 14 addressable segments per metre. The 1.65 m mounting height and beam positions are design proposals. This browser study has no GPIO or strip driver.

## Fusion Pong and idle mode

The idle markers pulse every 2.6 seconds. After ten idle minutes, two automatic players take over at 30% volume, with a 15% miss chance and a 10% perfect chance on successful returns. Hold F for half a second to take over, or use Start. Demo games return directly to idle. The second pad’s rhythm game is outside this walkthrough. Changing to the historical view or hiding the tab pauses the arcade clock.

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

Edit `src/site.ts` for the two lighting groups, channel spacing, panel graphics, tube offsets and palettes. 25 channels per long face before openings, six per end and two 0.625 m tubes per channel are estimates. The study uses runtime-generated painted panels, additive glows, local lights and a projected strip in `src/strip.ts`. The promenade shader in `src/quay.ts` combines contact shading, geometry projected onto the pavement in `src/shadows.ts`, noise, angle-dependent reflection approximations, animated ripples and separate spill functions. The projected light directions are estimates. Wheel trim, jacks and surface variation are in `src/chassis.ts`. Adjust pavement spill and roughness in `src/quay.ts`. The fixed exposure, multisampling, glare and grain pass are in `src/lens.ts`. No Cycles irradiance bake, traced reflection or second UV set is used. This keeps fixture edits live. The skyline, glass and lighting remain visibly simplified compared with the photography.

### Photograph alignment

View 01 uses a perspective fit to six trailer corner points, the wheel contact and the nearest jack in the 540 × 360 supplied image. The eye is at (11.02, 1.57, 8.755) m with 46.79° vertical field of view at 3:2. The nominal camera and shell project these eight anchors within about 3 pixels RMS. This is a fit to manually chosen landmarks, with no lens metadata. The number describes the landmarks only.

The four trampolines, timber seats and sign were located by intersecting approximate sight lines with the ground. The openings, fixed rims and landing tests share the dimensions in `src/trampoline.ts`. Each perforated bed in `src/quay.ts` bows around the impact point for 175 ms, then oscillates with diminishing amplitude. Reduced motion softens the compression and recoil while keeping the jump timing and height. These values tune the walkthrough and do not describe the physical installation. `src/visitor.ts` adds a static scale figure.

`src/duo.ts` places two posed visitors on the promenade in both lighting modes. Their standing heights are 1.85 m and 1.90 m before posing, measured from the ground to the crown of the head, excluding hair and headwear. The blue channel of the paving shadow texture carries their shared projection. The heads use millimetre-scale meshes, vertex colours and geometric facial hair in `src/sculpt.ts`, `src/portrait.ts` and `src/hair.ts`. The two figures share a warm fill light. At startup, `src/finish.ts` projects the posed meshes from five directions to shade folds and recessed areas. It also supplies procedural skin and fabric grain and an approximation of the reflections on the glasses and trophy. The beam canvas uses the figures’ projected silhouettes to hide LEDs behind them when the camera moves. If you reposition them, update the camera boundaries in `src/motion.ts` and the projection bounds in `src/strip.ts`.

`src/harbour.ts` supplies both window textures and a reflection source. The ferry, buildings, railings and all material details are interpretations. The water samples the approximate far-bank plane, so it cannot reproduce every reflected object. The installation, figure, props and city are generated in Three.js around the Blender shell. Reference photos remain outside the static build.

## Credits and release

See the [reference index](walkthrough-research.md) for all 12 studio links, [dimensions](trailer-reference.md) and [Fusion strip assumptions](led-strip-reference.md). Sparks Will Fly is the 2025 work by Jakob Kvist with TEC apprentices and Atopos/GNIST. Studio gallery photography credited to Kim Høltermand and Jakob Kvist. The GNIST entrance image and supplied user photo informed the reconstruction. No reference images are shipped. Lettering and marks were redrawn procedurally for study. Rights to the artwork and marks require review before publication.

The geometry and shader textures were made for this study. Three.js and its GLTFLoader are MIT licensed. The browser game adapts the [supplied Fusion source](../vendor/toxic-game/README.md). Vite bundles the four original samples mapped in `pong.sfx` for serve/good, perfect, miss and applause. The game emits score-step chime events, but the pinned Pong sound configuration leaves that sample unset. The rhythm configuration alone maps `chime.mp3`. Web Audio varies playback rate from 0.9 to 1.1, following the Python player. Check redistribution rights for the game and samples before release. The upstream snapshot has no license file.

The Pages workflow deploys from `main` on push and via manual dispatch, publishing the entire `dist` directory including both modes.

## Verification

Run `npm run lint`, `npm test` and `npm run build`. The tests need Python 3.11 or later on PATH as `python3`. They compare the TypeScript game against the unmodified Python package on controlled timelines and check movement in both modes. The comparison covered 3,004 snapshots, including all 210 RGB bytes per frame, cue order, marker boundaries, returns, misses, score reveals and idle brightness.

With the production preview running, use `npx playwright install chromium`, `npm run smoke` and `npm run play`. CHROME may point to a compatible executable. Screenshots go to `.codex-tmp/after` and `.codex-tmp/play`. Smoke checks bookmarks, pose preservation, jump and landing, sprint collision, reset and failed requests. Play exercises both beams in real time, checks non-silent decoded buffers and playback rates, watches a match to idle and advances the browser clock through the ten-minute wait to test demo takeover. It checks audio engine playback, not acoustic output.

### Local measurement

On the shared AMD Ryzen 7 5825U host, headless Chromium used ANGLE Vulkan SwiftShader. The production subpath transferred 2,719,843 bytes including sound, within the 25 MB budget. Results at a 1920 × 1080 viewport were as follows.

| Workload                   |   Result | Method                                                                           |
| -------------------------- | -------: | -------------------------------------------------------------------------------- |
| Stationary Pong            | 58.1 FPS | 90 browser intervals, 16.7 ms median and 16.8 ms p95, 42 distinct head positions |
| Walking                    | 10.6 FPS | 10 intervals after warmup, 420-pixel-wide drawing buffer                         |
| Forced full-detail harbour | 0.45 FPS | Five fresh frames, median 2,187 ms, with a synchronized pixel readback           |

On slow devices the renderer skips the lens pass during motion and restores full detail at rest. The still background is cached in Pong and on slow devices, so water in those views updates when the camera moves. The independently projected emitter and its local glow continue to animate. Ground colour in Pong comes from the fixed beam lights. The earlier harbour sample of 0.56 FPS used browser intervals without a synchronized readback. The 3D walkthrough misses the 30 FPS target on software rendering. No accelerated festival PC result is available.

Two independent reviewers preferred the retained view 01 over its predecessor for the left skyline and wheel detail. Both flagged the static figure. The paving, lighting and building detail remain visibly different from the photograph.
