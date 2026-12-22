import * as T from "three";
import { texture } from "./quay";

// Shared across the waterfront geometry and the water shader. Each row of
// windows contributes to the reflection under its own building.
export function waterfront(city: T.Group, rand: () => number) {
  const shore = texture(4096, 256, (g) => {
    for (let i = 0; i < 16; i++) {
      const start = i * 256;
      g.fillStyle = ["#332e2b", "#414147", "#262936", "#3b3430"][i % 4];
      g.fillRect(start, 0, 256, 256);
      const count = 9 + (i % 5);
      for (let row = 0; row < 4; row++) {
        for (let j = 0; j < count; j++) {
          const x = start + (j * 248) / count + 8,
            y = 14 + row * 58;
          const w = (126 + 32 * Math.sin(i)) / count;
          g.fillStyle = "#151a24";
          g.fillRect(x - 2, y - 2, w + 4, 42);
          const lit = rand() < 0.38;
          g.fillStyle = lit
            ? ["#ffd298", "#dda264", "#8b684b", "#ffdaab", "#dfb66f"][
                Math.floor(rand() * 5)
              ]
            : "#1c202c";
          g.fillRect(x, y, w, 36);
          g.fillStyle = "#151521b0";
          g.fillRect(x, y, w, rand() * 17);
          if (rand() < 0.65) g.fillRect(x + w * 0.6, y, w * 0.4, 36);
          g.fillStyle = "#141826";
          g.fillRect(x + w * 0.44, y, 1.3, 36);
          g.fillRect(x, y + 15, w, 1.3);
          if ((j + row * i) % 3 === 1) {
            g.fillStyle = "#151620b0";
            g.fillRect(x - 4, y + 27, w + 8, 15);
            g.fillStyle = "#504747";
            g.fillRect(x - 4, y + 26, w + 8, 1);
          }
        }
      }
      g.fillStyle = "#181b26";
      g.fillRect(start, 237, 256, 19);
      for (let j = 0; j < 90; j++) {
        g.fillStyle = "rgba(2,8,17," + rand() * 0.21 + ")";
        g.fillRect(start + rand() * 249, rand() * 200, rand() * 7, 110);
      }
    }
  });
  const wall = new T.MeshBasicMaterial({ map: shore });
  const slate = new T.MeshBasicMaterial({ color: 0x101622 });
  const sill = new T.MeshBasicMaterial({ color: 0x26242a });
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * 22,
      h = [9, 8, 11, 12, 10, 9, 13, 9, 12][i % 9],
      z = -86 - rand() * 4;
    const face = new T.BoxGeometry(21.86, h, 14);
    const uv = face.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setX(v, (i + uv.getX(v)) / 16);
    const o = new T.Mesh(face, wall);
    o.position.set(x, h * 0.5, z - 7);
    city.add(o);
    const roof = new T.BoxGeometry(22.3, 3.8, 14.4);
    const pos = roof.attributes.position;
    for (let v = 0; v < pos.count; v++)
      if (pos.getY(v) > 0) pos.setZ(v, pos.getZ(v) * 0.12);
    const top = new T.Mesh(roof, slate);
    top.position.set(x, h + 1.9, z - 7);
    city.add(top);
    for (let j = -4; j <= 4; j++) {
      const dormer = new T.Mesh(new T.BoxGeometry(1.05, 1.25, 1.7), sill);
      dormer.position.set(x + j * 2.35, h + 0.48, z - 1.6);
      city.add(dormer);
      if ((j + 2 * i) % 4 === 0) {
        const shaft = new T.Mesh(new T.BoxGeometry(1.6, h + 0.34, 1.3), sill);
        shaft.position.set(x + j * 2.35, h / 2, z + 0.54);
        city.add(shaft);
        continue;
      }
      if ((i + j) % 3 === 0) continue;
      for (let k = 0; k < 3; k++) {
        const deck = new T.Mesh(new T.BoxGeometry(2.15, 0.16, 1.13), slate);
        deck.position.set(x + j * 2.35, 0.96 + h * 0.23 * k, z + 0.46);
        city.add(deck);
        const guard = new T.Mesh(new T.BoxGeometry(2.15, 0.058, 0.056), slate);
        guard.position.copy(deck.position).add(new T.Vector3(0, 0.82, 0.52));
        city.add(guard);
        for (const s of [-1, 1]) {
          const rail = new T.Mesh(new T.BoxGeometry(0.048, 0.89, 0.053), slate);
          rail.position.copy(deck.position).add(new T.Vector3(s, 0.42, 0.52));
          city.add(rail);
        }
      }
    }
  }
  return shore;
}
