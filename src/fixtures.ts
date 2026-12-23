import { Color } from "three";

// The 2025 tube layout, read from gallery 07, 11 and 01. Columns repeat in
// threes: two tubes, two tubes half a step higher, then a single one between.
export type Face = {
  yaw: number;
  origin: [number, number];
  width: number;
  columns: number;
  phase: number;
  // Half width kept clear for the glazed entrance and the service door.
  opening: number;
};
export type Column = { s: number; kind: number; color: Color };
export type Light = { at: [number, number, number]; color: Color };
export const tubeLength = 0.62;
export const standoff = 0.19;
export const faces: Face[] = [
  { yaw: 0, origin: [0, 1.219], width: 10, columns: 25, phase: 0, opening: 0 },
  {
    yaw: Math.PI,
    origin: [0, -1.219],
    width: 10,
    columns: 25,
    phase: 0,
    opening: 1.92,
  },
  {
    yaw: Math.PI / 2,
    origin: [5, 0],
    width: 2.438,
    columns: 7,
    phase: 1,
    opening: 0,
  },
  {
    yaw: -Math.PI / 2,
    origin: [-5, 0],
    width: 2.438,
    columns: 7,
    phase: 2,
    opening: 0.6,
  },
];
const heights = [[2.39, 1.04], [2.87, 1.51], [1.93]];
const palettes = [
  "#ffc414 #ff9a10 #ff6c10 #ff3e14 #ff1e1c #ff1448 #e81a9c #8a2cf0 #3040f0 #1468f0",
  "#ffe014 #a8ff18 #2cff52 #10ffa4 #10e6e0 #129cff #1470ff",
].map((p) => p.split(" ").map((c) => new Color(c)));

// Colour along the trailer, from the yellow door end (0) to the blue end (1).
export function gradient(t: number, back: boolean) {
  const stops = palettes[Number(back)];
  const v = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(Math.floor(v), stops.length - 2);
  return stops[i].clone().lerp(stops[i + 1], v - i);
}
// Face coordinates: s along the wall, y up, d outwards from the paint.
export function place(
  { yaw, origin }: Face,
  s: number,
  y: number,
  d: number,
): [number, number, number] {
  return [
    origin[0] + s * Math.cos(yaw) + d * Math.sin(yaw),
    y,
    origin[1] - s * Math.sin(yaw) + d * Math.cos(yaw),
  ];
}
export function pitch(face: Face) {
  return (face.width - 0.14) / (face.columns - 1);
}
export function columns(face: Face): Column[] {
  const list = [];
  for (let i = 0; i < face.columns; i++) {
    const s = (i - (face.columns - 1) / 2) * pitch(face);
    if (Math.abs(s) < face.opening) continue;
    const x = place(face, s, 0, 0)[0];
    list.push({
      s,
      kind: (i + face.phase) % 3,
      color: gradient(
        (x + 5) / 10,
        face.origin[1] < 0 || (face.origin[1] === 0 && x < 0),
      ),
    });
  }
  return list;
}
export function tubes(face: Face) {
  return columns(face).flatMap(({ s, kind, color }) =>
    heights[kind].map((y) => ({ s, y, color })),
  );
}
// Point samples along every tube, for baking.
export function samples(per: number): Light[] {
  return faces.flatMap((face) =>
    tubes(face).flatMap(({ s, y, color }) =>
      Array.from({ length: per }, (_, k) => ({
        at: place(face, s, y + ((k + 0.5) / per - 0.5) * tubeLength, standoff),
        color: color.clone().multiplyScalar(1 / per),
      })),
    ),
  );
}
