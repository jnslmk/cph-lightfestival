import { festivalDuo } from "./duo";
import { chassis } from "./chassis";
import { pavingShadows } from "./shadows";
import { visitor } from "./visitor";
import { promenade } from "./promenade";
import * as T from "three";
import { line } from "./game";
import { batch, quay, texture } from "./quay";

const palettes = [
  ["#ffb300", "#ee3d00", "#f50030", "#ff008c", "#5300fa", "#0077ff"],
  ["#edff00", "#61ff00", "#00ed68", "#00fdb2", "#00dbea", "#0077ff"],
];
function color(t: number, side: number) {
  const stops = palettes[side],
    v = t * (stops.length - 1),
    i = Math.floor(v);
  return new T.Color(stops[i]).lerp(
    new T.Color(stops[Math.min(i + 1, stops.length - 1)]),
    v - i,
  );
}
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
function wall(width: number, side: number, end: number) {
  return texture(width * 180, 500, (g) => {
    const w = g.canvas.width;
    const grad = g.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i < 101; i++) {
      const t = end ? (end === 1 ? 1 : 0) : side ? 1 - i / 100 : i / 100;
      grad.addColorStop(i / 100, color(t, side).getStyle());
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, w, 500);
    g.fillStyle = "rgba(0,0,10,.64)";
    g.fillRect(0, 0, w, 500);
    // Narrow strips of occlusion, slotted fixing channels and colour reflected
    // from neighbouring tubes break up the flat paint behind the rails.
    const spacing = (w - 25) / (end ? 5 : 24);
    for (let i = 0; i < (end ? 6 : 25); i++) {
      const x = 12.5 + i * spacing;
      const shade = g.createLinearGradient(x - 23, 0, x + 24, 0);
      shade.addColorStop(0, "#00000a00");
      shade.addColorStop(0.4, "#050112a8");
      shade.addColorStop(0.64, "#05031086");
      shade.addColorStop(1, "#00000800");
      g.fillStyle = shade;
      g.fillRect(x - 23, 0, 47, 500);
      g.fillStyle = "#ffffff26";
      g.fillRect(x + 10, 1, 1.3, 497);
      g.fillStyle = "#06061965";
      for (let y = 5; y < 500; y += 18) g.fillRect(x + 7, y, 3, 7);
    }
    g.fillStyle = "#ffffff65";
    if (end !== -1) {
      const cx = end ? w / 2 : w * 0.18;
      g.font = "bold 118px Arial";
      g.textAlign = "center";
      g.fillText("GNIST", cx, 362);
      for (let i = 0; i < 4; i++) {
        g.save();
        g.translate(cx + (i - 1.5) * 93, 135 + Math.abs(i - 1.5) * 48);
        g.rotate([0.15, 0.84, -0.84, -0.15][i]);
        g.fillRect(-53, -10, 106, 20);
        g.restore();
      }
    }
    if (!end) {
      g.translate(w * 0.805, 250);
      g.rotate(-0.8);
      g.textAlign = "center";
      g.font = "44px Arial";
      g.fillText("T I E T G E N", 0, -32);
      g.fillText("F O N D E N", 0, 42);
    }
  });
}
export function site(scene: T.Scene, shell: T.Group, config: typeof line) {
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
  history.add(person);
  for (const [x, y, z, c, power] of [
    [-2.8, 1.2, 1.6, 0xff3610, 2],
    [-1.9, 1, 1.75, 0xff0055, 1.7],
    [-6.3, 1.9, 3.8, 0xffaa24, 6],
    [1.6, 1.4, 2.4, 0xff1166, 3],
    [5.75, 1.9, 0, 0x007bff, 3],
  ]) {
    const light = new T.PointLight(c, power, 3.8);
    light.position.set(x, y, z);
    history.add(light);
  }
  const palette = texture(256, 2, (g) => {
    for (let i = 0; i < 256; i++)
      for (let j = 0; j < 2; j++) {
        g.fillStyle = color(i / 255, j).getStyle();
        g.fillRect(i, j, 1, 1);
      }
  });
  const u = quay(scene, palette, shadows);
  u.span.value = config.span;
  const black = new T.MeshStandardMaterial({
    color: 0x1d1922,
    roughness: 0.36,
    metalness: 0.55,
  });
  const clip = new T.MeshStandardMaterial({ color: 0x918984, metalness: 0.4 });

  const lamps = new T.Group();
  const bloom = glow(0xffffff, 1);
  bloom.vertexColors = true;
  function aura(
    face: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    tint: T.Color,
    opacity: number,
  ) {
    const quad = panel(face, x, y, z, w, h, bloom);
    const c = tint.clone().multiplyScalar(opacity).toArray();
    quad.geometry.setAttribute(
      "color",
      new T.Float32BufferAttribute([...c, ...c, ...c, ...c], 3),
    );
  }
  for (let f = 0; f < 4; f++) {
    const face = new T.Group(),
      end = [0, 0, 1, -1][f],
      side = Number(f === 1 || f === 3);
    const width = end ? 2.438 : 10,
      n = end ? 6 : 25;
    face.rotation.y = [0, Math.PI, Math.PI / 2, -Math.PI / 2][f];
    face.position.set(end * 5, 0, end ? 0 : f ? -1.219 : 1.219);
    lamps.add(face);
    panel(
      face,
      0,
      1.95,
      0.002,
      width,
      2.69,
      new T.MeshBasicMaterial({ map: wall(width, side, end) }),
    );
    for (const y of [0.65, 3.32])
      box(face, 0, y, 0.102, width, 0.035, 0.038, black);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * (width - 0.14);
      if ((f === 1 && Math.abs(x) < 1.86) || (f === 3 && Math.abs(x) < 0.57))
        continue;
      const tint = color(
        end ? Number(end > 0) : side ? 1 - i / (n - 1) : i / (n - 1),
        side,
      );
      // Rails stand proud of the panel so the tubes overlap in oblique views.
      box(face, x, 2, 0.09, 0.062, 2.7, 0.03, black);
      box(face, x, 2, 0.125, 0.015, 2.76, 0.033, clip);
      box(face, x + 0.037, 2, 0.092, 0.008, 2.76, 0.038, clip);
      for (const y of [0.72, 3.24]) {
        box(face, x, y, 0.113, 0.087, 0.11, 0.071, black);
        box(face, x, y, 0.155, 0.029, 0.028, 0.021, clip);
      }

      box(face, x, 3.33, 0.06, 0.086, 0.084, 0.17, black);
      const cover = basic(tint.clone().multiplyScalar(1.7));
      const cores = basic(tint.clone().multiplyScalar(4.6).addScalar(0.96));
      for (let k = 0; k < 2; k++) {
        const y = 1.07 + [0, 0.42, 0.84, 0.42][i % 4] + k * 0.84;
        for (const s of [-1, 1]) {
          box(face, x, y + s * 0.31, 0.192, 0.082, 0.026, 0.067, clip);
          box(face, x, y + s * 0.364, 0.167, 0.029, 0.037, 0.036, black);
        }
        box(face, x, y, 0.148, 0.08, 0.712, 0.068, clip);
        const tube = new T.Mesh(
          new T.CylinderGeometry(0.032, 0.032, 0.625, 12),
          cover,
        );
        tube.position.set(x, y, 0.19);
        face.add(tube);
        const core = new T.Mesh(
          new T.CylinderGeometry(0.022, 0.022, 0.59, 12),
          cores,
        );
        core.position.set(x, y, 0.208);
        face.add(core);
        for (const s of [-1, 1])
          box(face, x, y + 0.347 * s, 0.186, 0.078, 0.045, 0.089, black);
        aura(face, x, y, 0.011, 0.72, 1.91, tint, 0.47);
        aura(face, x, y, 0.235, 0.23, 1.26, tint, 1.18);
        aura(face, x, y, 0.24, 1.45, 2.44, tint, 0.097);
      }
    }
  }
  const sign = texture(512, 96, (g) => {
    g.font = "bold 64px Georgia";
    g.fillStyle = "#ff459f";
    g.fillText("SPARKS", 4, 74);
    g.fillStyle = "#ffcf58";
    g.font = "italic 64px Georgia";
    g.fillText("will fly", 296, 74);
  });
  panel(
    lamps,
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
  // Join plates, tie-down slots and reflectors on the galvanized chassis.
  const enamel = basic(0x201721);
  const reflector = basic(0xd63924);
  for (let i = -14; i <= 14; i++) {
    box(
      lamps,
      i * 0.329,
      0.526,
      1.007,
      0.09,
      0.04,
      0.025,
      i % 6 === 0 ? reflector : enamel,
    );
    if (i % 3 === 0)
      box(lamps, i * 0.329, 0.54, 1.005, 0.014, 0.14, 0.035, clip);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      box(
        lamps,
        0.41 * side + Math.sin(a) * 0.147,
        0.375 + Math.cos(a) * 0.147,
        1.128,
        0.028,
        0.028,
        0.032,
        clip,
      );
    }
    const brace = box(
      lamps,
      side * 4.29,
      0.29,
      1.04,
      0.065,
      0.63,
      0.043,
      black,
    );
    brace.rotation.z = side * 0.85;
    for (let i = 1; i <= 5; i++)
      box(
        lamps,
        side * (3.52 + i * 0.21),
        0.455,
        1.015,
        0.035,
        0.115,
        0.08,
        clip,
      );
  }
  box(lamps, 5.02, 0.52, 0, 0.04, 0.145, 2.38, clip);
  box(lamps, 5.05, 0.52, 0, 0.035, 0.126, 0.52, enamel);
  for (const s of [-1, 1])
    box(lamps, 5.06, 0.525, s * 0.98, 0.032, 0.09, 0.21, reflector);
  batch(lamps);
  history.add(lamps);
  for (const s of [-1, 1]) {
    for (const i of [-3.6, 3.6]) {
      const l = new T.PointLight(color(0.5 + i / 10, s === 1 ? 0 : 1), 5, 5);
      l.position.set(i, 1.52, s * 2.15);
      history.add(l);
    }
  }
  const entrance = new T.PointLight(0x00badb, 2.4, 3.8);
  entrance.position.set(0.56, 2.7, -2.66);
  history.add(entrance);
  const door = new T.PointLight(0xffcc00, 5, 4);
  door.position.set(-6, 2, 0);
  history.add(door);
  // Recessed opal channel. Its emitting face is projected by strip.ts.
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
    box(proposal, x, 1.42, 1.44, 0.012, 0.49, 0.02, basic(c));
    panel(proposal, x, 1.42, 1.47, 0.45, 1.1, glow(c, 0.36));
    const l = new T.PointLight(c, 3.8, 5);
    l.position.set(x, 1.55, 2.18);
    proposal.add(l);
  }
  return {
    history,
    duo,
    proposal,
    updateBeds: u.updateBeds,
    update: (d: boolean, t: number) => {
      u.mode.value = Number(d);
      u.clock.value = t;
    },
  };
}
