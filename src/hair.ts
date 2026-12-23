import * as T from "three";
import { oval, part, surface, type Point } from "./figure";

// Fine fibres run along each lock. The cross-section repeats at the UV seam.
function chestnut() {
  const size = 128;
  const pixels = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) {
    const a = (i * 2 * Math.PI) / size;
    const value =
      0.83 +
      0.21 * Math.sin(17 * a) +
      0.16 * Math.cos(41 * a) +
      0.07 * Math.cos(11 * a);
    pixels.set(
      [255 * value, 255 * value, 255 * value, 255].map((n) => Math.min(255, n)),
      4 * i,
    );
  }
  const map = new T.DataTexture(pixels, size, 1);
  map.wrapS = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.79,
  });
}

export function waves(head: T.Group) {
  const hair = chestnut();
  const base = new T.Color(0x211715);
  const tip = new T.Color(0x654337);
  function add(mesh: T.BufferGeometry, shade: number) {
    const colors = [];
    const { uv } = mesh.attributes;
    const color = new T.Color();
    for (let i = 0; i < uv.count; i++) {
      const v = uv.getY(i);
      color.copy(base).lerp(tip, shade * (0.25 + 0.75 * Math.sin(v * 2.35)));
      colors.push(color.r, color.g, color.b);
    }
    mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    part(head, hair, mesh, [0, 0, 0]);
  }

  // Close-fitting underlayer, cut above the ears and tapered into the nape.
  add(
    surface(86, 18, (u, v) => {
      const a = (u - 0.5) * Math.PI * 2;
      const c = Math.cos(a);
      const start =
        -0.1 +
        0.68 * c -
        0.14 * Math.sin(3 * a) * Math.max(0, c) +
        0.017 * Math.sin(11 * a) +
        0.012 * Math.sin(19 * a);
      const b = T.MathUtils.lerp(start, Math.PI / 2, v);
      const r =
        Math.cos(b) * (0.89 + 0.11 * T.MathUtils.smoothstep(v, 0, 0.17));
      return [
        85 * Math.sin(a) * r,
        18 + 105 * Math.sin(b),
        -12 + 115 * c * r,
        u,
        v,
      ];
    }),
    0.05,
  );

  // The wide axis of each wave follows the scalp. Its outer ridge carries
  // a thinner, slightly displaced strand that lifts free near the tip.
  function lock(path: Point[], width: number, shade: number) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    const steps = path[0][2] > 44 ? 18 : 12;
    const phase = path[0][2] * 1.41 + shade * 36;
    const frames = Array.from({ length: steps + 1 }, (_, i) => {
      const v = i / steps;
      const center = curve.getPointAt(v);
      const tangent = curve.getTangentAt(v);
      const radial = new T.Vector3(
        center.x * 1.35,
        center.y - 15,
        center.z + 12,
      );
      const across = tangent.clone().cross(radial).normalize();
      const normal = across.clone().cross(tangent);
      const radius =
        width *
        (0.015 + Math.pow(Math.sin(Math.PI * v), 0.62) * (1.15 - 0.4 * v));
      // Secondary bends lift small sections away from the adjacent locks.
      const bend = Math.sin(v * Math.PI) * Math.min(4.6, width * 0.63);
      center.addScaledVector(normal, bend * Math.sin(13 * v + phase));
      center.addScaledVector(across, bend * Math.sin(10 * v + phase * 0.6));
      return { center, normal, across, radius };
    });
    function sweep(strand: number) {
      return surface(strand ? 3 : 8, steps, (u, v) => {
        const { center, normal, across, radius } =
          frames[Math.round(v * steps)];
        const p = center.clone();
        const a = u * Math.PI * 2;
        if (strand) {
          const drift = Math.sin(v * (7 + strand) + phase);
          p.addScaledVector(
            normal,
            radius * 0.64 + Math.sin(v * Math.PI) * (1.5 + drift * 2.8),
          );
          p.addScaledVector(across, radius * (strand * 0.42 + drift * 0.39));
        }
        const w = strand ? Math.min(0.63, radius * 0.19) : radius;
        p.addScaledVector(normal, w * 0.7 * Math.cos(a));
        p.addScaledVector(across, w * Math.sin(a));
        return [p.x, p.y, p.z, u + 0.08 * Math.sin(5 * v), v];
      });
    }
    add(sweep(0), shade);
    add(sweep(1), Math.min(1, shade + 0.38));
    if (width > 10) add(sweep(-1), shade * 0.6);

    // Tapered flyaways fan out from the crown and curl back inside the lock.
    // Thin ribbons share the colour and fibre shader of the parent lock.
    if (path[0][2] > 20) {
      for (let j = 0; j < 5; j++) {
        const angle = j * 2.4 + phase;
        add(
          surface(1, steps, (u, v) => {
            const { center, normal, across, radius } =
              frames[Math.round(v * steps)];
            const lift = Math.sin(Math.PI * v);
            const f = center.clone();
            f.addScaledVector(
              normal,
              radius * 0.61 + lift * (4 + 4 * Math.sin(angle + 6 * v)),
            );
            f.addScaledVector(
              across,
              radius * Math.cos(angle) * 0.8 +
                lift * (5 * Math.sin(11 * v + angle) + (u - 0.5) * 0.51),
            );
            return [f.x, f.y, f.z, u, v];
          }),
          0.62 + 0.27 * Math.cos(angle),
        );
      }
    }
  }

  // The part sits on the wearer's left, with a loose wave over the right brow.
  for (let i = 0; i < 9; i++) {
    const d = i * 8;
    const lift = 7 * Math.sin(i * 2.3);
    lock(
      [
        [40, 73, 53 - d],
        [14, 100 + lift + d * 0.27, 79 - d],
        [-28 - d * 0.35, 75 + lift + d * 0.68, 91 - d],
        [-68 - d * 0.24, 46 + d * 0.7, 67 - d],
        [-84, 25 + d * 0.45, 22 - d],
      ],
      13.6 - i * 0.36,
      0.26 + 0.16 * Math.cos(i * 2),
    );
  }
  lock(
    [
      [34, 78, 59],
      [29, 84, 86],
      [2, 62, 107],
      [-39, 49, 94],
      [-68, 25, 64],
    ],
    11,
    0.5,
  );
  lock(
    [
      [23, 84, 74],
      [16, 71, 100],
      [-7, 44, 106],
      [-29, 36, 95],
      [-42, 45, 91],
    ],
    5,
    0.44,
  );
  lock(
    [
      [17, 90, 82],
      [4, 64, 104],
      [-24, 45, 103],
      [-45, 42, 86],
      [-66, 29, 60],
    ],
    4,
    0.62,
  );
  lock(
    [
      [33, 91, 43],
      [10, 122, 61],
      [-21, 134, 41],
      [-40, 123, 9],
      [-52, 110, -6],
    ],
    8,
    0.58,
  );
  lock(
    [
      [18, 78, 69],
      [-2, 114, 81],
      [-33, 125, 55],
      [-56, 108, 33],
    ],
    6,
    0.48,
  );
  for (let i = 0; i < 11; i++) {
    const d = i * 4,
      f = Math.sin(4 * i);
    lock(
      [
        [23, 83, 60 - d],
        [4, 110 + 6 * f, 81 - d],
        [-24, 106 + 12 * Math.sin(i), 77 - d],
        [-39 - d * 0.24, 74 + 9 * f, 86 - d * 0.52],
        [-68 - d * 0.41, 55 + 13 * f, 53 - d * 0.4],
      ],
      2.2 + 1.6 * Math.cos(i),
      0.43 + 0.22 * f,
    );
  }
  // Short arcs break up the exposed temple between the part and the ear.
  for (let i = 0; i < 8; i++) {
    const d = i * 2.7;
    lock(
      [
        [23 + d, 80, 61 - d],
        [39 + d, 68, 83 - d],
        [50 + d, 49 + 5 * Math.sin(i), 74 - d],
        [65 + d * 0.5, 33 + 7 * Math.cos(i), 46 - d],
        [67 + d * 0.6, 14, 24 - d],
      ],
      3.5 - i * 0.22,
      0.24 + 0.16 * Math.cos(i),
    );
  }
  // The shorter waves change direction above his temple. The wisps over
  // the brow hang at different lengths from the high part.
  for (let i = 0; i < 6; i++) {
    const d = i * 4;
    lock(
      [
        [26 - d, 96, 59],
        [36 - d, 84, 86],
        [23 - d, 65 + 8 * Math.sin(i), 99],
        [6 - d, 48 + 6 * Math.sin(i), 99],
        [-4 - d, 36 + 10 * Math.cos(i), 92],
        [-9 - d, 39 + 9 * Math.sin(i), 87],
      ],
      1.7 + (i % 2),
      0.45 + 0.25 * Math.cos(i),
    );
    lock(
      [
        [25, 75, 68],
        [44, 85 + i, 76 - d],
        [65 + i, 69 - d * 0.63, 61],
        [77 + i, 49 + 5 * Math.sin(i), 48 - d],
        [87 + 6 * Math.cos(i), 42 + 14 * Math.sin(i), 38 - d],
      ],
      4.4 - i * 0.44,
      0.47 + 0.19 * Math.sin(i),
    );
  }
  for (let i = 0; i < 7; i++) {
    const d = i * 4;
    lock(
      [
        [38 - d, 75, 58],
        [11 - d, 84 + 7 * Math.sin(i), 89],
        [-7 - d, 56 - d * 0.45, 102],
        [-26 - d, 33 + 9 * Math.sin(i), 94 - d * 0.45],
        [-40 - d, 41 + 10 * Math.cos(i), 82 - d * 0.35],
      ],
      1.7 + (i % 3),
      0.34 + 0.06 * i,
    );
  }
  for (let i = 0; i < 7; i++) {
    const d = i * 11;
    lock(
      [
        [22, 84, 53 - d],
        [49, 102 + 6 * Math.cos(i * 2), 55 - d],
        [76, 68, 52 - d],
        [88, 39 + i * 2, 26 - d],
        [78, 8, 7 - d],
      ],
      12,
      0.21 + 0.17 * Math.sin(i),
    );
  }
  for (const s of [-1, 1]) {
    lock(
      [
        [55 * s, 65, 41],
        [76 * s, 41, 38],
        [77 * s, 11, 29],
        [71 * s, -21, 23],
      ],
      8,
      0.19,
    );
    for (let i = 0; i < 5; i++) {
      const d = i * 14;
      lock(
        [
          [38 * s, 91, 27 - d],
          [70 * s, 74, 25 - d],
          [83 * s, 46, 2 - d],
          [78 * s, 7 - d * 0.29, -19 - d],
          [67 * s, -12 - d * 0.48, -18 - d],
        ],
        10,
        0.18 + 0.12 * Math.cos(i),
      );
    }
  }
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.19;
    const x = Math.sin(a),
      z = Math.cos(a);
    lock(
      [
        [7, 105, 19],
        [58 * x, 119, -12 - 53 * z],
        [84 * x, 75 + 6 * Math.sin(i), -16 - 95 * z],
        [84 * x, 9, -14 - 104 * z],
        [63 * x, -60 + 17 * Math.abs(x), -10 - 73 * z],
      ],
      13,
      0.21 + 0.1 * Math.sin(i * 2),
    );
  }
}

