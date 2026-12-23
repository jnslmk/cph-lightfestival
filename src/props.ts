import * as T from "three";
import { batch, texture } from "./quay";
import type { Part } from "./seats";
import { board, timber } from "./timber";

// Loose furniture around the trailer in gallery 01, 07 and 11: pallets under
// the floor, beer tables by the quay, a covered crate and a fold-out step.
export function props() {
  const group = new T.Group();
  let seed = 1609;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wood = timber();
  const steel = new T.MeshStandardMaterial({
    color: 0x7d8085,
    roughness: 0.42,
    metalness: 0.6,
  });
  const legs = new T.MeshStandardMaterial({ color: 0x23272a, roughness: 0.5 });
  const weave = texture(256, 256, (g) => {
    g.fillStyle = "#777d52";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const v = rand();
      g.fillStyle = v > 0.5 ? "#959a6a55" : "#3a412b55";
      g.fillRect(rand() * 256, rand() * 256, 1 + v * 4, 1 + rand() * 3);
    }
  });
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  const cloth = new T.MeshStandardMaterial({
    map: weave,
    roughness: 0.96,
    side: T.DoubleSide,
  });
  function plank(at: Part["at"], size: Part["size"], parent: T.Group) {
    const mesh = new T.Mesh(board({ kind: "board", at, size }, rand), wood);
    mesh.position.set(...at);
    parent.add(mesh);
  }
  function bar(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material,
    parent: T.Group = group,
    tilt = 0,
  ) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.rotation.x = tilt;
    parent.add(mesh);
  }
  [0, 1].forEach((level) => {
    const pallet = new T.Group();
    const y = level * 0.146;
    for (let i = 0; i < 5; i++)
      plank([0, y + 0.132, (i - 2) * 0.17], [1.2, 0.022, 0.12], pallet);
    for (const z of [-0.34, 0, 0.34]) {
      plank([0, y + 0.011, z], [1.2, 0.022, 0.1], pallet);
      for (const x of [-0.53, 0, 0.53])
        plank([x, y + 0.071, z], [0.14, 0.096, 0.098], pallet);
    }
    pallet.position.set(-2.1 + level * 0.05, 0, 0.86);
    pallet.rotation.y = 0.05 - level * 0.13;
    group.add(pallet);
  });
  // Folding tables with crossed steel legs.
  const set = new T.Group();
  function trestle(x: number, height: number, width: number, boards: number) {
    const w = width / boards;
    for (let i = 0; i < boards; i++)
      plank(
        [x + (i - (boards - 1) / 2) * w, height, 0],
        [w - 0.008, 0.028, 2.2],
        set,
      );
    for (const z of [-0.78, 0.78]) {
      bar(x, height - 0.032, z, width - 0.06, 0.03, 0.03, legs, set);
      for (const s of [-1, 1])
        bar(
          x + s * (width / 2 - 0.05),
          height / 2 - 0.02,
          z,
          0.026,
          height - 0.04,
          0.026,
          legs,
          set,
        );
      bar(x, height * 0.3, z, width - 0.1, 0.02, 0.02, legs, set);
      const reach = height * 0.62;
      bar(
        x,
        height * 0.66,
        z - Math.sign(z) * 0.2,
        0.02,
        reach,
        0.02,
        legs,
        set,
        Math.sign(z) * 0.72,
      );
    }
  }
  trestle(0, 0.76, 0.5, 3);
  trestle(-0.62, 0.46, 0.25, 2);
  trestle(0.62, 0.46, 0.25, 2);
  set.position.set(-8.3, 0, -2.8);
  set.rotation.y = 1.42;
  group.add(set);
  // Step at the service door with a punched tread.
  for (const [x, y, depth] of [
    [-5.24, 0.55, 0.36],
    [-5.42, 0.29, 0.28],
  ]) {
    bar(x, y, 0, depth, 0.035, 1, steel);
    for (let i = -7; i <= 7; i++)
      bar(x, y + 0.021, i * 0.064, depth - 0.05, 0.008, 0.02, legs);
    for (const z of [-0.49, 0.49]) bar(x, y / 2, z, 0.035, y, 0.035, steel);
  }
  // Lamp clusters with red reflectors at both corners of the chassis.
  const reflector = new T.MeshBasicMaterial({ color: 0xa82a1c });
  for (const z of [-0.98, 0.98]) {
    bar(5.045, 0.525, z, 0.05, 0.13, 0.3, legs);
    bar(5.072, 0.525, z * 1.06, 0.012, 0.085, 0.11, reflector);
  }
  // A tarpaulin over stacked crates. One sheet sags over the top, folds down
  // the sides and hangs lowest at the corners.
  const drape = new T.CylinderGeometry(0.001, 1, 1, 80, 20, true);
  const pos = drape.attributes.position;
  const uv = drape.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const a = uv.getX(i) * Math.PI * 2;
    // Distance from the middle of the sheet to its hem, in metres.
    const run = (1 - uv.getY(i)) * 1.32;
    const corner = Math.abs(Math.sin(2 * a)) ** 3;
    const square =
      Math.min(
        1.34,
        1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
      ) * 0.46;
    const fall = Math.max(0, run - square);
    const fold = Math.sin(a * 9 + 0.8) + 0.6 * Math.sin(a * 17 + 2.1);
    const r =
      Math.min(run, square) +
      fall * (0.13 + 0.075 * fold * Math.min(1, fall * 3));
    const lumps =
      0.022 * Math.sin(r * 9 * Math.cos(a) + 1) +
      0.018 * Math.sin(r * 13 * Math.sin(a));
    const hem = fall * (0.86 - 0.12 * corner + 0.05 * Math.sin(a * 3 + 0.4));
    const x = r * Math.cos(a) * 1.18,
      z = r * Math.sin(a) * 0.9;
    const edge = Math.max(0, 1 - Math.abs(run - square) / 0.07) * 0.02;
    pos.setXYZ(i, x, Math.max(0.03, 0.86 + lumps - edge - hem), z);
    uv.setXY(i, r * Math.cos(a) + fall * Math.cos(a), (r + fall) * Math.sin(a));
  }
  drape.computeVertexNormals();
  const cover = new T.Group();
  cover.add(new T.Mesh(drape, cloth));
  // The pallet and crate foot show below the hem.
  for (const z of [-0.33, 0, 0.33])
    plank([0, 0.05, z], [1.02, 0.1, 0.09], cover);
  for (let i = -3; i <= 3; i++)
    plank([i * 0.155, 0.12, 0], [0.13, 0.03, 0.8], cover);
  bar(0, 0.46, 0, 0.98, 0.62, 0.72, legs, cover);
  cover.position.set(-7.15, 0, -0.98);
  cover.rotation.y = 0.12;
  group.add(cover);
  batch(group);
  return group;
}
