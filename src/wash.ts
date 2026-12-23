import * as T from "three";
import type { Rod } from "./outline";

// Light from the outline on the wall and the paving. The fittings never move,
// so how much each half tube adds to each cell is worked out once. A frame then
// only takes a weighted sum, which costs the browser well under a millisecond.
export const ground = { x: -9, z: 1.24, w: 18, d: 9, scale: 1.4 };
export const wall = { x: -5, y: 0.6, z: 1.223, w: 10, h: 2.7, scale: 2.2 };
type Grid = {
  data: Uint8Array;
  map: T.DataTexture;
  scale: number;
  start: Uint32Array;
  from: Uint16Array;
  weight: Float32Array;
};
const curve = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 0.65);

function grid(
  w: number,
  h: number,
  scale: number,
  lamps: number[][],
  weigh: (u: number, v: number, lamp: number[]) => number,
): Grid {
  const start = new Uint32Array(w * h + 1);
  const from: number[] = [],
    weight: number[] = [];
  for (let j = 0; j < w * h; j++) {
    const u = ((j % w) + 0.5) / w,
      v = (Math.floor(j / w) + 0.5) / h;
    lamps.forEach((lamp, i) => {
      const e = weigh(u, v, lamp);
      if (e < 0.0012) return;
      from.push(i);
      weight.push(e);
    });
    start[j + 1] = from.length;
  }
  const data = new Uint8Array(w * h * 4);
  const map = new T.DataTexture(data, w, h);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return {
    data,
    map,
    scale,
    start,
    from: Uint16Array.from(from),
    weight: Float32Array.from(weight),
  };
}

export function wash(rows: Rod[]) {
  // Two emitters per tube, each the mean of half of its cells.
  const lamps: number[][] = [],
    spans: [number, number][] = [];
  let first = 0;
  for (const { a, b, cells } of rows) {
    const half = cells / 2;
    for (const k of [0, 1]) {
      lamps.push(a.map((v, i) => v + (b[i] - v) * (0.25 + 0.5 * k)));
      spans.push([
        first + Math.floor(k * half),
        first + Math.ceil((k + 1) * half),
      ]);
    }
    first += cells;
  }
  const grids = [
    grid(80, 22, wall.scale, lamps, (u, v, [x, y, z]) => {
      const n = z - wall.z;
      const r =
        (x - wall.x - u * wall.w) ** 2 + (y - wall.y - v * wall.h) ** 2 + n * n;
      return n > 1.6 ? 0 : (0.034 * n) / (r * Math.sqrt(r) + 0.004);
    }),
    grid(40, 20, ground.scale, lamps, (u, v, [x, y, z]) => {
      const r =
        (x - ground.x - u * ground.w) ** 2 +
        (z - ground.z - v * ground.d) ** 2 +
        y * y;
      // The container shades what hangs over it or behind it.
      const near = ground.z + v * ground.d;
      const over = z < ground.z ? y - (y * (ground.z - z)) / (near - z) : 9;
      const open = Math.min(1, Math.max(0, (over - 3.2) / 0.3));
      return (open * 0.05 * y) / (r * Math.sqrt(r) + 0.02);
    }),
  ];
  const light = new Float32Array(lamps.length * 3);
  return {
    wall: grids[0].map,
    ground: grids[1].map,
    load(frame: Uint8Array) {
      spans.forEach(([from, to], i) => {
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          for (let k = from; k < to; k++) sum += curve[frame[k * 3 + c]];
          light[i * 3 + c] = sum / (to - from);
        }
      });
      for (const { data, map, scale, start, from, weight } of grids) {
        for (let j = 0; j + 1 < start.length; j++) {
          let r = 0,
            g = 0,
            b = 0;
          for (let k = start[j]; k < start[j + 1]; k++) {
            const i = from[k] * 3,
              w = weight[k];
            r += light[i] * w;
            g += light[i + 1] * w;
            b += light[i + 2] * w;
          }
          // Square roots spend the eight bits on the dark end.
          data[j * 4] = 255 * Math.min(1, Math.sqrt(r / scale));
          data[j * 4 + 1] = 255 * Math.min(1, Math.sqrt(g / scale));
          data[j * 4 + 2] = 255 * Math.min(1, Math.sqrt(b / scale));
        }
        map.needsUpdate = true;
      }
    },
  };
}
