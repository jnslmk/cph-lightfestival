import { festivalDuo } from "./duo";
import { baker, lightUniforms, receive } from "./bake";
import { chassis } from "./chassis";
import { facade } from "./facade";
import { samples, type Light } from "./fixtures";
import { line } from "./game";
import { promenade } from "./promenade";
import { props } from "./props";
import { batch, quay, texture } from "./quay";
import { pavingShadows } from "./shadows";
import { visitor } from "./visitor";
import * as T from "three";

const basic = (c: T.ColorRepresentation) =>
  new T.MeshBasicMaterial({ color: c });
function box(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  m: T.Material,
) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function panel(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  m: T.Material,
) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), m);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
const halo = texture(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [
    [0, 1],
    [0.12, 0.65],
    [0.38, 0.21],
    [0.7, 0.06],
    [1, 0],
  ])
    r.addColorStop(t, "rgba(255,255,255," + a + ")");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});
function glow(c: T.ColorRepresentation, opacity: number) {
  return new T.MeshBasicMaterial({
    color: c,
    map: halo,
    transparent: true,
    opacity,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
}

// Lamps along the street stand in both studies.
function streetLamps(): Light[] {
  return [-3, -2, -1, 0, 1, 2].map((i) => ({
    at: [i * 9 + 2, 4.45, 17],
    color: new T.Color(1, 0.56, 0.24).multiplyScalar(7),
  }));
}
export function site(
  scene: T.Scene,
  shell: T.Group,
  config: typeof line,
  renderer: T.WebGLRenderer,
) {
  const history = new T.Group(),
    proposal = new T.Group();
  scene.add(history, proposal);
  const person = visitor();
  const duo = festivalDuo();
  const fill = new T.PointLight(0xffdfc4, 5.15, 4.3);
  fill.position.set(3.77, 2.82, 4.9);
  scene.add(duo, fill);
  const shadows = pavingShadows(shell, person, duo);
  batch(shell);
  chassis(shell);
  promenade(scene, history);
  scene.add(props());
  history.add(person);

  const bake = baker(renderer);
  const tubes = samples(4);
  const reach = config.span / 2 + 0.34;
  const beams: Light[] = [-1, 1].flatMap((s) =>
    [-0.18, -0.06, 0.06, 0.18].map((y): Light => ({
      at: [s * reach, 1.42 + y, 1.45],
      color: new T.Color(s < 0 ? 0xff00ff : 0x00c8ff).multiplyScalar(0.8),
    })),
  );
  const studies = [
    bake.lighting([...tubes, ...streetLamps()]),
    bake.lighting([...beams, ...streetLamps()]),
  ];
  const { walls, lamps, mode } = facade(bake, tubes, beams);
  bake.dispose();
  scene.add(walls);
  const u = quay(scene, shadows);
  const black = new T.MeshStandardMaterial({
    color: 0x1d1922,
    roughness: 0.36,
    metalness: 0.55,
  });
  const sign = texture(1536, 288, (g) => {
    g.scale(3, 3);
    g.font = "bold 64px Georgia";
    g.fillStyle = "#ff459f";
    g.fillText("SPARKS", 4, 74);
    g.fillStyle = "#ffcf58";
    g.font = "italic 64px Georgia";
    g.fillText("will fly", 296, 74);
  });
  panel(
    history,
    0,
    3.67,
    -2.62,
    2,
    0.375,
    new T.MeshBasicMaterial({
      map: sign,
      transparent: true,
      side: T.DoubleSide,
    }),
  ).rotation.y = Math.PI;
  history.add(lamps);
  // Recessed opal channel. Its emitting face is drawn by beam.ts.
  box(
    proposal,
    0,
    config.height,
    1.253,
    config.span + 0.024,
    0.022,
    0.042,
    black,
  );
  box(
    proposal,
    0,
    config.height,
    1.275,
    config.span,
    config.width,
    0.006,
    basic(0x606574),
  );
  for (const s of [-1, 1]) {
    const c = s < 0 ? 0xff00ff : 0x00c8ff,
      x = s * (config.span / 2 + 0.34);
    box(proposal, x, 1.42, 1.34, 0.068, 0.58, 0.19, black);
    box(
      proposal,
      x,
      1.42,
      1.44,
      0.012,
      0.49,
      0.02,
      basic(new T.Color(c).multiplyScalar(2.4)),
    );
    panel(proposal, x, 1.42, 1.47, 0.45, 1.1, glow(c, 0.36));
  }
  scene.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
      receive(o.material);
  });
  function update(draft: boolean, seconds: number) {
    const study = studies[Number(draft)];
    u.ground.value = study.ground;
    lightUniforms.bakedLight.value = study.volume;
    lightUniforms.bakedHeading.value = study.heading;
    u.mode.value = mode.value = Number(draft);
    u.clock.value = seconds;
  }
  return {
    history,
    duo,
    proposal,
    updateBeds: u.updateBeds,
    update,
    noise: u.noiseMap.value,
  };
}
