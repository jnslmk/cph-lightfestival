import * as T from "three";
import { tubeLength } from "./fixtures";
import { batch } from "./quay";

// "Knocked": the 2025 tubes draw the edges of the container itself, slightly
// enlarged and tilted, as if a hard hit had knocked its outline loose. Metres.
export type Point = [number, number, number];
export type Rod = { a: Point; b: Point; cells: number };

// One WS2811 address drives 100 mm, so a 0.62 m tube carries six.
export const cells = 6;
export const body = { x: 5, low: 0.6, high: 3.3, z: 1.219 };
const tilt = 0.068;
// Half length, half height and half depth. The tyres stand 15 cm proud of the
// wall, which sets the depth.
const half = { x: 5.2, y: 1.4, z: 1.42 };
const lift = 2.03;
// Kept clear for the glazed entrance with its stairs and for the service door.
const entrance = 1.9,
  service = 0.66;

export function corner(x: number, y: number, z: number): Point {
  return [
    x * Math.cos(tilt) - y * Math.sin(tilt),
    lift + x * Math.sin(tilt) + y * Math.cos(tilt),
    z,
  ];
}
type Run = { a: Point; b: Point; tubes: number };
// Straight runs of tubes, each evenly spaced.
export function runs(): Run[] {
  const list: Run[] = [];
  const run = (a: Point, b: Point, tubes: number) =>
    list.push({ a: corner(...a), b: corner(...b), tubes });
  const { x, y, z } = half;
  run([-x, y, z], [x, y, z], 15);
  run([-x, -y, z], [x, -y, z], 15);
  run([-x, y, -z], [x, y, -z], 15);
  run([-x, -y, -z], [-entrance, -y, -z], 5);
  run([entrance, -y, -z], [x, -y, -z], 5);
  for (const s of [-1, 1])
    for (const d of [-1, 1]) run([s * x, -y, d * z], [s * x, y, d * z], 4);
  run([-x, y, -z], [-x, y, z], 4);
  run([x, y, -z], [x, y, z], 4);
  run([x, -y, -z], [x, -y, z], 4);
  run([-x, -y, -z], [-x, -y, -service], 1);
  run([-x, -y, service], [-x, -y, z], 1);
  return list;
}
const between = (a: Point, b: Point, t: number) =>
  a.map((v, i) => v + (b[i] - v) * t) as Point;
export const span = (a: Point, b: Point) =>
  Math.hypot(...a.map((v, i) => b[i] - v));
export function rods(): Rod[] {
  return runs().flatMap(({ a, b, tubes }) => {
    const share = tubeLength / span(a, b) / 2;
    return Array.from({ length: tubes }, (_, i) => {
      const t = (i + 0.5) / tubes;
      return {
        a: between(a, b, t - share),
        b: between(a, b, t + share),
        cells,
      };
    });
  });
}
// Where the lit cells sit, in the order the controller sends them.
export function addresses(list: Rod[]): Point[] {
  return list.flatMap(({ a, b, cells }) =>
    Array.from({ length: cells }, (_, k) => between(a, b, (k + 0.5) / cells)),
  );
}

// A slim rail behind each run, held off the container by short brackets.
export function frame() {
  const group = new T.Group();
  const steel = new T.MeshStandardMaterial({
    color: 0x1b1a1f,
    roughness: 0.45,
    metalness: 0.5,
  });
  // Unlit opal. The baked light ends too close to the tubes to be right for it.
  const opal = new T.MeshStandardMaterial({ color: 0x2c2d36, roughness: 0.3 });
  opal.userData.baked = true;
  const up = new T.Vector3(0, 1, 0);
  function rod(p: T.Vector3, q: T.Vector3, r: number, m: T.Material, n = 8) {
    const mesh = new T.Mesh(
      new T.CylinderGeometry(r, r, p.distanceTo(q), n, 1),
      m,
    );
    mesh.position.copy(p).lerp(q, 0.5);
    mesh.quaternion.setFromUnitVectors(up, q.clone().sub(p).normalize());
    group.add(mesh);
  }
  const nearest = (p: T.Vector3) =>
    new T.Vector3(
      T.MathUtils.clamp(p.x, -body.x, body.x),
      T.MathUtils.clamp(p.y, body.low + 0.04, body.high),
      T.MathUtils.clamp(p.z, -body.z, body.z),
    );
  for (const { a, b, tubes } of runs()) {
    const [p, q] = [new T.Vector3(...a), new T.Vector3(...b)];
    const middle = p.clone().lerp(q, 0.5);
    const inward = nearest(middle).sub(middle).normalize();
    const back = inward.multiplyScalar(0.036);
    rod(p.clone().add(back), q.clone().add(back), 0.011, steel);
    const holds = tubes > 9 ? [0.08, 0.36, 0.64, 0.92] : [0.2, 0.8];
    for (const t of tubes > 1 ? holds : [0.3]) {
      const at = p.clone().lerp(q, t).add(back);
      rod(at, nearest(at), 0.009, steel, 6);
    }
  }
  for (const { a, b } of rods()) {
    const [p, q] = [new T.Vector3(...a), new T.Vector3(...b)];
    const along = q.clone().sub(p).normalize().multiplyScalar(0.014);
    rod(p, q, 0.018, opal);
    rod(p, p.clone().sub(along), 0.021, steel);
    rod(q, q.clone().add(along), 0.021, steel);
  }
  batch(group);
  return group;
}
