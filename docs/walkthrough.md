# Havnegade 35 model notes

## Review

Run Node 22 with `npm ci`, then `npm run build` and `npm run preview`.
Visit [the local build](http://localhost:4173/cph-lightfestival/). The runtime is static WebGL 2 and uses only local files.

- Click the scene for mouse look. Escape releases the cursor. Walk with WASD. R restores the harbour camera. The exterior loop passes between the stairs and quay. The body, stairs, water and limits of the study have collision boundaries.
- 1, 2 and 3 recall studio views 01, 07 and 11. The positions in `src/main.ts` are visual estimates at a 3:2 viewport. Portrait views widen vertically. M switches the fixture groups without moving the observer. The historical view pauses the match.
- For Pong select 07, switch with M and press Enter. F interrupts the cyan beam and J the pink beam. Tap as the white pixel reaches your colour. A held key only counts once. The receiver of a missed ball serves next. Most points in 60 seconds wins, with ties allowed.
- `src/game.ts` holds the independent pixel count, active length in metres and height. The default 70 addresses exclude the four muted leaders. A 5 m span assumes 14 addressable segments per metre. The 1.65 m mounting height and beam positions are design proposals. This browser study has no GPIO or strip driver.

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

Edit `src/site.ts` for the two lighting groups, channel spacing, panel graphics, tube offsets and palettes. 25 channels per long face before openings, six per end and two 0.625 m tubes per channel are estimates. The study uses runtime-generated painted panels, additive glows, local lights and a separate moving Pong light. The promenade shader in `src/quay.ts` combines a procedural contact map, noise, angle-dependent reflection approximations, animated ripples and separate spill functions. Adjust spill and roughness there. The fixed exposure, multisampling, glare and grain pass are in `src/lens.ts`. No Cycles irradiance bake, traced reflection or second UV set is used. This keeps fixture edits live. The skyline, glass and lighting remain visibly simplified compared with the photography.

### Photograph alignment

View 01 uses a perspective fit to six trailer corner points, the wheel contact and the nearest jack in the 540 × 360 supplied image. The eye is at (11.02, 1.57, 8.755) m with 46.79° vertical field of view at 3:2. The nominal camera and shell project these eight anchors within about 3 pixels RMS. This is a fit to manually chosen landmarks, with no lens metadata. The number describes the landmarks only.

The four pavement insets, timber seats and sign in `src/promenade.ts` were located by intersecting approximate sight lines with the ground. Their rims are geometry while the inset depth and perforations are a shader approximation. `src/visitor.ts` adds a static scale figure. `src/harbour.ts` supplies both window textures and a reflection source. The ferry, buildings, railings and all material details are interpretations. The water samples the approximate far-bank plane, so it cannot reproduce every reflected object. The installation, figure, props and city are generated in Three.js around the Blender shell. Reference photos remain outside the static build.

## Credits and release

See the [reference index](walkthrough-research.md) for all 12 studio links, [dimensions](trailer-reference.md) and [Fusion strip assumptions](led-strip-reference.md). Sparks Will Fly is the 2025 work by Jakob Kvist with TEC apprentices and Atopos/GNIST. Studio gallery photography credited to Kim Høltermand and Jakob Kvist. The GNIST entrance image and supplied user photo informed the reconstruction. No reference images are shipped. Lettering and marks were redrawn procedurally for study. Rights to the artwork and marks require review before publication.

The geometry and shader textures were made for this study. Three.js and its GLTFLoader are MIT licensed. The [pinned Fusion source](../vendor/toxic-game/README.md) informed the 2 s traversal, 0.7 s serve delay, 1.03 rally multiplier, 1.3 perfect boost and one/four-pixel windows. This independent timed implementation replaces lives with scoring. No vendored code, sounds or songs are bundled.

The manual Pages workflow only runs from main with the clearance checkbox selected. It publishes the entire dist directory including both modes. Keep it disabled until the historical study is approved.

## Verification

Run `npm run lint`, `npm test` and `npm run build` for scoped checks. With the production preview running, use `npx playwright install chromium` and `npm run smoke`. CHROME may point to a compatible executable. Screenshots go to `.codex-tmp/after`. The test checks the project subpath, request and shader errors, bookmark switching, pose preservation, game start, collision and reset. It records 31 frame intervals at 1920 × 1080 from the idle harbour view and navigation plus resource transfer sizes. These are browser frame intervals, not GPU timestamps.

### Local measurement

On this shared AMD Ryzen 7 5825U host, Chromium headless used ANGLE Vulkan SwiftShader (software rasterization). Before the photo alignment pass, at 1920 × 1080 the production build transferred 2,403,913 bytes, averaged 1.05 FPS and measured 766.6 ms median and 1,816.7 ms p95 frame intervals. This clears the 25 MB startup budget and misses 30 FPS by a wide margin. The machine was under concurrent load. No hardware-accelerated result or festival PC measurement is available. After four intervals over 90 ms the runtime caps the drawing buffer at 640 pixels wide during keyboard movement, pointer lock or gameplay. Still views return to native CSS resolution. The software renderer cannot establish playable timing on the intended hardware.

After the harbour photo review, the retained production build transferred 2,409,078 bytes in the browser check. A shorter 1080p sample after warmup measured 0.56 FPS across ten frame intervals (median 1,775 ms, range 1,633–2,017 ms) on the same SwiftShader host. The extra lighting and multisample pass have a substantial software rendering cost. Shared host load varied across runs. Recheck on accelerated hardware before treating this as a real-time installation.
