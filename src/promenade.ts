import * as T from "three";
import { batch, texture } from "./quay";
import { benches, parts } from "./seats";
import { board, timber } from "./timber";
import { halfLength, halfWidth, rowZ, wells } from "./trampoline";

function seating(parent: T.Group) {
  let seed = 7321;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wood = timber();
  const core = new T.MeshStandardMaterial({ color: 0x17110d, roughness: 1 });
  for (const bench of benches) {
    const group = new T.Group();
    group.position.set(bench.x, 0, bench.z);
    group.rotation.y = bench.yaw;
    for (const part of parts(bench)) {
      const mesh =
        part.kind === "core"
          ? new T.Mesh(new T.BoxGeometry(...part.size), core)
          : new T.Mesh(board(part, rand), wood);
      mesh.position.set(...part.at);
      group.add(mesh);
    }
    parent.add(group);
  }
}
export function promenade(scene: T.Scene, historical: T.Group) {
  const furniture = new T.Group();
  const iron = new T.MeshStandardMaterial({ color: 0x282028, roughness: 0.7 });
  const buoy = new T.MeshStandardMaterial({ color: 0x8a4a22, roughness: 0.6 });
  const rim = new T.MeshStandardMaterial({
    color: 0x685756,
    roughness: 0.42,
    metalness: 0.28,
  });
  function bar(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material,
  ) {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    furniture.add(o);
    return o;
  }
  const lining = new T.MeshBasicMaterial({ color: 0x190f1a });
  for (const x of wells) {
    for (const i of [-1, 1]) {
      bar(
        x + i * (halfWidth + 0.07),
        0.009,
        rowZ,
        0.14,
        0.018,
        2 * halfLength + 0.28,
        rim,
      );
      bar(
        x,
        0.009,
        rowZ + i * (halfLength + 0.07),
        2 * halfWidth,
        0.018,
        0.14,
        rim,
      );
      bar(
        x + i * (halfWidth + 0.05),
        -0.07,
        rowZ,
        0.1,
        0.14,
        2 * halfLength,
        lining,
      );
      bar(
        x,
        -0.07,
        rowZ + i * (halfLength + 0.05),
        2 * halfWidth,
        0.14,
        0.1,
        lining,
      );
      for (let j = -1; j < 2; j++)
        bar(x + i * 0.84, 0.02, rowZ + j * 0.92, 0.028, 0.009, 0.028, iron);
    }
  }
  seating(furniture);
  // Harbour ferry and moorings beyond the quay.
  const hull = new T.MeshBasicMaterial({ color: 0x5b3931 });
  const cabin = new T.MeshBasicMaterial({ color: 0x7d7771 });
  const light = new T.MeshBasicMaterial({ color: new T.Color(4, 3.2, 2.3) });
  bar(-66, 0.48, -8.6, 3.9, 0.94, 11, hull);
  bar(-66, 1.34, -8.6, 3.6, 0.89, 9.3, cabin);
  bar(-66, 1.92, -8.6, 3.95, 0.15, 9.7, iron);
  for (let i = -5; i <= 5; i++) {
    bar(-64.18, 1.43, -8.6 + i * 0.8, 0.06, 0.52, 0.67, iron);
    bar(-64.12, 1.62, -8.6 + i * 0.8, 0.055, 0.12, 0.58, light);
  }
  for (let i = 0; i < 5; i++) {
    bar(-21 - i * 2.7, 0.45, -2.3, 0.25, 0.96, 0.25, iron);
    bar(-21 - i * 2.7, 0.97, -2.3, 0.29, 0.12, 0.29, cabin);
  }
  for (let i = 0; i < 6; i++) {
    bar(-64.03, 1.93, -10.7 + i * 0.89, 0.13, 0.087, 0.73, light);
    bar(-65.9, 2.4, -9.8 + i * 0.51, 1.73, 0.65, 0.49, cabin);
  }
  for (let i = -9; i <= 9; i++) {
    bar(-64.1, 2.17, -8.6 + i * 0.5, 0.06, 0.46, 0.035, iron);
    bar(-64.11, 0.84, -8.6 + i * 0.52, 0.08, 0.048, 0.5, i % 3 ? cabin : light);
  }
  bar(-64.1, 2.4, -8.6, 0.06, 0.055, 9.3, cabin);
  bar(-66, 2.98, -8, 0.055, 2.7, 0.055, iron);
  bar(-66, 4.35, -8, 0.14, 0.12, 0.14, light);
  for (const z of [-3.8, -1.7, 1.85, 3.82]) {
    bar(-13, 0.76, z, 0.27, 1.5, 0.27, iron);
    bar(-13, 1.51, z, 0.36, 0.15, 0.36, rim);
  }
  bar(-13, 1, 1, 0.1, 0.08, 6.2, iron);
  bar(-13, 0.42, 1, 0.1, 0.05, 6.2, iron);
  const ring = new T.Mesh(new T.TorusGeometry(0.38, 0.095, 14, 48), buoy);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(-12.78, 1, 1.86);
  furniture.add(ring);
  batch(furniture);
  scene.add(furniture);
  const sign = new T.Group();
  const poster = texture(768, 320, (g) => {
    g.fillStyle = "#cec52d";
    g.fillRect(0, 0, 768, 320);
    g.fillStyle = "#5e441e";
    g.font = "bold 131px sans-serif";
    g.fillText("SPARKS", 14, 145);
    g.font = "italic 114px Georgia";
    g.fillText("will fly", 202, 250);
    g.font = "bold 22px sans-serif";
    g.fillText("GNIST   /   COPENHAGEN LIGHT FESTIVAL", 30, 302);
  });
  const flag = new T.Mesh(
    new T.BoxGeometry(0.045, 1.24, 2.76),
    new T.MeshBasicMaterial({ map: poster, color: 0xb8a588 }),
  );
  flag.position.y = 1.02;
  sign.add(flag);
  for (let i = 0; i <= 12; i++) {
    const post = new T.Mesh(
      new T.BoxGeometry(0.04, i % 12 ? 0.42 : 1.75, 0.026),
      iron,
    );
    post.position.set(0, i % 12 ? 0.21 : 0.875, (i - 6) * 0.23);
    sign.add(post);
  }
  for (const y of [0.08, 0.32, 1.67]) {
    const rail = new T.Mesh(new T.BoxGeometry(0.05, 0.037, 2.82), iron);
    rail.position.y = y;
    sign.add(rail);
  }
  sign.position.set(-7.74, 0, 1.07);
  historical.add(sign);
}
