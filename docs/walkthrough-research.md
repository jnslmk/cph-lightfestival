# Copenhagen Light Festival 3D walkthrough

Build a freely walkable nighttime view of the GNIST trailer at Havnegade 35.
Use the 2025 _Sparks Will Fly_ installation as the historical reference, then
use the same trailer and surroundings to preview the new 1D Pong installation.
Keep the geometry and lighting editable so a designer can change the proposal
and compare it from the same viewpoint.

## Astra demo and production workflow

**Afterlight · Piscine des Ormes** is the demo. Select Explore and use WASD
and the mouse. The original hall is ruined and drained. Follow the
**Bassin n° 2** sign behind the old filtration tanks to reach a separate,
pristine pool with running showers and floating toys. The marble bath has
its own entry URL. [Play Afterlight](https://afterlight-piscine-des-ormes.openai.chatgpt.site/),
[OpenAI Showcase with starter prompt](https://developers.openai.com/showcase/afterlight),
[Marble bath](https://afterlight-piscine-des-ormes.openai.chatgpt.site/?start=iris).

Thomas Ricouard's build log documents how he started in Codex Persistent
mode, walked through an early playable room, used a generated concept image
to steer the modeling, and sent screenshots with precise movement directions
to reproduce issues. Astra saved camera poses and added browser regression
checks. The second pool began with a route plan before implementation. The
original stack used Three.js, WebGL 2 and Vite, with a C++ CPU path tracer
to bake diffuse bounce into lightmaps and probes. GLSL shaders handled
view-dependent reflections and approximate flashlight bounce. The browser
also handled moving shadows. The creator later demonstrated a WebGPU
renderer. A public source repository for Afterlight could not be verified.
[Build log and sample prompts](https://developers.openai.com/blog/building-afterlight-with-astra),
[Renderer follow-up](https://x.com/Dimillian/status/2133817413502464013).

Use these images to compare the concept and the final interactive environment.
[Generated concept](https://developers.openai.com/images/blog/building-afterlight-with-astra/pool-study.webp),
[Ruined hall](https://developers.openai.com/images/blog/building-afterlight-with-astra/cover.webp),
[Connecting passage](https://developers.openai.com/images/blog/building-afterlight-with-astra/passage.webp),
[Pristine pool](https://developers.openai.com/images/blog/building-afterlight-with-astra/teaching-pool.webp).

Other demos cover parts of our intended workflow.

| Reference                                                                                            | What to take from it                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Mont-Saint-Michel](https://mont-saint-michel.openai.chatgpt.site/)                                  | The Blender-rendered introduction hands off to a walkable browser scene. The creator used maps and photos to ground the reconstruction. A useful reference for matching camera positions across offline and live renders. [OpenAI developer video at 2:52](https://www.youtube.com/watch?v=rULRmRt6UT0&t=172s), [creator's notes](https://x.com/romainhuet/status/2134115830837526898). |
| [Tenochtitlan · Flight of the Eagle](https://nim442.github.io/cdmx-eagle/)                           | A raw WebGPU world published on GitHub Pages with its source and design prompts available. It gives Astra a concrete deployment and iteration reference. [Source and workflow](https://github.com/nim442/cdmx-eagle).                                                                                                                                                                   |
| [Solace and Garden House](https://developers.openai.com/blog/architectural-visualization-with-astra) | An editable scene authored with Blender Python, followed by matched stills for reviewing scale, PBR materials, lighting and geometry. This is the authoring reference for our trailer.                                                                                                                                                                                                  |

## Sparks Will Fly photo references

Studio Jakob Kvist's portfolio gallery contains 12 photos of the project and
its construction. The studio credits Kim Høltermand and Jakob Kvist for its
photographs. The table links the photos and identifies what each can establish.
[Original studio gallery](https://www.jakobkvist.com/sparks-will-fly),
[Studio build account and credits](https://www.linkedin.com/posts/studio-jakob-kvist-13b512342_sparks-will-flyis-a-light-installation-created-activity-7411942477835759616-eSr7).

| Reference                                                                                                                                                                                                                                                                                                                                                        | Use in the model                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [01](https://www.jakobkvist.com/wp-content/uploads/2026/03/1.jpeg)                                                                                                                                                                                                                                                                                               | Waterside oblique view. Match the silhouette, promenade, cast colour and harbour backdrop.                                                                                                                                                                                       |
| [07](https://www.jakobkvist.com/wp-content/uploads/2026/03/7.jpeg)                                                                                                                                                                                                                                                                                               | Near broadside after dark. Trace the visible vertical frames, stepped lamp offsets, wheel positions and warm-to-cool gradient.                                                                                                                                                   |
| [11](https://www.jakobkvist.com/wp-content/uploads/2026/03/11-1024x682.jpeg)                                                                                                                                                                                                                                                                                     | Oblique view from the entrance end. Use for the stairs, landing, door and green/yellow lighting.                                                                                                                                                                                 |
| [03](https://www.jakobkvist.com/wp-content/uploads/2026/03/3-1.jpeg), [05](https://www.jakobkvist.com/wp-content/uploads/2026/03/5.jpeg), [09](https://www.jakobkvist.com/wp-content/uploads/2026/03/9.jpeg)                                                                                                                                                     | Close views of the end face and lamp mounting, including the GNIST graphics, emitter spacing and visible hardware.                                                                                                                                                               |
| [02](https://www.jakobkvist.com/wp-content/uploads/2026/03/2.jpeg), [04](https://www.jakobkvist.com/wp-content/uploads/2026/03/4.jpeg), [06](https://www.jakobkvist.com/wp-content/uploads/2026/03/6.jpeg), [08](https://www.jakobkvist.com/wp-content/uploads/2026/03/8-1.jpeg)                                                                                 | Workshop photos that show paint colours, rails, channels and fixtures under even lighting.                                                                                                                                                                                       |
| [10](https://www.jakobkvist.com/wp-content/uploads/2026/03/10-1152x1536.jpeg), [12](https://www.jakobkvist.com/wp-content/uploads/2026/03/12-1152x1536.jpeg)                                                                                                                                                                                                     | Outdoor assembly. The frames are laid out alongside the trailer, showing how the installation relates to the bare shell.                                                                                                                                                         |
| [Festival photo by Christoffer Askman](https://www.art-vibes.com/wp-content/uploads/2025/07/12.-Sparks-Will-Fly.jpg), [TEC photo and account](https://tec.dk/nyheder/tec-elever-skaber-lysvaerk-til-copenhagen-light-festival-sammen-med-gnist/)                                                                                                                 | Independent images for cross-checking body proportions and the lighting arrangement. [TEC side view](https://tec.dk/media/enkn1lri/img_2321.jpg?height=810&width=1440), [TEC second view](https://tec.dk/media/zhphnxpj/img_2324.jpg?height=810&width=1440).                     |
| [GNIST entrance photo](https://gnist.show/images/Sparkwillflytrailer.JPG), [GNIST nighttime exterior](https://gnist.show/images/forsideimg.jpg)                                                                                                                                                                                                                  | The entrance photo shows the open hatch, title sign, metal steps, double glazing and a glimpse into the blue-lit interior. The exterior shows the tandem wheels and extended stabilizers. [GNIST project page](https://gnist.show/).                                             |
| [Atopos photo carousel](https://dk.linkedin.com/posts/atoposdk_p%C3%A5-vegne-af-atopos-tak-for-et-festfyrv%C3%A6rkeri-activity-7298985769908473856-F-5z)                                                                                                                                                                                                         | Second photo shows the yellow-lit opposite end and its narrow windowed door. The first is Askman's blue-end view, also filed in the [official festival press archive](https://copenhagenlightfestival.org/presseindhold-2025/).                                                  |
| [2025 festival press reel at 1:09](https://player.vimeo.com/video/1053033213?h=48f6f856b6#t=1m09s), [Euronews at 0:00–0:05](https://www.euronews.com/video/2025/02/04/copenhagens-streets-and-squares-illuminated-by-light-festival-until-23-february)                                                                                                           | Wide shot of the long rainbow wall and blue end with visitors passing. Use it to compare the colour spill and the trailer's apparent scale at walking speed. [Official shot list](https://vnr.tv/50-light-installations-illuminate-copenhagens-dark-winter/).                    |
| [Copenhagen permit case 666123, pp. 5–6](https://www.kk.dk/sites/default/files/agenda/637abede-115e-411d-8634-61e65f4e2a65/5adfeb56-e7f7-4b39-a2a1-26ae7a31d3e2-bilag-2_0.pdf#page=5), [TEC's 2024 trailer announcement](https://www.mynewsdesk.com/dk/tec/pressreleases/elevproduktioner-saettes-i-kulturel-kontekst-med-fondsmidler-fra-tietgenfonden-3312595) | The permit lists the installation under Gnist at Havnegade 35. TEC records that the reusable trailer debuted at DM Skills in 2024, with steps made by metalworking apprentices from TEC Ballerup. Other exhibition photos can help with the shell if they show the same trailer. |

The [trailer dimensions and annotated envelope](trailer-reference.md#dimensions-for-the-next-design)
are provisional. Start with a **10.0 × 2.438 × 2.7 m** body and **0.6 m**
parked clearance. The OBJ uses metres, Y up, X along the body, and the origin on
the pavement below the body midpoint. Keep the assumed width, unobserved
details, and estimated fixture positions in a model notes file. A confirmed fixture schedule,
dimensioned trailer drawing, and complete interior coverage are still missing.
The photo sent in chat can be attached again at handoff. Keep the photographer
credits with the references and document permission for any third-party
photography, artwork, graphics, or other assets included in a public release.

## Recommended browser stack

| Component                  | Choice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Editable source and export | **Blender + Cycles** for modeling, fixed-camera reference renders and static lighting bakes. Export named meshes and PBR materials to **GLB**. Keep the Blender scene or reproducible authoring script. Use a second UV set and an explicit runtime binding for any independently baked lightmaps. [Blender baking](https://docs.blender.org/UATEST/manual/en/dev/render/cycles/baking.html), [Blender glTF export](https://docs.blender.org/manual/en/3.0/addons/import_export/scene_gltf2.html), [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html).                                                                                  |
| Runtime                    | **TypeScript + Vite + Three.js**, with **WebGL 2** through `WebGLRenderer` as the first target. Add first-person pointer lock, keyboard movement, and simple colliders. Prototype WebGPU/TSL if profiling or a specific effect justifies it. The WebGPU renderer's WebGL 2 backend still needs compatible materials and effects. [PointerLockControls](https://threejs.org/docs/pages/PointerLockControls.html), [Three.js renderer guidance](https://threejs.org/manual/pages/webgpurenderer).                                                                                                                                                            |
| Lighting and materials     | Bake static diffuse bounce and contact detail. Use real emissive fixture meshes, selective bloom, view-dependent reflections on pavement and water, and measured amounts of dynamic coloured spill. Keep emissive tint, exposure, and roughness independently adjustable. The changing Pong light needs its own live contribution so the historical bake never colours that mode. Use staged texture sizes and KTX2 where profiling warrants it. [Three.js PBR materials](https://threejs.org/docs/pages/MeshStandardMaterial.html), [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html), [Poly Haven CC0 assets](https://polyhaven.com/license). |
| Hosting                    | Ship `dist/` as a static GitHub Pages artifact via GitHub Actions. Use Vite base `/cph-lightfestival/` for the project URL `https://jnslmk.github.io/cph-lightfestival/` and resolve all loads through that base. Bundle runtime assets locally. The deployed experience needs no API, server, or credentials. [Vite deployment guide](https://vite.dev/guide/static-deploy#github-pages), [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).                                                                                                                                                        |

The historical and Pong variants should share the camera, trailer shell and
site geometry. Keep fixture groups, palettes, spill settings and collisions
as editable scene data. Start with a fixed night setting so light bakes can
carry the visual quality. Use the actual festival computer to choose the
quality preset. An initial budget to test is 30 FPS or better at 1080p on
the mini PC, with at most 25 MB needed to start walking. Report measurements
and hardware details so the targets can be revised with evidence.

## Copy-ready Astra brief

> Build an editable, photorealistic 3D walkthrough of the GNIST trailer for
> Copenhagen Light Festival, runnable as a static browser site. Read this
> document, [the trailer reference](trailer-reference.md), [the annotated
> envelope](trailer-model.html), and [the Fusion LED notes](led-strip-reference.md).
> Use the gallery photos as scale, fixture-placement and lighting references.
> Use Afterlight as a quality benchmark for a freely walkable scene and for
> its method of iterating on fixed camera views. The goal is to draft our own
> installation and compare it with the 2025 reference.
>
> Start by showing a walkable exterior blockout of the trailer, its entrance
> steps, and the immediate harbour promenade. Provide a persistent view toggle
> so the scene can switch between the 2025 lighting study and the new Pong
> layout without moving the camera. Include keyboard and mouse controls,
> collisions, a reset view, and three repeatable camera bookmarks matched to
> gallery views 01, 07 and 11. Use those matching views to review proportion,
> mounting details, colour spill and surface roughness before expanding scope.
> Model each side that can be walked around. Mark inferred geometry and rely on
> a closed or schematic interior until usable interior references are available.
>
> Use the second pass to give the warm-to-cool bars real depth, add subtle
> pavement and harbour reflections, and reproduce believable exposure from all
> sides. Have the visitor inspect a nearby fixture and walk the entire trailer
> perimeter at eye level. Show a production preview early, then iterate with
> saved camera poses and fixed-exposure screenshots. Keep separate lighting data
> for the Pong draft, including a configurable line and two virtual break-beam
> inputs. If gameplay is part of the pass, implement just timed 1D Pong and
> use the [vendored Fusion game](../vendor/toxic-game/README.md) as behavior
> reference. Start with 70 logical pixels and a provisional 5 m active span.
>
> Deliver the editable asset source and asset credits, the static build and
> build steps, a small Playwright smoke check for navigation and mode switching,
> reference-matched before/after screenshots, and a frame-time and transfer-size
> report. Test the production build at the GitHub project subpath with no
> failed asset requests. Serve the result locally for review and include the
> GitHub Pages deployment workflow. Confirm publication scope for the
> historical artwork before deploying that view publicly.
