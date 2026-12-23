import * as T from "three";
import { part, surface, type Point } from "./figure";

// Sections in mm from chin to crown: elevation, half-width, front and rear.
const sections = [
  [-119, 0, 60, 60],
  [-116, 22, 79, 39],
  [-107, 38, 89, 11],
  [-94, 51, 91, -13],
  [-81, 60, 88, -35],
  [-70, 64, 91, -50],
  [-58, 67, 93, -65],
  [-45, 70, 91, -83],
  [-29, 73, 90, -97],
  [-14, 75, 90, -104],
  [0, 76, 88, -108],
  [14, 77, 91, -110],
  [34, 78, 89, -110],
  [56, 75, 82, -105],
  [76, 68, 71, -94],
  [94, 54, 52, -78],
  [108, 33, 26, -55],
  [115, 0, -13, -13],
];

const { smoothstep, lerp } = T.MathUtils;
const bell = (n: number) => Math.exp(-n * n);
function section(y: number, cap: boolean) {
  const i = Math.max(
    1,
    sections.findIndex((r) => r[0] >= y),
  );
  const lo = sections[i - 1],
    hi = sections[i],
    t = (y - lo[0]) / (hi[0] - lo[0]);
  // Cubic interpolation keeps light from breaking at the cheek and jaw rings.
  const prev = sections[Math.max(0, i - 2)];
  const next = sections[Math.min(sections.length - 1, i + 1)];
  const profile = (axis: number) => {
    const slopeIn = (hi[axis] - prev[axis]) / (hi[0] - prev[0]);
    const slopeOut = (next[axis] - lo[axis]) / (next[0] - lo[0]);
    return (
      lerp(lo[axis], hi[axis], t * t * (3 - 2 * t)) +
      (hi[0] - lo[0]) * t * (1 - t) * ((1 - t) * slopeIn - t * slopeOut)
    );
  };
  const width = profile(1) * (cap ? 1.04 + 0.075 * bell((y + 79) / 30) : 0.98);
  return [width, profile(2), profile(3)];
}

// The same relief function places the orbital rims, lips and hair against
// the skin when the jaw or expression changes.
function relief(x: number, y: number, cap: boolean) {
  const d = Math.abs(x);
  const mound = (cx: number, cy: number, rx: number, ry: number) =>
    bell((d - cx) / rx) * bell((y - cy) / ry);
  const nose =
    (cap ? 20 : 16.8) * mound(0, -22, cap ? 11.6 : 10.1, 28) +
    (cap ? 16.4 : 14.5) * mound(0, -36, cap ? 12.8 : 11.2, 10.6) +
    (cap ? 11.3 : 10) * mound(14, -37, 6.8, 6.4) -
    5 * mound(10, -43, 4.5, 3.5) -
    1.9 * mound(20, -39, 2.8, 6) +
    1.15 * mound(4, -51, 2, 6);
  const eye =
    -6.5 * mound(32, 0, 20, 10) +
    6 * mound(30, 14, 24, 8) +
    2.5 * mound(34, -8, 15, 3.8) -
    1.35 * mound(30, -12, 14, 2.5) -
    2 * mound(58, 7, 12, 15);
  const cheek =
    (cap ? 20 : 19.8) * mound(43, -17, 23, 18) +
    4 * mound(19, -58, 17, 14) +
    (cap ? 8.2 : 5.2) * mound(43, -43, 16, 18) -
    3.2 * mound(21 - (y + 38) * 0.7, -51, 3.5, 14) -
    (cap ? 4.7 : 4.1) * mound(34, -56, 6, 9) -
    2.2 * mound(53, -61, 13, 19);
  // A tiny rise beside the corner, then the hollow of the smile crease.
  const smileFold =
    (cap ? 3.2 : 2.1) * mound(40, -51 + (x > 0 ? 2 : 0), 8, 12) -
    1.6 * mound(32, -61 + 0.12 * x, 5, 5) -
    1.1 * mound(54, -4 - 0.45 * (d - 53), 8, 1.5) -
    0.88 * mound(51, -7 - 0.29 * (d - 47), 9, 1.65);
  return (
    nose +
    eye +
    cheek +
    smileFold +
    (cap ? 1 : 3) * mound(0, -95, 22, 11) -
    2 * mound(0, -81, 14, 4)
  );
}
function depth(x: number, y: number, cap: boolean) {
  const [w, f, b] = section(y, cap);
  const c = Math.sqrt(Math.max(0, 1 - (x / w) ** 2));
  return (f + b) * 0.5 + c * ((f - b) * 0.5 + relief(x, y, cap));
}

