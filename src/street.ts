import * as T from "three";
import { batch, texture } from "./quay";

type Rand = () => number;
const storeys = 4,
  bays = 9;

// Havnegade behind the site: 26 by 14 m of brick or render, windows with their
// own rooms behind them, and shops under a stone cornice.
function front(kind: number, rand: Rand) {
  const map = texture(2048, 1103, (g) => {
    const m = 2048 / 26,
      h = g.canvas.height;
    const [wall, dark, stone] = [
      ["#3a211c", "#1d100e", "#6a5a4e"],
      ["#46392d", "#241c16", "#70624f"],
      ["#2b2023", "#150f12", "#5b5350"],
    ][kind];
    g.fillStyle = wall;
    g.fillRect(0, 0, 2048, h);
    if (kind !== 1)
      for (let y = 0; y < h; y += 5)
        for (let x = (y % 10) * 1.8; x < 2048; x += 18) {
          const v = rand();
          g.fillStyle = v < 0.5 ? dark + "55" : stone + "20";
          g.fillRect(x, y, 16, 4);
        }
    for (let i = 0; i < 150; i++) {
      g.fillStyle = "rgba(0,0,0," + rand() * 0.16 + ")";
      g.fillRect(rand() * 2048, rand() * h, 4 + rand() * 60, 60 + rand() * 300);
    }
    // Street lamps wash up the lower storeys.
    const wash = g.createLinearGradient(0, h, 0, h * 0.35);
    wash.addColorStop(0, "#ffa04a5c");
    wash.addColorStop(1, "#ffa04a00");
    g.fillStyle = wash;
    g.fillRect(0, 0, 2048, h);
    function room(x: number, y: number, w: number, k: number, arch: boolean) {
      const lit = rand() < 0.36;
      g.save();
      g.beginPath();
      if (arch) {
        g.moveTo(x, y + k);
        g.lineTo(x, y + w / 2);
        g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
        g.lineTo(x + w, y + k);
      } else g.rect(x, y, w, k);
      g.closePath();
      g.strokeStyle = stone;
      g.lineWidth = 9;
      g.stroke();
      g.clip();
      if (lit) {
        const warm = ["#ffd08a", "#ffb566", "#ffe2b0", "#f2a050"][
          Math.floor(rand() * 4)
        ];
        const glow = g.createRadialGradient(
          x + w * (0.25 + rand() * 0.5),
          y + k * (0.15 + rand() * 0.3),
          2,
          x + w / 2,
          y + k / 2,
          k * 0.85,
        );
        glow.addColorStop(0, "#fff3d8");
        glow.addColorStop(0.25, warm);
        glow.addColorStop(1, "#5c3116");
        g.fillStyle = glow;
        g.fillRect(x, y, w, k);
        // Curtains, furniture and plants in silhouette.
        g.fillStyle = "#3a1e1488";
        const pull = rand() * 0.3;
        g.fillRect(x, y, w * pull, k);
        g.fillRect(x + w * (1 - pull), y, w * pull, k);
        g.fillStyle = "#22120dcc";
        for (let i = 0; i < 3; i++) {
          const t = rand() * k * 0.32;
          g.fillRect(x + rand() * w, y + k - t, 4 + rand() * 15, t);
        }
      } else {
        const pane = g.createLinearGradient(x, y, x + w, y + k);
        pane.addColorStop(0, "#1c2430");
        pane.addColorStop(0.5, "#0d1017");
        pane.addColorStop(1, "#221a17");
        g.fillStyle = pane;
        g.fillRect(x, y, w, k);
      }
      g.fillStyle = "#a69c8e";
      g.fillRect(x + w / 2 - 2, y, 4, k);
      for (const t of [0.3, 0.65]) g.fillRect(x, y + k * t, w, 3);
      g.fillStyle = "#00000059";
      g.fillRect(x, y, w, 7);
      g.fillRect(x, y, 5, k);
      g.restore();
      g.fillStyle = stone;
      g.fillRect(x - 10, y + k + 3, w + 20, 8);
      g.fillStyle = "#00000070";
      g.fillRect(x - 10, y + k + 11, w + 20, 6);
    }
    const step = 2048 / bays;
    for (let f = 0; f < storeys; f++) {
      const y = 0.5 * m + f * 2.65 * m;
      for (let i = 0; i < bays; i++)
        room(
          i * step + step / 2 - 0.52 * m,
          y,
          1.04 * m,
          1.72 * m,
          kind !== 1 && f === 1,
        );
      g.fillStyle = "#00000050";
      g.fillRect(0, y + 2.28 * m, 2048, 5);
    }
    const base = h - 3.05 * m;
    g.fillStyle = stone;
    g.fillRect(0, base - 20, 2048, 22);
    g.fillStyle = "#5d5148";
    g.fillRect(0, base + 2, 2048, h);
    g.fillStyle = "#2b2420";
    for (let y = base + 30; y < h; y += 34) g.fillRect(0, y, 2048, 3);
    for (let i = 0; i < bays; i++)
      room(i * step + step * 0.17, base + 0.45 * m, step * 0.66, 2.5 * m, true);
    g.fillStyle = "#1b1613";
    g.fillRect(0, h - 26, 2048, 26);
  });
  map.anisotropy = 8;
  return map;
}

