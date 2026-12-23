import * as T from "three";
import { oval, part, surface, type Point } from "./figure";

const { lerp, smoothstep } = T.MathUtils;
const { sin, cos, PI } = Math;

// Profile heights, radii and the open half-angle between the shirt fronts.
const torso = [
  [0.902, 0.249, 0.17, 0],
  [0.935, 0.244, 0.165, 0],
  [1.035, 0.218, 0.153, 0],
  [1.13, 0.215, 0.145, 0],
  [1.23, 0.215, 0.143, 0],
  [1.32, 0.219, 0.144, 0],
  [1.406, 0.228, 0.143, 0],
  [1.458, 0.236, 0.135, 0.025],
  [1.5, 0.233, 0.124, 0.09],
  [1.527, 0.207, 0.111, 0.183],
  [1.543, 0.168, 0.104, 0.259],
  [1.556, 0.117, 0.091, 0.415],
  [1.563, 0.082, 0.084, 0.54],
];

function profile(rows: number[][], t: number) {
  const i = Math.min(Math.floor(t), rows.length - 2);
  return rows[i].map((n, j) => lerp(n, rows[i + 1][j], t - i));
}

export function outfit(
  body: T.Group,
  cap: boolean,
  shirt: T.MeshStandardMaterial,
  skin: T.MeshStandardMaterial,
  button: T.Material,
) {
  const neck = [
    [1.386, 0.153, 0.127, 0],
    [1.46, 0.146, 0.119, 0],
    [1.515, 0.113, 0.104, 0],
    [1.547, 0.084, 0.085, 0],
    [1.57, 0.067, 0.067, 0.002],
    [1.602, 0.059, 0.061, 0.003],
    [1.638, 0.059, 0.064, 0.007],
    [1.663, 0.058, 0.067, 0.012],
    [1.695, 0.05, 0.058, 0.014],
  ];
  const tone = skin.clone();
  tone.vertexColors = true;
  const colors: number[] = [];
  const throat = surface(40, 24, (u, v) => {
    const a = 2 * PI * u;
    const [y, w, d, z] = profile(neck, v * (neck.length - 1));
    const turn = smoothstep(y, 1.54, 1.69);
    // Two shallow ridges run from the collarbones toward the ears.
    const tendon = Math.exp(
      -(((Math.abs(sin(a)) - 0.18 - 0.62 * turn) / 0.15) ** 2),
    );
    const relief = 0.005 * tendon * Math.max(0, cos(a));
    const shade =
      0.95 -
      0.38 * turn -
      0.26 * (1 - smoothstep(y, 1.43, 1.57)) -
      0.14 * tendon;
    colors.push(shade, shade, shade);
    return [
      w * sin(a) + turn * (cap ? -0.015 : 0.01),
      y,
      z + d * cos(a) + relief,
      u,
      v,
    ];
  });
  throat.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  part(body, tone, throat, [0, 0, 0]);

  shirt.side = T.DoubleSide;
  const trim = shirt.clone();
  trim.color.multiplyScalar(0.7);
  // All sewn pieces use the same draped surface, including the button strip
  // and pocket. The front splits at the first open button.
  function cloth(a: number, t: number, offset = 0): Point {
    const [h, w, d, opening] = profile(torso, t);
    const angle = a + Math.sign(a || 1) * opening * (1 - Math.abs(a) / PI);
    const tension = 1 - smoothstep(h, 1.41, 1.56);
    const side = sin(angle);
    // Bias-cut folds radiate from the underarms. Shorter counterfolds
    // collect over the compressed hip on the inside of each lean.
    const stretch = (cap ? 1 : -1) * side;
    const diagonal = h - 0.18 * stretch + 0.05 * side ** 2;
    const pinch = (value: number, center: number, width: number) =>
      Math.exp(-(((value - center) / width) ** 2));
    const creases =
      pinch(diagonal, 1.173, 0.026) -
      0.82 * pinch(diagonal, 1.209, 0.027) +
      0.7 * pinch(diagonal, 1.069, 0.043) -
      0.45 * pinch(diagonal, 1.101, 0.022);
    const foldedSide = smoothstep(stretch, -0.12, 0.66);
    const fold =
      tension *
      (0.004 * sin(14 * angle + h * 6) +
        0.0025 * sin(24 * angle - h * 9) +
        0.004 * sin(9 * angle + 17 * h) +
        0.017 * creases * foldedSide +
        0.007 * sin(8 * angle + 48 * h) * side ** 2 * (1 - foldedSide) +
        0.005 * sin(21 * angle + h * 4) * pinch(h, 1.01, 0.16) +
        0.007 *
          side ** 2 *
          pinch(h, 1.365, 0.082) *
          sin(77 * h - 17 * stretch));
    const hem =
      (0.006 * side ** 2 + 0.006 * sin(5 * angle) + 0.007 * stretch) *
      (1 - smoothstep(h, 0.905, 1.12));
    const r = fold + offset;
    return [(w + r) * side, h + hem, (d + r) * cos(angle)];
  }
  for (const s of [-1, 1]) {
    part(
      body,
      shirt,
      surface(48, 36, (u, v) => {
        const a = PI * (s === 1 ? u : u - 1);
        const t = v * 12;
        const p = cloth(a === 0 ? s * 1e-8 : a, t);
        return [...p, a * 1.12, p[1] * 6];
      }),
      [0, 0, 0],
    );
  }
  part(
    body,
    trim,
    surface(6, 36, (u, v) => {
      const p = cloth((u - 0.5) * 0.136, 6 * v, 0.0025 + 0.001 * sin(PI * u));
      return [...p, (u - 0.5) * 0.152, p[1] * 6];
    }),
    [0, 0, 0],
  );
  for (const t of [1.35, 2.25, 3.2, 4.13, 5.05, 5.96]) {
    const p = cloth(0, t, 0.006);
    oval(body, button, p, 0.006, 0.006, 0.003);
  }

  // The collar stand and its facing begin at the top row of the shirt.
  // Both layers meet on the roll line before the leaves bend over the chest.
  for (const s of [-1, 1]) {
    const edge = (k: number, v: number): Point => {
      const [x, y, z] = cloth(s * (PI * k + 1e-8), 12);
      const front = 1 - smoothstep(k, 0, 0.4);
      return [
        x * (1 - 0.08 * v),
        y + v * (0.036 - 0.018 * front),
        z * (1 - 0.045 * v),
      ];
    };
    part(
      body,
      trim,
      surface(24, 3, (u, v) => [...edge(u, v), u * 1.3, v * 0.21]),
      [0, 0, 0],
    );

    // Sew the two fronts back to the chest, including the visible underside
    // of the open placket. Its folded edge casts a dark line into the V.
    part(
      body,
      trim,
      surface(3, 18, (u, v) => {
        const p = cloth(s * 1e-8, 6 + 6 * v);
        return [
          p[0] + s * u * 0.006,
          p[1] - 0.008 * u,
          p[2] - 0.032 * u,
          u * 0.14,
          v * 0.85,
        ];
      }),
      [0, 0, 0],
    );
    part(
      body,
      trim,
      surface(5, 18, (u, v) => {
        const a = s * (1e-8 + u * 0.129);
        const p = cloth(a, 6 + 6 * v, 0.002 + 0.003 * sin(u * PI));
        return [...p, a * 1.12, p[1] * 6];
      }),
      [0, 0, 0],
    );

    const leaf = (k: number, v: number): Point => {
      const [x, y, z] = edge(k, 1);
      const front = 1 - smoothstep(k, 0, 0.42);
      const point = (1 - smoothstep(k, 0, 0.16)) ** 2;
      const a = 0.59 + k * (PI - 0.59);
      const curl = 0.011 * sin(v * PI);
      return [
        x +
          s *
            ((0.058 * v + curl) * sin(a) +
              0.008 * v * front -
              0.017 * v * point),
        y - v * (0.04 + 0.015 * front + (0.048 + 0.004 * s) * point),
        z + (0.066 * v + curl) * cos(a) + v * (0.026 * front + 0.016 * point),
      ];
    };
    part(
      body,
      shirt,
      surface(28, 10, (u, v) => [
        ...leaf(u, v),
        s * u * 1.52,
        v * (0.32 + 0.34 * (1 - smoothstep(u, 0, 0.22))),
      ]),
      [0, 0, 0],
    );
    part(
      body,
      trim,
      surface(28, 2, (u, v) => {
        const p = leaf(u, 0.982 + v * 0.018);
        return [p[0], p[1] - 0.0004, p[2] + 0.0007, s * u * 1.52, v * 0.013];
      }),
      [0, 0, 0],
    );
    // Folded hem.
    part(
      body,
      trim,
      surface(48, 2, (u, v) => {
        const a = s * u * PI;
        const p = cloth(a, v * 0.32, 0.0012);
        return [...p, a * 1.12, p[1] * 6];
      }),
      [0, 0, 0],
    );
  }
  if (cap) {
    part(
      body,
      shirt,
      surface(14, 12, (u, v) => {
        const bottom = 4.36 + 0.24 * Math.abs(2 * u - 1);
        const p = cloth(
          0.205 + 0.55 * u,
          lerp(bottom, 5.94, v),
          0.0035 + 0.011 * sin(PI * u) * v,
        );
        return [...p, u, v];
      }),
      [0, 0, 0],
    );
    part(
      body,
      trim,
      surface(16, 3, (u, v) => {
        const p = cloth(
          0.205 + 0.55 * u,
          5.8 + 0.14 * v,
          0.005 + 0.011 * sin(PI * u),
        );
        return [...p, u, v];
      }),
      [0, 0, 0],
    );
    // Turn the top of the pocket inward, with two narrow side seams.
    part(
      body,
      trim,
      surface(14, 2, (u, v) => {
        const p = cloth(
          0.205 + 0.55 * u,
          5.94,
          0.005 + 0.011 * sin(PI * u) - v * 0.017,
        );
        return [...p, u, v * 0.07];
      }),
      [0, 0, 0],
    );
    for (const side of [0, 1]) {
      part(
        body,
        trim,
        surface(2, 12, (u, v) => {
          const a = 0.205 + 0.55 * side + (u - 0.5) * 0.018;
          const p = cloth(a, lerp(4.6, 5.94, v), 0.0045);
          return [...p, u * 0.02, v];
        }),
        [0, 0, 0],
      );
    }
  }
}
