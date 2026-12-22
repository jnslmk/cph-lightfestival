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
const game = new Pong();
const keys = new Set<string>();
let view = 0,
  draft = false;
function resize() {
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
  camera.rotation.y -= e.movementX * 0.003;
  camera.rotation.x = T.MathUtils.clamp(
    camera.rotation.x - e.movementY * 0.003,
    -1.5,
    1.5,
  );
};
function walk(dt: number) {
  const axis = (a: string, b: string) =>
    Number(keys.has(a)) - Number(keys.has(b));
  const v = new T.Vector3(axis("KeyD", "KeyA"), 0, axis("KeyS", "KeyW"))
    .normalize()
    .multiplyScalar(3 * dt)
    .applyAxisAngle(new T.Vector3(0, 1, 0), camera.rotation.y);
  const p = camera.position;
  const blocked = (x: number, z: number) =>
    Math.abs(x) > 19 ||
    z < -6.8 ||
    z > 16 ||
    (!draft &&
      Math.hypot(x + 2.39, z - 2.13) <
        Math.min(0.43, Math.hypot(p.x + 2.39, p.z - 2.13))) ||
    (x > -11.9 && x < -7.3 && z > -0.54 && z < 2.77) ||
    (x > -12 && x < -6.5 && z > 2.67 && z < 6.8) ||
    (Math.abs(x) < 5.43 && Math.abs(z) < 1.76) ||
    (x > -0.28 && x < 1.92 && z < 0 && z > -3);
  if (!blocked(p.x + v.x, p.z)) p.x += v.x;
  if (!blocked(p.x, p.z + v.z)) p.z += v.z;
}
async function init() {
  const shell = (
    await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + "trailer.glb")
  ).scene;
  scene.add(shell);
  const { history, proposal, update } = site(scene, shell, game, line);
  function switchMode(value: boolean) {
    draft = value;
    history.visible = !draft;
    proposal.visible = draft;
    el("section").hidden = !draft;
    el("#study").setAttribute("aria-pressed", String(!draft));
    el("#draft").setAttribute("aria-pressed", String(draft));
  }
  switchMode(false);
  el("#study").onclick = () => switchMode(false);
  el("#draft").onclick = () => switchMode(true);
  el("#play").onclick = () => game.start();
  el("#left").onpointerdown = () => game.press(0);
  el("#right").onpointerdown = () => game.press(1);
  onkeydown = (e) => {
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === "KeyR") bookmark(0);
    if (["Digit1", "Digit2", "Digit3"].includes(e.code))
      bookmark(Number(e.code.slice(-1)) - 1);
    if (e.code === "KeyM") switchMode(!draft);
    if (draft && e.code === "Enter") {
      e.preventDefault();
      game.start();
    }
    if (draft && ["KeyF", "KeyJ"].includes(e.code))
      game.press(Number(e.code === "KeyJ"));
  };
  onkeyup = (e) => keys.delete(e.code);
  onblur = () => keys.clear();
  el("p").remove();
  let stalls = 0,
    slow = false,
    last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    // Reduce fill cost during interaction on slow devices. Restore full detail at rest.
    if (dt > 0.09 && ++stalls >= 4) slow = true;
    const active =
      keys.size > 0 || document.pointerLockElement || (draft && game.playing);
    const ratio = slow && active ? Math.min(1, 640 / innerWidth) : 1;
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    for (let left = Math.min(dt, 0.5); left > 0; left -= 0.05)
      walk(Math.min(left, 0.05));
    if (draft) {
      game.tick(dt);
      const [a, b] = game.points;
      el("#play").textContent = game.playing
        ? "Restart"
        : game.time
          ? "Start 60 s"
          : "Play again";
      el("output").textContent = game.playing
        ? a + " — " + b + " / " + Math.ceil(game.time) + " s"
        : game.time
          ? "Return at your colour"
          : a +
            " — " +
            b +
            " / " +
            (a === b ? "Draw" : a > b ? "F wins" : "J wins");
    }
    update(draft, now / 1000);
    render(scene, camera);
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
