import { baseballCap, waves } from "./hair";
import * as T from "three";
import { oval, part, surface, tube, type Point } from "./figure";
import { sculpt } from "./sculpt";

function glasses(head: T.Group, silver: T.Material) {
  const glass = new T.MeshStandardMaterial({
    color: 0x203c83,
    emissive: 0x060b25,
    roughness: 0.13,
    metalness: 0.4,
    transparent: true,
    opacity: 0.83,
    side: T.DoubleSide,
  });
  // Convex lenses with a shallower upper curve. Use the same perimeter for
  // the wire frame so the lens stays seated at oblique viewing angles.
  for (const s of [-1, 1]) {
    const lens = new T.Group();
    head.add(lens);
    lens.position.set(s * 37, -2, 99);
    lens.rotation.y = s * 0.27;
    const point = (u: number, r: number): Point => {
      const a = u * 2 * Math.PI;
      const h = Math.sin(a);
      return [
        27.2 * r * Math.cos(a) * (1 + 0.09 * h),
        r * (22.6 * h - 3 * h * h),
        4.5 * (1 - r * r),
      ];
    };
    part(
      lens,
      glass,
      surface(40, 6, (u, v) => [...point(u, 1 - v), u, v]),
      [0, 0, 0],
    );
    const rim = Array.from({ length: 33 }, (_, i) => point(i / 32, 1));
    tube(lens, silver, 0.78, ...rim);
    oval(lens, silver, [s * 27.2, 3, 0], 2.7, 1.9, 1.6);
    tube(
      head,
      silver,
      1.15,
      [s * 63.5, 1, 91],
      [s * 76, 2, 79],
      [s * 82, 6, 12],
      [s * 81, -6, -14],
    );
  }
  tube(head, silver, 1.2, [-11, 1, 106], [0, 6, 110], [11, 1, 106]);
}

export function portrait(
  body: T.Group,
  cap: boolean,
  face: T.Material,
  skin: T.Material,
  silver: T.Material,
) {
  const head = new T.Group();
  head.position.set(cap ? -0.015 : 0.01, 1.72, 0.026);
  head.scale.setScalar(0.001);
  head.rotation.set(
    cap ? -0.325 : -0.258,
    cap ? -1.175 : 0.76,
    cap ? -0.125 : 0.055,
    "YXZ",
  );
  body.add(head);
  sculpt(head, cap, face);
  const recess = new T.MeshStandardMaterial({ color: 0xae6250 });
  for (const s of [-1, 1]) {
    const ear = new T.Group();
    head.add(ear);
    ear.position.set(s * (cap ? 79 : 75), -23, 1);
    ear.rotation.z = -s * 0.18;
    ear.rotation.y = s * 0.93;
    oval(ear, skin, [0, 0, 0], 15, 29, 8);
    oval(ear, recess, [0, 2, 6], 10.7, 20, 2.4);
    // Outer helix rolls into the concha. The antihelix forks near the top.
    tube(
      ear,
      skin,
      2.75,
      [s * 2, -18, 5],
      [s * 10, 0, 7],
      [s * 9, 17, 7],
      [0, 24, 6],
      [-s * 9, 16, 6],
      [-s * 8, 8, 7],
      [-s * 3, 5, 8],
    );
    tube(
      ear,
      skin,
      1.8,
      [0, -12, 8],
      [s * 5, 0, 9],
      [s * 3, 8, 9],
      [-s * 3, 15, 8],
    );
    tube(ear, skin, 1.3, [s * 4, 5, 9], [s * 6, 10, 9], [s * 6, 14, 8]);
    oval(ear, skin, [-s * 7, -4, 8], 3.2, 5.6, 3.4);
    if (cap && s === 1) {
      part(
        ear,
        silver,
        new T.TorusGeometry(5.5, 1.05, 8, 24),
        [0, -27, 4],
      ).rotation.y = -0.4;
    }
  }
  if (cap) {
    baseballCap(head);
    glasses(head, silver);
  } else waves(head);
}