const skin = new T.Color(0xf1b394),
  flush = new T.Color(0xe58471),
  shadow = new T.Color(0x853c2d);
const hair = new T.Color(0x2a1b18),
  straw = new T.Color(0x825c43);
const lips = new T.Color(0xd88678),
  inside = new T.Color(0x391b21),
  enamel = new T.Color(0xfff1de);
const sclera = new T.Color(0xe0c2b3),
  black = new T.Color(0x17121a);

export function sculpt(head: T.Group, cap: boolean, material: T.Material) {
  let seed = 127;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const z = (x: number, y: number) => depth(x, y, cap);
  const brow = cap ? straw : hair;
  function patch(
    w: number,
    h: number,
    vertex: (u: number, v: number) => [Point, T.Color],
  ) {
    const colors: number[] = [];
    const mesh = surface(w, h, (u, v) => {
      const [p, c] = vertex(u, v);
      colors.push(c.r, c.g, c.b);
      return [...p, u, v];
    });
    mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    part(head, material, mesh, [0, 0, 0]);
  }

  // Density falls away continuously from the jaw to the upper cheek. Reuse
  // the mask for both the skin tint and the individual tapered follicles.
  function growth(d: number, y: number) {
    const cheek =
      smoothstep(d, 52 + (y + 24) * 0.43, 71 + (y + 24) * 0.43) *
      smoothstep(-y, 3, 43);
    const jaw =
      smoothstep(-y, 73 - d * 0.42, 105 - d * 0.55) * smoothstep(d, 14, 36);
    const chin =
      smoothstep(-y, 83, 106) + 0.62 * bell(d / 11) * bell((y + 83) / 5);
    return Math.min(1, Math.max(jaw, cheek, chin));
  }

  // Concentrate the face mesh around the eyes, nostrils and mouth.
  patch(138, 116, (u, v) => {
    const y =
      v < 0.72 ? lerp(-119, 18, v / 0.72) : lerp(18, 115, (v - 0.72) / 0.28);
    const [w, f, b] = section(y, cap);
    const a = (u - 0.5) * Math.PI * 2;
    const theta = a - 0.61 * Math.sin(a);
    const x = Math.sin(theta) * w,
      d = Math.abs(x),
      c = Math.cos(theta);
    const front = smoothstep(c, 0, 0.5);
    const zz =
      (f + b) / 2 + (c * (f - b)) / 2 + Math.max(0, c) * relief(x, y, cap);
    const color = skin
      .clone()
      .lerp(
        flush,
        front *
          (0.5 * bell((d - 43) / 22) * bell((y + 21) / 17) +
            0.46 * bell(d / 17) * bell((y + 37) / 8)),
      );
    const socket = bell((d - 33) / 21) * bell((y - 1) / 12);
    const fold = bell((d - 21 + (y + 38) * 0.7) / 3) * bell((y + 51) / 14);
    color.lerp(
      shadow,
      front *
        (0.65 * socket +
          0.45 * fold +
          0.2 * bell((y + 12) / 2.8) * bell((d - 30) / 16) +
          0.45 * bell((y + 58 - 0.085 * x) / 6) * bell((d - 34) / 5) +
          0.67 * bell((y + 44) / 3) * bell(d / 18)),
    );
    const beard = growth(d, y) * (cap ? 0.63 : 0.98);
    color.lerp(
      hair,
      beard * (0.68 + 0.25 * noise()) * smoothstep(c, -0.85, 0.3),
    );
    // Occlusion under the brim, along the hairline and below the lower lip.
    color.multiplyScalar(
      1 -
        front *
          ((cap ? 0.27 : 0.13) * smoothstep(y, -14, cap ? 23 : 55) +
            0.31 * bell(d / 19) * bell((y + (cap ? 76 : 81)) / 4)),
    );
    if (cap)
      color.lerp(hair, 0.24 * (1 - front) * smoothstep(y, -60, -5) * noise());
    color.multiplyScalar(
      (0.96 + 0.075 * noise()) * (1 - 0.23 * smoothstep(-y, 95, 119)),
    );
    return [[x, y, zz], color];
  });

  for (const s of [-1, 1]) {
    // Recessed nostrils with a raised alar rim.
    patch(16, 6, (u, v) => {
      const a = 2 * Math.PI * u;
      const x = s * (10 + 4.4 * v * Math.sin(a)),
        y = -42 + 2.25 * v * Math.cos(a) + 0.24 * (Math.abs(x) - 10);
      return [[x, y, z(x, y) + 0.95], inside.clone().lerp(shadow, v ** 3)];
    });

    const iris = new T.Color(cap ? 0x648597 : 0x44291b);
    const eye = (u: number) => {
      const t = 2 * u - 1,
        arch = Math.max(0, 1 - t * t) ** 0.73;
      const x = s * (32 + 14.6 * t),
        y = -1.5 + 0.9 * t + (cap ? 0 : 1.95 * arch);
      return {
        x,
        arch,
        top: y + (cap ? 5.2 : 3.2) * arch * (1 - 0.17 * t),
        bottom: y - (cap ? 3.5 : 1.52) * arch * (1 + 0.3 * t),
      };
    };
    patch(48, 14, (u, v) => {
      const { x, top, bottom, arch } = eye(u),
        y = lerp(bottom, top, v);
      const dx = x - (s * 32 + (cap ? -3.2 : 2.85)),
        dy = y - (cap ? -0.5 : 0.6);
      const r = Math.hypot(dx, dy);
      const color = sclera.clone().lerp(iris, 1 - smoothstep(r, 5.6, 6.1));
      color.lerp(
        black,
        Math.max(1 - smoothstep(r, 2.4, 3.2), 0.85 * bell((r - 5.5) / 0.65)),
      );
      color.multiplyScalar((0.25 + 0.75 * arch) * (1 - 0.58 * v ** 4));
      color.lerp(
        new T.Color(0xffffff),
        bell((dx + 1.6) / 1.1) * bell((dy - 1.6) / 1.1),
      );
      return [
        [x, y, z(x, y) + 0.4 + arch * (3.05 + 0.7 * Math.sin(v * Math.PI))],
        color,
      ];
    });
    for (const upper of [false, true]) {
      patch(32, 8, (u, v) => {
        const { x, top, bottom, arch } = eye(u);
        const y =
          (upper ? top : bottom) +
          (upper ? 7.5 : -6.5) * v * (0.2 + 0.8 * arch);
        const bump =
          (1 - v) *
          (0.55 + arch * (3.27 + (upper ? 2.8 : 1.2) * Math.sin(v * Math.PI)));
        const color = skin
          .clone()
          .lerp(shadow, 0.29 + (upper ? 0.51 : 0.28) * bell((v - 0.71) / 0.16));
        color.lerp(hair, upper ? 0.94 * bell(v / 0.23) : 0.22 * bell(v / 0.17));
        return [[x, y, z(x, y) + bump], color];
      });
    }
    patch(52, 9, (u, v) => {
      const x = s * (9 + 51 * u);
      const y =
        13 +
        4.4 * Math.sin(Math.PI * u) -
        7 * u * u +
        (v - 0.5) * (cap ? 7 : 9) * (1 - u ** 3) +
        0.9 * noise();
      const color = skin
        .clone()
        .lerp(
          brow,
          (0.83 + 0.17 * noise()) *
            (0.58 + 0.42 * Math.sin(Math.PI * v)) *
            smoothstep(u, 0, 0.1),
        );
      return [[x, y, z(x, y) + 0.7 + 1.8 * Math.sin(v * Math.PI)], color];
    });
  }

  // The left smile exposes the upper teeth, the right is nearly closed.
  const smile = (u: number) => {
    const t = 2 * u - 1;
    const x = t * (cap ? 33 : 35),
      arch = Math.max(0, 1 - t * t) ** 0.71;
    const top =
      (cap ? -64 : -57.6) +
      (cap ? 5.4 : 3.3) * t * t -
      0.65 * bell(x / 4) +
      (cap ? 2.28 : 1.2) * t;
    return { x, arch, top, bottom: top - arch * (cap ? 2.12 : 14.3) };
  };
  patch(64, 6, (u, v) => {
    const { x, arch, top, bottom } = smile(u),
      y = lerp(bottom, top, v);
    return [[x, y, z(x, y) + 0.7 + 0.35 * arch], inside];
  });

  // Separate curved incisors and canines follow the lip opening. Taper the
  // side teeth into shadow and slightly stagger the lower cutting edges.
  if (!cap)
    for (const s of [-1, 1]) {
      const edges = [0, 8.65, 15.8, 22.9, 28.5];
      for (let i = 0; i < edges.length - 1; i++) {
        patch(10, 6, (u, v) => {
          const d = lerp(edges[i], edges[i + 1], u);
          const { x, top, bottom, arch } = smile(0.5 + (s * d) / 70);
          const corner = (2 * u - 1) ** 6;
          const height = Math.min(
            top - bottom - 0.48,
            [9.2, 7.6, 8.3, 6.1][i] +
              0.47 * Math.cos(s * 1.8 + i * 4) -
              1.12 * corner,
          );
          const y = top - height * (1 - v);
          const color = enamel
            .clone()
            .multiplyScalar(
              (1 - 0.49 * v ** 3 - 0.19 * corner) *
                (1 - 0.81 * smoothstep(d, 10, 30)),
            );
          return [
            [
              x,
              y,
              z(x, y) +
                1.4 +
                arch *
                  (0.6 +
                    0.38 * Math.sin(Math.PI * u) +
                    0.25 * Math.sin(Math.PI * v)),
            ],
            color,
          ];
        });
      }
    }
  // Light reaches the curved edge of the tongue below the front teeth.
  if (!cap)
    patch(36, 5, (u, v) => {
      const { x, bottom, arch } = smile(0.18 + 0.64 * u);
      const y = bottom + v * 3.1 * Math.sin(Math.PI * u);
      const c = inside.clone().lerp(lips, 0.39 * (1 - v) * arch);
      return [[x, y, z(x, y) + 1.2 + 0.22 * arch], c];
    });
  for (const upper of [false, true]) {
    patch(60, 9, (u, v) => {
      const { x, arch, top, bottom } = smile(u);
      const y = upper
        ? top + v * arch * (4.1 + 1.8 * bell((Math.abs(x) - 7) / 5))
        : bottom - v * arch * (cap ? 8.3 : 7.1);
      const h =
        0.44 + arch * (1.91 + 1.24 * Math.sin(Math.PI * v)) - v ** 1.6 * 2.4;
      const color = lips
        .clone()
        .lerp(skin, 0.28 * (1 - arch) + 0.71 * v)
        .multiplyScalar((upper ? 0.82 : 1) * (0.8 + 0.2 * arch));
      return [[x, y, z(x, y) + h], color];
    });
  }

  // A soft base and tapered individual hairs break up the moustache and beard.
  for (const s of [-1, 1]) {
    patch(44, 9, (u, v) => {
      const { x, top } = smile(0.5 + s * u * 0.48);
      const y =
        top + 4.2 + v * (cap ? 10 : 12) * (1 - 0.32 * u) - 7 * u ** 4 + noise();
      const density =
        smoothstep(u, 0, 0.18) *
        (1 - smoothstep(u, 0.81, 1)) *
        (1 - smoothstep(v, 0.65, 1));
      const color = skin
        .clone()
        .lerp(brow, density * (cap ? 0.66 : 0.97) * (0.77 + 0.23 * noise()));
      return [[x, y, z(x, y) + 0.4 + density * 0.85], color];
    });
  }
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  function strand(
    x: number,
    y: number,
    dx: number,
    dy: number,
    w: number,
    lift: number,
  ) {
    const base = pos.length / 3,
      shade = brow
        .clone()
        .lerp(
          skin,
          y < -12 && Math.abs(x) > 33
            ? 0.13 + 0.19 * noise()
            : 0.015 + 0.045 * noise(),
        );
    for (const [a, b, t] of [
      [x - w, y, 0],
      [x + w, y, 0],
      [x + dx, y + dy, 1],
    ]) {
      pos.push(a, b, z(a, b) + lift + t * 0.75);
      colors.push(shade.r, shade.g, shade.b);
    }
    indices.push(base, base + 1, base + 2);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 230; i++) {
      const u = noise(),
        x = s * (9 + 51 * u);
      const y =
        13 +
        4 * Math.sin(Math.PI * u) -
        7 * u * u +
        (noise() - 0.5) * 7 * (1 - u ** 3);
      strand(x, y, s * (2 + 3 * u), 4 - 6 * u, 0.34, 2.1);
    }
    for (let i = 0; i < (cap ? 165 : 390); i++) {
      const u = noise();
      const { x, top } = smile(0.5 + s * (0.015 + 0.43 * u));
      const y = top + 5.3 + noise() * 6.8 - 7 * u ** 4;
      strand(
        x,
        y,
        s * (1 + noise() * 2.8),
        -2 - noise() * 2.5,
        cap ? 0.15 : 0.25,
        1.3,
      );
    }
    for (let i = 0; i < (cap ? 2200 : 3700); i++) {
      const y = -9 - noise() * 105,
        [width] = section(y, cap);
      const d = noise() * (width - 5);
      if (noise() > growth(d, y) || (d < 34 && y > -79)) continue;
      strand(
        s * d,
        y,
        -s * (0.32 + noise()),
        -0.82 - noise() * (cap ? 0.96 : 2.1),
        0.2,
        0.39,
      );
    }
  }
  const stubble = new T.BufferGeometry();
  stubble.setIndex(indices);
  stubble.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  stubble.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  stubble.setAttribute(
    "uv",
    new T.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2),
  );
  stubble.computeVertexNormals();
  part(head, material, stubble, [0, 0, 0]);
}
