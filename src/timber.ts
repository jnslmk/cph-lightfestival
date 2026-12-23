import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { texture } from "./quay";
import type { Part } from "./seats";

// Weathered softwood, 2 m along the grain by 0.5 m across. Strokes wrap at every
// edge so each board can start anywhere in the tile.
function softwood(rand: () => number) {
  const map = texture(1024, 512, (g) => {
    g.fillStyle = "#b88f63";
    g.fillRect(0, 0, 1024, 512);
    function fibre(y: number, h: number, sway: number, style: string) {
      g.strokeStyle = style;
      g.lineWidth = h;
      const phase = rand() * 6.28;
      for (const dy of [-512, 0, 512]) {
        g.beginPath();
        for (let x = -8; x <= 1032; x += 8) {
          const a = (x / 1024) * 2 * Math.PI;
          g.lineTo(
            x,
            y +
              dy +
              sway * (Math.sin(a + phase) + 0.4 * Math.sin(a * 3 + phase)),
          );
        }
        g.stroke();
      }
    }
    // Broad tonal bands, then growth rings, then fine checks.
    for (let i = 0; i < 26; i++)
      fibre(
        rand() * 512,
        12 + rand() * 30,
        7,
        i % 2 ? "#6d553d20" : "#e6c08c2a",
      );
    for (let i = 0; i < 120; i++)
      fibre(
        rand() * 512,
        1.5 + rand() * 2.5,
        5,
        i % 3 ? "#57402b34" : "#eccb9a30",
      );
    for (let i = 0; i < 60; i++) {
      const x = rand() * 1024,
        y = rand() * 512,
        w = 60 + rand() * 240;
      g.fillStyle = "#33241a50";
      for (const dx of [-1024, 0]) g.fillRect(x + dx, y, w, 1.4);
    }
    for (let i = 0; i < 9; i++) {
      const x = 40 + rand() * 944,
        y = 20 + rand() * 472;
      for (let r = 4; r > 0; r--) {
        g.fillStyle = r === 1 ? "#33221788" : "#5c422c30";
        g.beginPath();
        g.ellipse(x, y, r * 5.5, r * 2.6, 0, 0, 7);
        g.fill();
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 16;
  return map;
}
// Bevelled board, textured along its longest side at a constant scale. Vertex
// colours carry the tone of each board and the darkening towards the ground.
export function board({ kind, at, size }: Part, rand: () => number) {
  const geo = new RoundedBoxGeometry(
    ...size,
    1,
    kind === "seat" ? 0.006 : 0.004,
  );
  const { position, uv } = geo.attributes;
  const along = size.indexOf(Math.max(...size));
  const du = rand(),
    dv = rand(),
    tone = (kind === "seat" ? 0.86 : 0.7) + rand() * 0.24,
    warmth = rand() * 0.08;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    // Six equal runs of vertices, in the order +x -x +y -y +z -z.
    const facing = Math.floor((i * 6) / position.count) >> 1;
    const cut = facing === along;
    const u = cut ? (facing + 1) % 3 : along;
    const v = 3 - facing - u;
    uv.setXY(i, du + p[u] / (cut ? 0.6 : 2), dv + p[v] / 0.5);
    const lift = Math.min(1, (p[1] + at[1]) / 0.38);
    const shade = tone * (cut ? 0.72 : 1) * (0.38 + 0.62 * lift);
    colors.set(
      [shade, shade * (0.94 - warmth), shade * (0.94 - 2 * warmth)],
      i * 3,
    );
  }
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  return geo;
}

let shared: T.MeshStandardMaterial | undefined;
export function timber() {
  let seed = 911;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return (shared ??= new T.MeshStandardMaterial({
    map: softwood(rand),
    vertexColors: true,
    roughness: 0.82,
  }));
}