// Millimetre coordinates shared with the skull. The panel seams, embroidery
// and bill all sample the same crown, so the stitching follows its curvature.
export function baseballCap(head: T.Group) {
  const { sin, cos, PI } = Math;
  const cotton = new T.MeshStandardMaterial({
    name: "fabric",
    color: 0x202431,
    roughness: 0.88,
    side: T.DoubleSide,
  });
  const seam = new T.MeshStandardMaterial({
    color: 0x424556,
    roughness: 0.8,
    side: T.DoubleSide,
  });
  function crown(a: number, v: number, bias = 0): Point {
    const b = (v * PI) / 2;
    const panel = (1 - cos(a * 6)) * 1.15 * sin(PI * v);
    const r = cos(b) * (1 + 0.052 * sin(2 * b));
    const front = Math.max(0, cos(a));
    const bottom = 10 + 20 * front ** 2;
    return [
      (84.5 + panel + bias) * sin(a) * r,
      bottom + (123 - bottom) * sin(b) + bias * sin(b),
      -11 + (108 + panel + bias + 6 * front) * cos(a) * r,
    ];
  }
  part(
    head,
    cotton,
    surface(72, 20, (u, v) => [...crown(u * PI * 2, v), u, v]),
    [0, 0, 0],
  );
  for (let i = 0; i < 6; i++) {
    const a = (PI * i) / 3;
    part(
      head,
      seam,
      surface(3, 18, (u, v) => [
        ...crown(a + (u - 0.5) * 0.021, v, 0.4 + 0.4 * sin(PI * u)),
        u,
        v,
      ]),
      [0, 0, 0],
    );
    const b = a + PI / 6;
    const eyelet = part(
      head,
      seam,
      new T.TorusGeometry(2.2, 0.65, 4, 14),
      crown(b, 0.52, 0.45),
    );
    eyelet.rotation.set(-0.83, b, 0, "YXZ");
  }
  oval(head, cotton, [0, 123, -11], 6, 3, 6);
  // A stiff, two-sided bill with a bound edge. Concentric piping follows
  // the stitch lines of the bent fabric rather than a flat elliptical disc.
  function visor(u: number, v: number, dy = 0): Point {
    const a = (u - 0.5) * PI;
    const c = cos(a);
    return [
      (77 + 7 * v) * sin(a),
      17 + 17 * c * c - v * (3 + 3 * c) + dy,
      10 + 78 * c + v * (33 + 42 * c),
    ];
  }
  for (const dy of [0, -3])
    part(
      head,
      cotton,
      surface(40, 6, (u, v) => [...visor(u, v, dy), u, v]),
      [0, 0, 0],
    );
  part(
    head,
    seam,
    surface(40, 3, (u, v) => [
      ...visor(u, 1 + 0.012 * sin(PI * v), -3 * v),
      u,
      v,
    ]),
    [0, 0, 0],
  );
  for (const edge of [0, 1])
    part(
      head,
      cotton,
      surface(6, 1, (u, v) => [...visor(edge, u, -3 * v), u, v]),
      [0, 0, 0],
    );
  for (const t of [0.72, 0.8, 0.88])
    part(
      head,
      seam,
      surface(40, 1, (u, v) => [...visor(u, t + 0.012 * v, 0.24), u, v]),
      [0, 0, 0],
    );
  part(
    head,
    seam,
    surface(72, 1, (u, v) => [
      ...crown(u * 2 * PI, 0.024 + v * 0.007, 0.45),
      u,
      v,
    ]),
    [0, 0, 0],
  );
}
