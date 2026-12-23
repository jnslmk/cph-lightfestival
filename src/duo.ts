import { finishFigures } from "./finish";
import { outfit } from "./outfit";
import * as T from "three";
import { batch, texture } from "./quay";

import { oval, part, surface, tube } from "./figure";
import { portrait } from "./portrait";

function diamonds() {
  const map = texture(256, 256, (g) => {
    const colors = [
      "#304961",
      "#809596",
      "#ceba96",
      "#526d80",
      "#a06862",
      "#344a62",
      "#b8bdaf",
      "#607878",
    ];
    g.fillStyle = "#d6c6ab";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i <= 12; i++)
      for (let j = 0; j <= 12; j++) {
        if ((i + j) % 2) continue;
        g.save();
        g.translate((i * 256) / 12, (j * 256) / 12);
        g.rotate(Math.PI / 4);
        // A tileable, irregular distribution avoids stripes across folds.
        const cell = (i % 12) * 12 + (j % 12);
        g.fillStyle =
          colors[
            Math.floor(Math.abs(Math.sin(cell * 37.13) * 2971)) % colors.length
          ];
        g.fillRect(-14.35, -14.35, 28.7, 28.7);
        g.strokeStyle = "#25263755";
        g.lineWidth = 0.85;
        g.strokeRect(-12.2, -12.2, 24.4, 24.4);
        g.fillStyle = "#fff6ca80";
        g.fillRect(-2, -2, 4, 4);
        g.restore();
      }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Local +Z faces the viewer. Body dimensions are in metres.
export function festivalDuo() {
  const pair = new T.Group();
  const face = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.59,
    side: T.DoubleSide,
  });
  const cloth = (color: number) =>
    new T.MeshStandardMaterial({ color, roughness: 0.82 });
  const skin = cloth(0xe5ac90),
    navy = cloth(0x17233c),
    white = cloth(0xfff5dc),
    dark = cloth(0x121323),
    rust = cloth(0xad4f32),
    print = new T.MeshStandardMaterial({ map: diamonds(), roughness: 0.9 }),
    silver = new T.MeshStandardMaterial({
      color: 0xe6eafa,
      metalness: 0.79,
      roughness: 0.18,
    }),
    gold = new T.MeshStandardMaterial({
      color: 0xffc460,
      metalness: 0.68,
      roughness: 0.25,
    }),
    button = cloth(0x583429);
  // Sections run from the low end of a limb to the high end. Offsets and
  // radii are in metres, in the local frame of the limb.
  type Section = [
    height: number,
    x: number,
    z: number,
    width: number,
    depth: number,
  ];
  const { sin, cos, PI, exp } = Math;
  const { lerp, smoothstep } = T.MathUtils;
  for (const material of [face, skin]) material.name = "skin";
  for (const material of [print, rust, navy, dark]) material.name = "fabric";
  const skinTone = skin.clone();
  skinTone.vertexColors = true;
  const nail = cloth(0xf1c3af);

  function form(
    parent: T.Group,
    m: T.Material,
    rows: Section[],
    kind: "arm" | "leg" | "sleeve" | "shorts" | "sole",
    side = 1,
    turn = 0,
    lift = 0,
    kneeBend = 0,
  ) {
    const fabric = kind === "sleeve" || kind === "shorts";
    const repeats = Math.round(Math.max(...rows.map((row) => row[3])) * 30);
    const colors: number[] = [];
    const geo = surface(
      fabric ? 48 : 28,
      (rows.length - 1) * (fabric ? 2 : 1),
      (u, v) => {
        const h = v * (rows.length - 1),
          i = Math.min(Math.floor(h), rows.length - 2);
        const [y, x, z, w, d] = rows[i].map((n, j) =>
          lerp(n, rows[i + 1][j], h - i),
        );
        const a = 2 * PI * (u - 0.5);
        const sx = sin(a),
          sz = cos(a);
        let dx = w * sx,
          dz = d * sz,
          hem = 0;
        // The bent knee comes toward the viewer, carrying its shorts cuff with it.
        const flex =
          kneeBend * smoothstep(y, 0.1, 0.54) * (1 - smoothstep(y, 0.54, 0.85));
        if (fabric) {
          // Release tension near the shoulder apex and bunch the fabric just
          // above the turned edge of each cuff.
          const edge = y - rows[0][0];
          const tension =
            kind === "sleeve" ? 1 - smoothstep(y, -0.13, 0.038) : 1;
          const drape =
            tension *
            (0.0045 * sin(9 * a + 8 * y) +
              0.002 * sin(16 * a - 13 * y) +
              0.005 * sin(5 * a + 34 * y) * sx ** 2 +
              0.004 *
                sin(80 * edge + 4 * a) *
                exp(-(((edge - 0.052) / 0.043) ** 2)));
          dx += drape * sx;
          dz += drape * sz;
          hem = tension * (0.004 * sin(6 * a + 12 * y) - 0.007 * side * sx);
        } else if (kind === "sole") {
          // A rounded toe box supports the big toe and both strap ends.
          dx *= 1 + 0.58 * Math.max(0, sz) ** 2;
          dz *= 1 + 0.14 * sx ** 2;
        } else if (kind === "leg") {
          // The entire instep, ankle and calf share one continuous surface.
          // Rotate the forefoot around the ankle, leaving the knee forward.
          const t = y - lift;
          const yaw = turn * (1 - smoothstep(t, 0.086, 0.24));
          const ball = 1 - smoothstep(t, 0.025, 0.1);
          dx *= 1 + ball * (0.21 * sz - 0.09 * side * sx);
          dz += 0.018 * ball * sx * sx * Math.max(0, sz);
          const ankle = exp(-(((t - 0.081 + 0.009 * side * sx) / 0.018) ** 2));
          dx += 0.005 * ankle * sx ** 5;
          const patella =
            exp(-(((y - 0.512) / 0.039) ** 2)) * Math.max(0, sz) ** 5;
          dz += 0.009 * patella;
          const shin =
            exp(-(((y - 0.31) / 0.138) ** 2)) * Math.max(0, sz) ** 12;
          const condyle = exp(-(((y - 0.49) / 0.031) ** 2)) * sx ** 6;
          dx += 0.004 * sx * condyle;
          dz +=
            0.003 * shin -
            0.004 * exp(-(((y - 0.47) / 0.016) ** 2)) * Math.max(0, sz) ** 5;
          const bony = patella + ankle * sx ** 4 + 0.45 * condyle;
          const tone =
            (0.71 + 0.29 * smoothstep(t, 0, 0.055)) *
            (1 - 0.36 * smoothstep(y, 0.585, 0.674));
          colors.push(
            tone,
            tone * (1 - 0.225 * bony),
            tone * (1 - 0.26 * bony),
          );
          return [
            x + dx * cos(yaw) + (z + dz) * sin(yaw),
            y,
            (z + dz) * cos(yaw) - dx * sin(yaw) + flex,
            u,
            v,
          ];
        } else if (kind === "arm") {
          const elbow = exp(-(((y < 0 ? y + 0.334 : y - 1.49) / 0.047) ** 2));
          const tone = y < 0 ? 1 - 0.39 * smoothstep(y, -0.337, -0.24) : 1;
          colors.push(
            tone,
            tone * (1 - 0.12 * elbow),
            tone * (1 - 0.14 * elbow),
          );
        }
        return [x + dx, y + hem, z + dz + flex, u * repeats, y * 6];
      },
    );
    if (colors.length)
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    part(parent, m, geo, [0, 0, 0]);
  }

  function footwear(foot: T.Group, side: number, slides: boolean) {
    // Unequal toe lengths and a flattened underside keep all pads grounded.
    for (let j = 0; j < 5; j++) {
      const x = side * [-0.038, -0.013, 0.008, 0.027, 0.043][j];
      const r = [0.014, 0.011, 0.0105, 0.0095, 0.0085][j];
      const end = [0.209, 0.208, 0.201, 0.19, 0.176][j];
      part(
        foot,
        skin,
        surface(12, 8, (u, v) => {
          const a = 2 * PI * u;
          const radius =
            r * (0.95 + 0.05 * cos(v * 10)) * Math.sqrt(1 - v ** 8);
          return [
            x * (0.76 + 0.24 * v) - radius * sin(a),
            r * (1.02 + 0.48 * (1 - v) ** 3) + radius * cos(a),
            lerp(0.116, end, v),
            u,
            v,
          ];
        }),
        [0, 0, 0],
      );
      const bed = new T.SphereGeometry(1, 8, 4);
      part(foot, nail, bed, [x, 1.83 * r, end - 0.012]).scale.set(
        0.54 * r,
        0.0016,
        0.008,
      );
    }
    if (!slides) return;
    form(
      foot,
      dark,
      [
        [-0.024, 0, 0.069, 0, 0],
        [-0.024, 0, 0.069, 0.063, 0.149],
        [-0.02, 0, 0.069, 0.069, 0.155],
        [-0.003, 0, 0.069, 0.069, 0.155],
        [0, 0, 0.069, 0.066, 0.152],
        [0, 0, 0.069, 0, 0],
      ],
      "sole",
    );
    // All three stripes follow the same curved rubber strap.
    function strap(
      m: T.Material,
      start: number,
      width: number,
      offset: number,
    ) {
      part(
        foot,
        m,
        surface(20, 4, (u, v) => {
          const a = PI * u;
          const z = start + width * v;
          return [
            (0.066 + offset) * cos(a),
            -0.004 + (0.093 - 0.31 * (z - 0.068) + offset) * sin(a),
            z,
            u,
            v,
          ];
        }),
        [0, 0, 0],
      );
    }
    strap(dark, 0.063, 0.087, 0);
    for (let i = 0; i < 3; i++) strap(white, 0.076 + 0.024 * i, 0.013, 0.001);
  }
  function trophy(parent: T.Group) {
    const cup = new T.Group();
    parent.add(cup);
    cup.position.set(-0.429, 1.866, 0.12);
    cup.rotation.z = -0.19;
    cup.rotation.x = -0.1;
    const profile = [
      [0, 0],
      [0.045, 0],
      [0.045, 0.014],
      [0.037, 0.018],
      [0.037, 0.078],
      [0.044, 0.086],
      [0.026, 0.098],
      [0.021, 0.11],
      [0.026, 0.115],
      [0.022, 0.121],
      [0.018, 0.124],
      [0.014, 0.14],
      [0.022, 0.145],
      [0.032, 0.151],
      [0.039, 0.165],
      [0.043, 0.182],
      [0.044, 0.21],
      [0.051, 0.22],
      [0.055, 0.225],
      [0.053, 0.232],
      [0.049, 0.232],
      [0.04, 0.181],
      [0.031, 0.164],
      [0, 0.16],
    ];
    part(
      cup,
      silver,
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(y >= 0.145 ? r * 0.78 : r, y)),
        24,
      ),
      [0, 0, 0],
    );
    part(
      cup,
      new T.MeshStandardMaterial({
        map: texture(256, 64, (g) => {
          g.fillStyle = "#8d1757";
          g.fillRect(0, 0, 256, 64);
          g.fillStyle = "#e9b9d1";
          for (const y of [6, 11, 53, 58]) g.fillRect(0, y, 256, 2);
          for (let x = 0; x < 256; x += 32) {
            g.beginPath();
            g.moveTo(x, 29);
            g.lineTo(x + 7, 19);
            g.lineTo(x + 14, 29);
            g.lineTo(x + 7, 38);
            g.fill();
            g.fillRect(x, 43, 23, 2);
          }
        }),
        roughness: 0.39,
      }),
      new T.CylinderGeometry(0.038, 0.038, 0.063, 32),
      [0, 0.054, 0],
    );
    part(
      cup,
      dark,
      new T.CylinderGeometry(0.046, 0.044, 0.021, 32),
      [0, 0.003, 0],
    );
    for (const s of [-1, 1])
      tube(
        cup,
        silver,
        0.008,
        [s * 0.035, 0.09, 0],
        [s * 0.098, 0.17, 0],
        [s * 0.113, 0.232, 0],
        [s * 0.1, 0.25, 0],
        [s * 0.076, 0.249, 0],
        [s * 0.034, 0.216, 0],
      );
    for (const [y, r] of [
      [0.016, 0.043],
      [0.079, 0.039],
      [0.101, 0.022],
      [0.145, 0.019],
      [0.223, 0.041],
    ]) {
      part(cup, silver, new T.TorusGeometry(r, 0.003, 6, 36), [
        0,
        y,
        0,
      ]).rotation.x = Math.PI / 2;
    }

    // Fine fluting on the bowl, a chased rim and an openwork gold finial.
    for (let i = 0; i < 18; i++) {
      const a = (i * PI) / 9;
      tube(
        cup,
        silver,
        0.0016,
        [0.022 * sin(a), 0.149, 0.022 * cos(a)],
        [0.034 * sin(a), 0.182, 0.034 * cos(a)],
        [0.035 * sin(a), 0.211, 0.035 * cos(a)],
      );
    }
    for (const y of [0.032, 0.068, 0.071, 0.213, 0.23]) {
      part(
        cup,
        silver,
        new T.TorusGeometry(
          y < 0.1 ? 0.038 : y < 0.22 ? 0.036 : 0.042,
          0.0016,
          5,
          30,
        ),
        [0, y, 0],
      ).rotation.x = PI / 2;
    }
    const crest = new T.Group();
    cup.add(crest);
    crest.position.y = 0.225;
    crest.rotation.z = -0.16;
    tube(crest, gold, 0.003, [0, -0.054, 0], [0, 0.014, 0], [0, 0.075, 0]);
    for (const side of [-1, 1]) {
      tube(
        crest,
        gold,
        0.003,
        [0, 0.005, 0],
        [side * 0.016, 0.024, 0],
        [side * 0.017, 0.052, 0],
        [0, 0.075, 0],
      );
      for (let i = 0; i < 4; i++) {
        const y = 0.011 + i * 0.011;
        oval(
          crest,
          gold,
          [side * 0.008, y + 0.009, 0],
          0.0045,
          0.012,
          0.003,
        ).rotation.z = -side * 0.67;
      }
    }
    return cup;
  }
  for (const cap of [false, true]) {
    const figure = new T.Group(),
      body = new T.Group();
    pair.add(figure);
    figure.position.x = cap ? 0.53 : -0.53;
    // Neutral floor-to-crown height excludes hair, cap and trophy.
    const standingHeight = 1.72 + 0.115;
    figure.scale.setScalar((cap ? 1.9 : 1.85) / standingHeight);
    const shirt = cap ? rust : print;
    // Rotate around the hips for the lean without changing standing height.
    const waist = new T.Group();
    figure.add(waist);
    waist.position.y = 0.95;
    if (cap) waist.rotation.x = 0.08;
    waist.rotation.z = cap ? 0.315 : -0.112;
    waist.add(body);
    body.position.y = -0.95;
    for (const s of [-1, 1]) {
      const x = s * (cap ? (s < 0 ? 0.24 : 0.31) : 0.124) - (cap ? 0 : 0.12),
        kneeBend = cap && s < 0 ? 0.078 : 0,
        knee = cap ? (s < 0 ? -0.286 : 0.177) : s * 0.102 - 0.013,
        sole = cap ? 0.024 : 0;
      const foot = new T.Group();
      foot.position.set(x, sole, 0);
      foot.rotation.y = cap ? (s < 0 ? -1.26 : 0.5) : s < 0 ? -0.3 : 0.78;
      figure.add(foot);
      footwear(foot, s, cap);
      const shin = (t: number) => lerp(x, knee, t);
      form(
        figure,
        skinTone,
        [
          [sole, x, 0.044, 0, 0],
          [sole, x, 0.044, 0.031, 0.097],
          [sole + 0.008, x, 0.053, 0.05, 0.114],
          [sole + 0.025, x, 0.054, 0.052, 0.116],
          [sole + 0.039, x, 0.043, 0.05, 0.105],
          [sole + 0.057, x, 0.018, 0.042, 0.078],
          [sole + 0.071, x, 0.007, 0.038, 0.062],
          [sole + 0.083, x, 0.003, 0.036, 0.054],
          [sole + 0.1, shin(0.02), 0.001, 0.034, 0.046],
          [sole + 0.13, shin(0.08), 0, 0.033, 0.041],
          [0.2, shin(0.22), -0.005, 0.037, 0.045],
          [0.265, shin(0.39), -0.009, 0.044, 0.056],
          [0.33, shin(0.55) - s * 0.004, -0.011, 0.055, 0.066],
          [0.382, shin(0.68), -0.008, 0.058, 0.068],
          [0.418, shin(0.77) + s * 0.002, 0.002, 0.056, 0.064],
          [0.456, shin(0.88), 0.014, 0.053, 0.059],
          [0.484, shin(0.95), 0.021, 0.055, 0.059],
          [0.51, knee, 0.025, 0.06, 0.061],
          [0.534, knee, 0.022, 0.061, 0.064],
          [0.558, knee * 0.98, 0.02, 0.059, 0.065],
          [0.603, knee * 0.94, 0.016, 0.064, 0.073],
          [0.698, lerp(knee, s * 0.1, 0.42), 0.005, 0.056, 0.064],
        ],
        "leg",
        s,
        foot.rotation.y,
        sole,
        kneeBend,
      );
      const hem = cap ? 0.605 + s * 0.012 : 0.657 - s * 0.017;
      const thigh = lerp(knee, s * 0.1, kneeBend ? 0.16 : 0.22);
      form(
        figure,
        cap ? dark : navy,
        [
          [hem + 0.012, thigh, 0.012, 0.067, 0.078],
          [hem, thigh, 0.012, 0.111, 0.115],
          [hem + 0.004, thigh, 0.012, 0.113, 0.117],
          [hem + 0.018, thigh, 0.011, 0.112, 0.115],
          [hem + 0.022, thigh, 0.011, 0.11, 0.114],
          [
            hem + 0.081,
            lerp(thigh, s * 0.1, 0.35),
            0.007,
            kneeBend ? 0.137 : 0.11,
            0.116,
          ],
          [
            0.82,
            s * 0.1 - (cap ? kneeBend * 0.52 : 0.013),
            0,
            kneeBend ? 0.143 : 0.114,
            0.119,
          ],
          [0.904, s * 0.088, -0.004, 0.106, 0.118],
          [0.956, s * 0.081, -0.004, 0.096, 0.109],
          [1.01, s * 0.066, 0, 0.081, 0.094],
        ],
        "shorts",
        s,
        0,
        0,
        kneeBend,
      );
      const raised = !cap && s === -1;
      const behind = cap && s < 0;
      const arm = new T.Group();
      body.add(arm);
      arm.position.set(
        s * (behind ? 0.17 : 0.18),
        raised ? 1.475 : 1.467,
        behind ? -0.049 : 0,
      );
      arm.rotation.z = raised ? -1.61 : behind ? 0.065 : cap ? 0.246 : 0.162;
      if (behind) arm.rotation.x = 0.44;
      const cuff = cap ? -0.255 : raised ? -0.265 : -0.28;
      form(
        arm,
        shirt,
        [
          [cuff + 0.009, 0, 0, 0.051, 0.052],
          [cuff, 0, 0, 0.081, 0.084],
          [cuff + 0.004, 0, 0, 0.086, 0.088],
          [cuff + 0.019, 0, 0, 0.087, 0.09],
          [cuff + 0.025, 0, 0, 0.082, 0.086],
          [-0.191, 0, 0, 0.081, 0.086],
          [-0.115, 0, 0, 0.084, 0.093],
          [-0.066, 0, 0, 0.084, 0.096],
          [-0.028, -s * 0.002, 0, 0.081, 0.093],
          [0.009, -s * 0.008, 0, 0.074, 0.084],
          [0.036, -s * 0.017, 0, 0.061, 0.069],
          [0.052, -s * 0.03, 0, 0.05, 0.048],
          [0.061, -s * 0.051, 0, 0.021, 0.021],
          [0.062, -s * 0.061, 0, 0, 0],
        ],
        "sleeve",
        s,
      );
      if (raised) {
        form(
          body,
          skinTone,
          [
            [1.424, -0.485, -0.004, 0, 0],
            [1.43, -0.486, -0.004, 0.031, 0.033],
            [1.449, -0.488, -0.002, 0.055, 0.051],
            [1.48, -0.492, 0, 0.061, 0.059],
            [1.514, -0.493, 0.005, 0.058, 0.06],
            [1.55, -0.493, 0.015, 0.051, 0.054],
            [1.607, -0.485, 0.033, 0.052, 0.055],
            [1.69, -0.47, 0.057, 0.046, 0.049],
            [1.798, -0.449, 0.09, 0.032, 0.036],
            [1.825, -0.444, 0.098, 0.033, 0.037],
            [1.843, -0.437, 0.107, 0.043, 0.04],
            [1.858, -0.432, 0.108, 0.05, 0.042],
            [1.873, -0.438, 0.091, 0.043, 0.033],
            [1.898, -0.438, 0.079, 0.03, 0.022],
            [1.91, -0.438, 0.079, 0, 0],
          ],
          "arm",
        );
        // Cradle the foot of the cup. Thumb and fingertips rise along the
        // sides, leaving the central plaque visible between them.
        const cup = trophy(body);
        for (let i = 0; i < 4; i++) {
          const y = [0.002, 0.017, 0.033, 0.05][i];
          const r = 0.0076 + i * 0.00055;
          const tip = [-0.031, -0.027, -0.026, -0.032][i];
          const front = [0.039, 0.04, 0.038, 0.033][i];
          tube(
            cup,
            skin,
            r,
            [-0.022, -0.009 + i * 0.012, -0.033],
            [-0.044, y - 0.008, -0.021],
            [-0.053 + 0.002 * i, y + 0.002, 0.004],
            [-0.046 + 0.002 * i, y + 0.005, front * 0.7],
            [tip, y, front],
          );
          oval(cup, skin, [tip, y, front], r, r * 0.98, r);
          oval(
            cup,
            nail,
            [tip - 0.001, y + 0.001, front + r * 0.92],
            0.0054,
            0.0047,
            0.0013,
          ).rotation.z = -0.36;
        }
        tube(
          cup,
          skin,
          0.013,
          [0.015, -0.018, -0.012],
          [0.04, -0.009, 0],
          [0.053, 0.009, 0.011],
          [0.046, 0.033, 0.019],
          [0.039, 0.048, 0.022],
        );
        oval(cup, skin, [0.039, 0.048, 0.022], 0.013, 0.013, 0.013);
        oval(
          cup,
          nail,
          [0.043, 0.048, 0.033],
          0.007,
          0.008,
          0.0019,
        ).rotation.y = 0.36;
      } else {
        form(
          arm,
          skinTone,
          [
            [-0.701, 0, 0.059, 0, 0],
            [-0.689, 0, 0.059, 0.018, 0.039],
            [-0.666, 0, 0.057, 0.024, 0.044],
            [-0.638, 0, 0.055, 0.027, 0.039],
            [-0.61, 0, 0.052, 0.028, 0.033],
            [-0.581, 0, 0.048, 0.031, 0.035],
            [-0.493, 0.003 * s, 0.03, 0.043, 0.045],
            [-0.414, 0.004 * s, 0.012, 0.052, 0.054],
            [-0.368, 0, 0.003, 0.051, 0.052],
            [-0.338, 0, 0, 0.047, 0.052],
            [-0.315, 0, 0, 0.049, 0.054],
            [-0.281, 0, 0, 0.053, 0.056],
            [-0.218, 0, 0, 0.061, 0.065],
          ],
          "arm",
        );
        for (let i = 0; i < 4; i++) {
          const z = 0.029 + i * 0.0195;
          const tip = -0.757 + [0.022, 0.006, 0, 0.008][i];
          const r = i ? 0.0098 : 0.0085;
          const curl = (cap ? 0.036 : 0.022) * s;
          tube(
            arm,
            skin,
            r,
            [0, -0.669, z],
            [0.004 * s, -0.699, z],
            [-0.009 * s, tip + 0.014, z + 0.002],
            [-curl, tip, z + 0.004],
          );
          oval(arm, skin, [-curl, tip, z + 0.004], r, r, r);
        }
        tube(
          arm,
          skin,
          0.0125,
          [-s * 0.009, -0.637, 0.078],
          [-s * 0.022, -0.662, 0.099],
          [-s * 0.03, -0.695, 0.103],
        );
        oval(arm, skin, [-s * 0.03, -0.695, 0.103], 0.0125, 0.0125, 0.0125);
        if (!cap) {
          part(
            arm,
            navy,
            new T.CylinderGeometry(0.035, 0.035, 0.024, 24),
            [0, -0.599, 0.05],
          );
          const watch = new T.Group();
          arm.add(watch);
          watch.position.set(0.021, -0.599, 0.078);
          watch.rotation.y = 0.63;
          part(
            watch,
            silver,
            new T.CylinderGeometry(0.021, 0.021, 0.008, 24),
            [0, 0, 0],
          ).rotation.x = PI / 2;
          part(watch, dark, new T.CircleGeometry(0.018, 24), [0, 0, 0.0045]);
          tube(
            watch,
            white,
            0.0009,
            [-0.009, 0.006, 0.005],
            [0, 0, 0.005],
            [0.004, 0.013, 0.005],
          );
        } else if (!behind) {
          part(
            arm,
            silver,
            new T.TorusGeometry(0.036, 0.0034, 6, 28),
            [0, -0.598, 0.05],
          ).rotation.x = PI / 2 + 0.11;
          tube(
            arm,
            silver,
            0.002,
            [0.03, -0.598, 0.07],
            [0.041, -0.607, 0.076],
            [0.041, -0.627, 0.068],
          );
        }
      }
    }
    outfit(body, cap, shirt, skin, cap ? button : white);
    portrait(body, cap, face, skin, silver);
  }
  batch(pair);
  finishFigures(pair);
  pair.position.set(3.43, 0, 3.15);
  pair.rotation.y = 0.56;
  return pair;
}
