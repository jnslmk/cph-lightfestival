// Timber benches west of the trailer, read from gallery 01: a boxed base under
// an overhanging plank seat, with a second row nearer the quay. Metres.
export type Bench = { x: number; z: number; length: number; yaw: number };
export type Part = {
  kind: "core" | "board" | "seat";
  at: [number, number, number];
  size: [number, number, number];
};
export const benches: Bench[] = [
  { x: -7.04, z: 4.61, length: 2.8, yaw: 0.006 },
  { x: -7.95, z: 4.57, length: 2.8, yaw: -0.009 },
  { x: -8.86, z: 4.63, length: 2.8, yaw: 0.004 },
  { x: -9.77, z: 4.6, length: 2.8, yaw: 0.011 },
  { x: -10.68, z: 4.64, length: 2.8, yaw: -0.005 },
  { x: -8.86, z: 0.78, length: 2.2, yaw: -0.008 },
  { x: -9.77, z: 0.74, length: 2.2, yaw: 0.007 },
  { x: -10.68, z: 0.79, length: 2.2, yaw: 0.003 },
];
export const seatWidth = 0.527;

// Every board stands proud of the core or clear of its neighbour. Sharing a face
// plane between two materials makes them flicker as the camera moves.
export function parts({ length }: Bench): Part[] {
  const body = length - 0.1;
  const list: Part[] = [
    { kind: "core", at: [0, 0.195, 0], size: [0.4, 0.39, body - 0.01] },
  ];
  for (let row = 0; row < 3; row++) {
    const y = 0.111 + row * 0.11;
    for (const s of [-1, 1]) {
      list.push(
        { kind: "board", at: [s * 0.216, y, 0], size: [0.028, 0.102, body] },
        {
          kind: "board",
          at: [0, y, s * (body / 2 + 0.016)],
          size: [0.466, 0.102, 0.028],
        },
      );
    }
  }
  // Four seat planks, each cut once, with the butt joints staggered.
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.134;
    const cut = length * [0.13, -0.17, 0.05, -0.09][i];
    for (const [a, b] of [
      [-length / 2, cut - 0.002],
      [cut + 0.002, length / 2],
    ])
      list.push({
        kind: "seat",
        at: [x, 0.416, (a + b) / 2],
        size: [0.125, 0.046, b - a],
      });
  }
  return list;
}
