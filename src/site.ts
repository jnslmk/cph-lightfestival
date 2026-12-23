import { festivalDuo } from "./duo";
import { baker, lightUniforms, receive } from "./bake";
import { chassis } from "./chassis";
import { facade } from "./facade";
import { samples, type Light } from "./fixtures";
import { line } from "./game";
import { frame, rods } from "./outline";
import { duoShift } from "./motion";
import { promenade } from "./promenade";
import { props } from "./props";
import { batch, quay, texture } from "./quay";
import { pavingShadows } from "./shadows";
import { stands } from "./stand";
import { visitor } from "./visitor";
import * as T from "three";

export const modes = ["pong", "knocked", "study"] as const;
export type Mode = (typeof modes)[number];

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
  renderer: T.WebGLRenderer,
) {
  const history = new T.Group(),
    proposal = new T.Group(),
    sculpture = frame();
  scene.add(history, proposal, sculpture);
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
  // A soft neutral fill keeps the wall and the stands readable. People and props
  // take the mean light of the outline from the same bake. Its moving light on the
  // wall and the paving comes from wash.ts.
  const fills: Light[] = [-1, 1].map((s) => ({
    at: [s * 3.4, 4.6, 7.4],
    color: new T.Color(1, 0.86, 0.72).multiplyScalar(2.4),
  }));
  const outline: Light[] = rods().map(({ a, b }) => ({
    at: a.map((v, i) => (v + b[i]) / 2) as Light["at"],
    color: new T.Color(1, 0.7, 0.45).multiplyScalar(0.05),
  }));
  const street = streetLamps();
  const studies = {
    study: bake.lighting([...tubes, ...street]),
    pong: bake.lighting([...fills, ...street]),
    knocked: bake.lighting([...fills, ...outline, ...street]),
  };
  const { walls, lamps, mode, front } = facade(bake, tubes, fills);
  bake.dispose();
  scene.add(walls);
  const u = quay(scene, shadows);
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
  // The slim channel of the line. Its emitting face is drawn by beam.ts.
  const channel = (z: number, h: number, d: number, m: T.Material) => {
    const mesh = new T.Mesh(new T.BoxGeometry(line.span + d / 2, h, d), m);
    mesh.position.set(0, line.height, z);
    proposal.add(mesh);
  };
  channel(
    1.253,
    0.022,
    0.042,
    new T.MeshStandardMaterial({
      color: 0x1d1922,
      roughness: 0.36,
      metalness: 0.55,
    }),
  );
  channel(
    1.275,
    line.width,
    0.006,
    new T.MeshBasicMaterial({ color: 0x606574 }),
  );
  proposal.add(stands());
  scene.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
      receive(o.material);
  });
  const home = [duo.position.x, fill.position.x];
  function update(installation: Mode, seconds: number) {
    history.visible = installation === "study";
    proposal.visible = !history.visible;
    sculpture.visible = installation === "knocked";
    // The festival pair steps aside, out of the right-hand player's view.
    duo.position.x = home[0] + (proposal.visible ? duoShift : 0);
    fill.position.x = home[1] + (proposal.visible ? duoShift : 0);
    const study = studies[installation];
    u.ground.value = study.ground;
    lightUniforms.bakedLight.value = study.volume;
    lightUniforms.bakedHeading.value = study.heading;
    u.mode.value = mode.value = Number(proposal.visible);
    u.clock.value = seconds;
  }
  return {
    duo,
    updateBeds: u.updateBeds,
    update,
    noise: u.noiseMap.value,
    paint: front,
  };
}