function terraces(group: T.Group, rand: Rand) {
  const fronts = [0, 1, 2].map(
    (k) => new T.MeshBasicMaterial({ map: front(k, rand) }),
  );
  const slate = new T.MeshBasicMaterial({ color: 0x0e1017 });
  const trim = new T.MeshBasicMaterial({ color: 0x2c2622 });
  const panes = [0xffcf8a, 0x141a24, 0x141a24].map(
    (color) => new T.MeshBasicMaterial({ color }),
  );
  function row(at: (o: T.Object3D, along: number, setback: number) => void) {
    for (let i = -5; i <= 5; i++) {
      const block = new T.Group();
      const put = (
        w: number,
        h: number,
        d: number,
        x: number,
        y: number,
        z: number,
        m: T.Material,
      ) => {
        const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m);
        mesh.position.set(x, y, z);
        block.add(mesh);
        return mesh;
      };
      const h = 14 + ((i + 5) % 3) * 0.5;
      const wall = new T.Mesh(new T.PlaneGeometry(26, h), fronts[(i + 6) % 3]);
      wall.position.set(0, h / 2, 0);
      block.add(wall);
      put(26.2, 0.32, 0.7, 0, h, 0.2, trim);
      // Steep mansard with a row of dormers and chimneys on the party walls.
      const roof = put(26, 3.6, 10, 0, h + 1.8, -5, slate);
      const pos = roof.geometry.attributes.position;
      for (let v = 0; v < pos.count; v++)
        if (pos.getY(v) > 0) pos.setZ(v, pos.getZ(v) * 0.62);
      for (let k = -4; k <= 4; k++) {
        if ((k + i) % 2 === 0) continue;
        put(1.5, 1.9, 1.8, k * 2.85, h + 1.45, -0.6, trim);
        put(
          1.05,
          1.3,
          0.04,
          k * 2.85,
          h + 1.45,
          0.33,
          panes[Math.floor(rand() * 3)],
        );
        put(0.05, 1.3, 0.05, k * 2.85, h + 1.45, 0.36, trim);
        put(1.8, 0.14, 2.1, k * 2.85, h + 2.45, -0.6, slate);
      }
      for (const x of [-12.4, 4.2])
        put(1.5, 2.2, 0.9, x, h + 4.2, -5 + rand(), trim);
      at(block, i * 26, rand() * 0.6);
      group.add(block);
    }
  }
  row((o, along, setback) => {
    o.position.set(along, 0, 31 + setback);
    o.rotation.y = Math.PI;
  });
  for (const side of [-1, 1])
    row((o, along, setback) => {
      o.position.set(side * (146 + setback), 0, along);
      o.rotation.y = (-side * Math.PI) / 2;
    });
}

