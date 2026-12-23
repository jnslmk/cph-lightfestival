import { controls } from "./controls";
import { Sounds } from "./audio";
import { bedAt } from "./trampoline";
import { Walker } from "./motion";
import { beam, type Occlusion } from "./beam";
import { Governor } from "./governor";
import { lens } from "./lens";
import "./style.css";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Pong } from "./game";
import { modes, site, type Mode } from "./site";
import { Sweep } from "./sweep";
import { tubes } from "./tubes";
import { wash } from "./wash";

// The scene is multisampled in its own buffer. The canvas only shows it.
const renderer = new T.WebGLRenderer({
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: "high-performance",
});
const gl = renderer.getContext();
// Firefox reports the real name here, other browsers through the extension.
const rendererName = [
  gl.getParameter(gl.RENDERER),
  gl.getParameter(
    gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ??
      gl.RENDERER,
  ),
].join(" ");
const software = /swiftshader|llvmpipe|softpipe|basic render/i.test(
  rendererName,
);
const view3d = lens(renderer);
const governor = new Governor();
document.body.append(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(45, 1, 0.09, 420);
scene.background = new T.Color(0x121628);
scene.add(new T.HemisphereLight(0xc5d6ff, 0x776688, 0.85));
const moon = new T.DirectionalLight(0xc4ddff, 0.65);
moon.position.set(6, 10, 5);
scene.add(moon);
// Eye, target, vertical field of view and the widest shape it needs to fit. The
// first two show the game: from behind both stands and from just behind the left-hand ring.
const poses = [
  [-0.9, 1.72, 12.1, 0.1, 2.02, 0, 46, 1.26],
  [-3, 1.66, 6.75, -1.35, 1.52, 1.3, 58, 1.6],
  [11.02, 1.57, 8.755, 0.78, 1.985, 0, 46.79, 1.49],
  [0, 1.59, 10, 0, 1.92, 0, 47, 1.49],
  [-9, 1.52, -6, -1.2, 1.72, 0, 48, 1.49],
];
const buttons = document.querySelectorAll<HTMLButtonElement>("[data-view]");
const views = document.querySelector("select")!;
views.add(new Option("Views", ""));
views.options[0].disabled = true;
buttons.forEach((button, i) =>
  views.add(
    new Option(button.innerText.trim().replace(/^\d+\s*/, ""), String(i)),
  ),
);
views.onchange = () => {
  bookmark(Number(views.value));
  // Allow the same preset to be picked again after walking away.
  views.value = "";
  // Return keyboard shortcuts to the walkthrough after a view is chosen.
  views.blur();
};
const touch = matchMedia("(any-pointer: coarse)");
const sounds = new Sounds();
const game = new Pong((cue, volume) => sounds.play(cue, volume));
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const walker = new Walker(calm);
const sweep = new Sweep(calm);
let lookingUntil = 0;
let dirty = true;
const keys = new Set<string>();
let view = 0;
let mode: Mode = "pong";
// On a GPU only the scene buffer follows the governor, and the canvas itself is
// never reallocated while the visitor is moving. Software rendering spends most
// of a coarse frame on the canvas, so there both shrink.
let coarse = false;
function fit() {
  dirty = true;
  if (software)
    renderer.setPixelRatio(coarse ? Math.min(1, 420 / innerWidth) : 1);
  const scale = renderer.getPixelRatio();
  view3d.resize(
    Math.max(1, Math.round(innerWidth * scale)),
    Math.max(1, Math.round(innerHeight * scale)),
    // Extra samples cost a software rasterizer several times the frame.
    software ? (coarse ? 0 : 2) : touch.matches ? 0 : 4,
    governor.scale,
  );
}
function resize() {
  // The governor shrinks the viewport, but full-size MSAA buffers still
  // consume memory. Limit those allocations on high-density touch screens.
  if (!software)
    renderer.setPixelRatio(Math.min(devicePixelRatio, touch.matches ? 1.5 : 2));
  // Let CSS size the canvas. A stale inline width can expand the mobile
  // viewport when rotating from landscape back to portrait.
  renderer.setSize(innerWidth, innerHeight, false);
  fit();
  camera.aspect = innerWidth / innerHeight;
  camera.fov =
    (360 / Math.PI) *
    Math.atan(
      Math.tan((poses[view][6] * Math.PI) / 360) *
        Math.max(1, poses[view][7] / camera.aspect),
    );
  camera.updateProjectionMatrix();
}
function bookmark(i: number) {
  view = i;
  const [x, y, z, a, b, c] = poses[i];
  walker.reset(y);
  camera.position.set(x, y, z);
  camera.rotation.order = "YXZ";
  camera.lookAt(a, b, c);
  buttons.forEach((el, j) => el.setAttribute("aria-pressed", String(i === j)));
  resize();
}
buttons.forEach((el, i) => (el.onclick = () => bookmark(i)));
onresize = resize;
bookmark(0);
const el = (s: string) => document.querySelector<HTMLElement>(s)!;
const canvas = renderer.domElement;
canvas.onclick = (e) => {
  if (e.pointerType === "mouse") canvas.requestPointerLock?.()?.catch(() => {});
};
function look(dx: number, dy: number) {
  dirty = true;
  lookingUntil = performance.now() + 180;
  camera.rotation.y -= dx * 0.003;
  camera.rotation.x = T.MathUtils.clamp(
    camera.rotation.x - dy * 0.003,
    -1.5,
    1.5,
  );
}
async function init() {
  const shell = (
    await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + "trailer.glb")
  ).scene;
  scene.add(shell);
  const { update, updateBeds, noise, paint } = site(scene, shell, renderer);
  // The moving light. Its layers share one test against the scene depth.
  const shared: Occlusion = {
    depth: { value: view3d.depth },
    clip: { value: new T.Vector2(camera.near, camera.far) },
    canvas: { value: new T.Vector2() },
    area: view3d.area,
  };
  const glow = wash(sweep.rows);
  const live = beam(noise, shared, glow.ground);
  const outline = tubes(sweep.rows, shared, paint, glow.wall);
  const overlay = new T.Scene(),
    ball = new T.Scene();
  overlay.add(live.spill, outline.group);
  ball.add(live.strip);
  const output = el("output"),
    play = el("#play"),
    bounce = el("#bounce");
  const left = el("#left"),
    right = el("#right");
  function labelPads() {
    left.textContent = touch.matches ? "Left" : "F";
    right.textContent = touch.matches ? "Right" : "J";
    left.setAttribute("aria-label", touch.matches ? "Left" : "Left beam F");
    right.setAttribute("aria-label", touch.matches ? "Right" : "Right beam J");
  }
  labelPads();
  touch.addEventListener("change", labelPads);
  const modeButtons = modes.map((value) => el("#" + value));
  let time = 0,
    last = performance.now(),
    held = false;
  // Advance to input time before judging it. Rendering never determines the hitbox.
  function advance(now = performance.now(), edge?: number) {
    const dt = Math.max(0, now - last);
    last = Math.max(last, now);
    if (mode === "study" || document.hidden) return;
    time += dt;
    game.tick(Math.floor(time), edge, held || keys.has("KeyF"));
    const idle = game.phase === "idle";
    const caption = idle
      ? touch.matches
        ? "Two players"
        : "Hold F to play"
      : game.demo
        ? touch.matches
          ? "Demo"
          : "Demo (hold F to join)"
        : ["score", "game_over", "applause"].includes(game.phase)
          ? (game.target ? left.textContent : right.textContent) + " wins"
          : game.lives.join("  –  ") + " lives";
    if (output.textContent !== caption) output.textContent = caption;
    const label = idle || game.demo ? "Start" : "Restart";
    if (play.textContent !== label) play.textContent = label;
    output.dataset.phase = game.phase;
    output.dataset.head = String(game.head);
    output.dataset.returns = String(game.good + game.perfect);
  }
  function switchMode(value: Mode) {
    if (value === mode) return;
    advance();
    if (value === "study") {
      held = false;
      sounds.pause();
    } else if (mode === "study") sounds.unlock();
    dirty = true;
    mode = value;
    outline.group.visible = mode === "knocked";
    live.outlineEnabled.value = Number(outline.group.visible);
    el("section").hidden = mode === "study";
    modeButtons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(modes[i] === mode));
    });
  }
  sounds.prepare();
  // Build the shaders for each installation and upload their textures behind the
  // loading note, so the first switch or turn of the head does not stall.
  for (const value of modes) {
    update(value, 0);
    await view3d.warm(scene, camera);
  }
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material as T.MeshBasicMaterial & Partial<T.ShaderMaterial>;
    if (m.map) renderer.initTexture(m.map);
    for (const { value } of Object.values(m.uniforms ?? {}))
      if (value instanceof T.Texture && !value.isRenderTargetTexture)
        renderer.initTexture(value);
  });
  await renderer.compileAsync(overlay, camera);
  await renderer.compileAsync(ball, camera);
  view3d.resize(64, 40, 0);
  for (const value of [...modes].reverse()) {
    update(value, 0);
    view3d.capture(scene, camera, value !== "study");
  }
  // Shaders differ between a buffer and the canvas, so draw each where it belongs.
  renderer.getDrawingBufferSize(shared.canvas.value);
  outline.scatter(renderer, camera);
  if (software) view3d.reprint(() => renderer.render(overlay, camera));
  else view3d.reprint();
  outline.group.visible = false;
  fit();
  if (!software) {
    // Reading a pixel back waits for the frame. An idle GPU needs a moment to
    // raise its clocks, so keep going a little and take the best frame.
    const pixel = new Uint8Array(4);
    let cost = Infinity;
    const started = performance.now();
    for (
      let i = 0;
      i < 6 || (i < 24 && performance.now() - started < 350);
      i++
    ) {
      const from = performance.now();
      view3d.capture(scene, camera, true);
      view3d.present();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i > 1) cost = Math.min(cost, performance.now() - from);
    }
    governor.start(cost);
    fit();
  }
  modeButtons.forEach((button, i) => {
    button.onclick = () => switchMode(modes[i]);
  });
  function start() {
    if (mode === "study") return;
    sounds.unlock();
    advance();
    game.start(Math.floor(time));
    advance();
  }
  play.onclick = start;
  for (const [side, id] of ["#left", "#right"].entries()) {
    const beam = el(id);
    beam.onpointerdown = (e) => {
      beam.setPointerCapture(e.pointerId);
      if (side === 0) held = true;
      advance(performance.now(), side);
    };
    beam.onlostpointercapture = () => {
      if (side === 0) held = false;
    };
    beam.onclick = (e) => {
      if (e.detail === 0) advance(performance.now(), side);
    };
  }
  let movedAt = performance.now(),
    activeUntil = 0;
  const stick = controls(canvas, look, () => {
    move(performance.now());
    walker.jump();
  });
  function move(now: number) {
    const dt = Math.max(0, now - movedAt) / 1000;
    movedAt = now;
    if (
      walker.moving ||
      stick.lengthSq() > 0 ||
      ["KeyW", "KeyS", "KeyA", "KeyD"].some((k) => keys.has(k))
    ) {
      walker.move(
        camera.position,
        camera.rotation.y,
        keys,
        mode !== "study",
        dt,
        stick,
      );
      dirty = true;
      activeUntil = now + 180;
    }
  }
  onkeydown = (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target instanceof HTMLSelectElement
    )
      return;
    if (e.repeat) {
      if (e.code === "Space" && !(e.target instanceof HTMLButtonElement))
        e.preventDefault();
      return;
    }
    if (
      (e.code === "Space" || e.code === "Enter") &&
      e.target instanceof HTMLButtonElement &&
      e.target.matches(":focus-visible")
    )
      return;
    // Judge the landing at input time, even between slow WebGL frames.
    move(performance.now());
    if (mode !== "study") sounds.unlock();
    keys.add(e.code);
    if (e.code === "Space") {
      e.preventDefault();
      walker.jump();
    }
    if (e.code === "KeyR") bookmark(0);
    if (/^Digit[1-5]$/.test(e.code)) bookmark(Number(e.code.slice(-1)) - 1);
    if (e.code === "KeyM")
      switchMode(modes[(modes.indexOf(mode) + 1) % modes.length]);
    if (mode !== "study" && e.code === "Enter") {
      e.preventDefault();
      start();
    }
    if (mode !== "study" && ["KeyF", "KeyJ"].includes(e.code))
      advance(performance.now(), Number(e.code === "KeyJ"));
  };
  onkeyup = (e) => {
    move(performance.now());
    keys.delete(e.code);
    if (e.code === "KeyF") advance();
  };
  onblur = () => {
    keys.clear();
    held = false;
  };
  document.onvisibilitychange = () => {
    movedAt = last = performance.now();
    if (document.hidden) sounds.pause();
    else if (mode !== "study") sounds.unlock();
  };
  // Browsers hold sound back until the first gesture.
  addEventListener("pointerdown", () => mode !== "study" && sounds.unlock());
  el("p").remove();
  // Open on a match that plays itself, so the first thing to see is the game.
  // With reduced motion the line waits for a player.
  last = performance.now();
  if (!calm) game.start(Math.floor(time), true);
  let rendered = 0,
    flowed = 0,
    streak = false,
    pose = "";
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    if (document.hidden) {
      streak = false;
      governor.pause();
      return;
    }
    advance(now);
    move(now);
    const active = now < activeUntil || now < lookingUntil;
    // Software rasterizers move at a coarse size and develop stills in full.
    if (software && coarse !== active) {
      coarse = active;
      fit();
    }
    let changed = mode !== "study" && live.load(game.frame);
    // Software rasterizers refresh the spill less often than the ball.
    const beat = software ? 300 : game.phase === "idle" ? 30 : 14;
    const refresh = now - flowed > beat;
    if (refresh) {
      flowed = now;
      if (mode === "knocked" && sweep.tick(time, game)) {
        glow.load(sweep.frame);
        outline.load(sweep.frame);
        changed = true;
      }
    }
    // A still view keeps its picture. On a GPU the water refreshes at a third of
    // the display rate, which leaves the fans off while nobody moves.
    const ripple = !software && now - rendered > 48;
    const still = !dirty && !active;
    if (still && !ripple) {
      streak = false;
      if (changed) develop(true, refresh);
      return;
    }
    // Only back-to-back frames measure what the scene costs.
    if (streak && !still && !software) {
      if (governor.sample(now - rendered)) fit();
    } else governor.pause();
    streak = !still;
    rendered = now;
    dirty = false;
    update(mode, now / 1000);
    updateBeds(walker.beds);
    const hideHint = bedAt(camera.position.x, camera.position.z) < 0;
    if (bounce.hidden !== hideHint) bounce.hidden = hideHint;
    if (!hideHint) {
      const key = touch.matches ? "Jump" : "Space";
      const hint = walker.canPump
        ? `Tap ${key} now to keep bouncing`
        : `Tap ${key} as you land to bounce higher`;
      if (bounce.textContent !== hint) bounce.textContent = hint;
    }
    view3d.capture(scene, camera, mode !== "study");
    develop();
    const next = JSON.stringify([
      ...camera.position.toArray(),
      ...camera.quaternion.toArray(),
    ]);
    if (next !== pose) canvas.dataset.pose = pose = next;
  });
  function develop(resting = false, refresh = true) {
    renderer.getDrawingBufferSize(shared.canvas.value);
    if (mode === "knocked" && refresh) outline.scatter(renderer, camera);
    const layer = () => renderer.render(overlay, camera);
    if (!resting) view3d.present();
    else if (software) view3d.reprint(layer, refresh);
    else view3d.reprint();
    if (mode === "study") return;
    if (!resting || !software) layer();
    renderer.render(ball, camera);
  }
}
init().catch((err) => {
  el("p").textContent = "Scene unavailable. Reload to retry.";
  console.error(err);
});
