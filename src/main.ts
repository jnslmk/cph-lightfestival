import { Sounds } from "./audio";
import { bedAt } from "./trampoline";
import { Walker } from "./motion";
import { diffuser } from "./strip";
import { lens } from "./lens";
import "./style.css";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Pong, line } from "./game";
import { site } from "./site";

const renderer = new T.WebGLRenderer({ antialias: false });
const render = lens(renderer);
document.body.append(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(45, 1, 0.035, 350);
scene.background = new T.Color(0x121628);
scene.add(new T.HemisphereLight(0xc5d6ff, 0x776688, 0.85));
const moon = new T.DirectionalLight(0xc4ddff, 0.65);
moon.position.set(6, 10, 5);
scene.add(moon);
const poses = [
  [11.02, 1.57, 8.755, 0.78, 1.985, 0, 46.79],
  [0, 1.59, 10, 0, 1.92, 0, 47],
  [-9, 1.52, -6, -1.2, 1.72, 0, 48],
];
const buttons = document.querySelectorAll<HTMLButtonElement>("[data-view]");
const sounds = new Sounds();
const game = new Pong((cue, volume) => sounds.play(cue, volume));
const walker = new Walker(
  matchMedia("(prefers-reduced-motion: reduce)").matches,
);
let lookingUntil = 0;
let dirty = true;
const keys = new Set<string>();
let view = 0,
  draft = false;
function resize() {
  dirty = true;
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov =
    (360 / Math.PI) *
    Math.atan(
      Math.tan((poses[view][6] * Math.PI) / 360) *
        Math.max(1, 1.49 / camera.aspect),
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
  if (e.pointerType !== "touch") canvas.requestPointerLock()?.catch(() => {});
};
canvas.onpointermove = (e) => {
  if (!document.pointerLockElement && !e.buttons) return;
  dirty = true;
  lookingUntil = performance.now() + 180;
  camera.rotation.y -= e.movementX * 0.003;
  camera.rotation.x = T.MathUtils.clamp(
    camera.rotation.x - e.movementY * 0.003,
    -1.5,
    1.5,
  );
};
async function init() {
  const shell = (
    await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + "trailer.glb")
  ).scene;
  scene.add(shell);
  const { history, proposal, update, updateBeds, duo } = site(
    scene,
    shell,
    line,
  );
  const strip = diffuser(duo);
  const output = el("output"),
    play = el("#play"),
    bounce = el("#bounce"),
    bounceHint = bounce.textContent!;
  let time = 0,
    last = performance.now(),
    held = false;
  // Advance to input time before judging it. Rendering never determines the hitbox.
  function advance(now = performance.now(), edge?: number) {
    const dt = Math.max(0, now - last);
    last = Math.max(last, now);
    if (!draft || document.hidden) return;
    time += dt;
    game.tick(Math.floor(time), edge, held || keys.has("KeyF"));
    strip.draw(game.frame);
    const idle = game.phase === "idle";
    const caption = idle
      ? "Hold F to play"
      : game.demo
        ? "Demo · hold F to join"
        : ["score", "game_over", "applause"].includes(game.phase)
          ? (game.target ? "F" : "J") + " wins"
          : game.lives.join("  –  ") + " lives";
    if (output.textContent !== caption) output.textContent = caption;
    const label = idle || game.demo ? "Start" : "Restart";
    if (play.textContent !== label) play.textContent = label;
    output.dataset.phase = game.phase;
    output.dataset.head = String(game.head);
    output.dataset.returns = String(game.good + game.perfect);
  }
  function switchMode(value: boolean) {
    advance();
    held = false;
    dirty = true;
    draft = value;
    if (draft) sounds.unlock();
    else sounds.pause();
    history.visible = !draft;
    proposal.visible = draft;
    el("section").hidden = !draft;
    el("#study").setAttribute("aria-pressed", String(!draft));
    el("#draft").setAttribute("aria-pressed", String(draft));
  }
  switchMode(false);
  el("#study").onclick = () => switchMode(false);
  el("#draft").onclick = () => switchMode(true);
  function start() {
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
  function move(now: number) {
    const dt = Math.max(0, now - movedAt) / 1000;
    movedAt = now;
    if (
      walker.moving ||
      ["KeyW", "KeyS", "KeyA", "KeyD"].some((k) => keys.has(k))
    ) {
      walker.move(camera.position, camera.rotation.y, keys, draft, dt);
      dirty = true;
      activeUntil = now + 180;
    }
  }
  onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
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
    keys.add(e.code);
    if (e.code === "Space") {
      e.preventDefault();
      walker.jump();
    }
    if (e.code === "KeyR") bookmark(0);
    if (["Digit1", "Digit2", "Digit3"].includes(e.code))
      bookmark(Number(e.code.slice(-1)) - 1);
    if (e.code === "KeyM") switchMode(!draft);
    if (draft && e.code === "Enter") {
      e.preventDefault();
      start();
    }
    if (draft && ["KeyF", "KeyJ"].includes(e.code))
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
    else if (draft) sounds.unlock();
  };
  el("p").remove();
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  let slow = Boolean(
    info &&
    /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)),
  );
  let stalls = 0,
    previous = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now(),
      dt = Math.max(0, (now - previous) / 1000);
    previous = now;
    if (document.hidden) return;
    advance(now);
    if (!draft && dt > 0.09 && ++stalls >= 4) slow = true;
    move(now);
    const active = now < activeUntil || now < lookingUntil;
    const ratio = slow && active ? Math.min(1, 420 / innerWidth) : 1;
    if (renderer.getPixelRatio() !== ratio) {
      renderer.setPixelRatio(ratio);
      dirty = true;
    }
    // Retain still views on software rasterizers. Otherwise the water alone
    // can queue seconds of WebGL work in front of the next input.
    if (!dirty && (draft || slow)) return;
    dirty = false;
    update(draft, now / 1000);
    updateBeds(walker.beds);
    const hideHint = bedAt(camera.position.x, camera.position.z) < 0;
    if (bounce.hidden !== hideHint) bounce.hidden = hideHint;
    if (!hideHint) {
      const hint = walker.canPump
        ? "Tap Space now to keep bouncing"
        : bounceHint;
      if (bounce.textContent !== hint) bounce.textContent = hint;
    }
    render(scene, camera, ratio < 1);
    strip.project(camera, draft);
    strip.draw(game.frame);
    canvas.dataset.pose = JSON.stringify([
      ...camera.position.toArray(),
      ...camera.quaternion.toArray(),
    ]);
  });
}
init().catch((err) => {
  el("p").textContent = "Scene unavailable. Reload to retry.";
  console.error(err);
});