// Bare winter trees still holding some rust-coloured leaves.
function trees(group: T.Group, rand: Rand) {
  const bark = new T.MeshBasicMaterial({ color: 0x1c1310 });
  const leaf = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const up = new T.Vector3(0, 1, 0);
  for (const [x, z, size] of [
    [-13, 20.4, 1],
    [-31, 20, 1.15],
    [6.5, 20.2, 1.08],
    [24, 20.5, 0.95],
    [43, 20.1, 1.1],
  ]) {
    const spots: number[] = [],
      tints: number[] = [];
    const grow = (
      from: T.Vector3,
      dir: T.Vector3,
      length: number,
      r: number,
    ) => {
      const to = from.clone().addScaledVector(dir, length);
      const limb = new T.Mesh(
        new T.CylinderGeometry(r * 0.62, r, length, r > 0.04 ? 7 : 4, 1, true),
        bark,
      );
      limb.position.copy(from).add(to).multiplyScalar(0.5);
      limb.quaternion.setFromUnitVectors(up, dir);
      group.add(limb);
      if (length < 1.1)
        for (let i = 0; i < 9; i++) {
          const c = from.clone().lerp(to, rand());
          const s = 0.05 + rand() * 0.06,
            turn = rand() * 6.28;
          const a = Math.cos(turn) * s,
            b = Math.sin(turn) * s,
            drop = rand() * 0.24;
          c.y -= drop;
          c.x += (rand() - 0.5) * 0.3;
          spots.push(c.x - a, c.y, c.z - b, c.x + a, c.y + s, c.z + b);
          spots.push(c.x + a * 0.3, c.y - s * 1.6, c.z - b);
          const v = 0.28 + rand() * 0.55;
          for (let k = 0; k < 3; k++) tints.push(0.42 * v, 0.13 * v, 0.045 * v);
        }
      if (length < 0.6) return;
      const count = length > 1.6 ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const next = dir
          .clone()
          .add(
            new T.Vector3(
              rand() - 0.5,
              rand() * 0.35,
              rand() - 0.5,
            ).multiplyScalar(1.45),
          )
          .normalize();
        grow(
          from.clone().lerp(to, 0.72 + 0.28 * rand()),
          next,
          length * (0.56 + 0.18 * rand()),
          r * 0.55,
        );
      }
    };
    grow(new T.Vector3(x, 0, z), up, 2.5 * size, 0.13 * size);
    const leaves = new T.BufferGeometry();
    leaves.setAttribute("position", new T.Float32BufferAttribute(spots, 3));
    leaves.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
    group.add(new T.Mesh(leaves, leaf));
  }
}

function cars(group: T.Group, rand: Rand) {
  const outline = new T.Shape();
  outline.moveTo(-2.15, 0.32).lineTo(-2.2, 0.72).lineTo(-1.95, 0.9);
  outline.lineTo(-1.25, 0.98).lineTo(-0.62, 1.42).lineTo(0.75, 1.46);
  outline.lineTo(1.5, 1.02).lineTo(2.1, 0.95).lineTo(2.2, 0.6);
  outline.lineTo(2.12, 0.32).closePath();
  const cabin = new T.Shape();
  cabin.moveTo(-1.08, 1.0).lineTo(-0.56, 1.36).lineTo(0.7, 1.39);
  cabin.lineTo(1.3, 1.02).closePath();
  const body = new T.ExtrudeGeometry(outline, {
    depth: 1.56,
    bevelSize: 0.09,
    bevelThickness: 0.11,
    bevelSegments: 3,
  }).translate(0, 0, -0.78);
  const windows = new T.ExtrudeGeometry(cabin, {
    depth: 1.81,
    bevelEnabled: false,
  }).translate(0, 0, -0.905);
  const wheel = new T.CylinderGeometry(0.32, 0.32, 0.24, 24).rotateX(
    Math.PI / 2,
  );
  const hub = new T.CylinderGeometry(0.2, 0.2, 0.26, 12).rotateX(Math.PI / 2);
  const paints = [0x2a2d34, 0x4a1512, 0x565b61, 0x13161c].map(
    (color) =>
      new T.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.4 }),
  );
  const glass = new T.MeshStandardMaterial({
    color: 0x07090d,
    roughness: 0.08,
  });
  const rubber = new T.MeshStandardMaterial({ color: 0x0d0c0e });
  const alloy = new T.MeshStandardMaterial({ color: 0x73777c, roughness: 0.4 });
  const tail = new T.MeshBasicMaterial({ color: 0x4d0805 });
  let x = -38;
  for (let i = 0; i < 13; i++) {
    x += 5.1 + (rand() < 0.3 ? 5 : rand());
    const car = new T.Group();
    const add = (geo: T.BufferGeometry, m: T.Material, a = 0, b = 0, c = 0) => {
      const mesh = new T.Mesh(geo, m);
      mesh.position.set(a, b, c);
      car.add(mesh);
    };
    add(body, paints[i % 4]);
    add(windows, glass);
    for (const a of [-1.32, 1.36])
      for (const c of [-0.78, 0.78]) {
        add(wheel, rubber, a, 0.32, c);
        add(hub, alloy, a, 0.32, c);
      }
    for (const c of [-0.6, 0.6])
      add(new T.BoxGeometry(0.05, 0.13, 0.3), tail, 2.25, 0.78, c);
    car.position.set(x, 0, 23.2);
    car.rotation.y = i % 3 ? 0 : Math.PI;
    group.add(car);
  }
}

export function street(scene: T.Scene) {
  let seed = 5077;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const group = new T.Group();
  terraces(group, rand);
  trees(group, rand);
  cars(group, rand);
  batch(group);
  scene.add(group);
}
