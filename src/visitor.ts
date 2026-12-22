import * as T from "three";
import { batch } from "./quay";

// Anonymous adult scale figure in winter clothes, facing along the promenade.
export function visitor() {
  const group = new T.Group();
  const fabric = (color: number) =>
    new T.MeshStandardMaterial({ color, roughness: 0.89 });
  const coat = fabric(0x924637),
    jeans = fabric(0x302538),
    boots = fabric(0x291e21);
  const knit = fabric(0x863934),
    scarf = fabric(0x332332),
    skin = fabric(0xb37c61);
  function volume(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    const mesh = new T.Mesh(new T.SphereGeometry(1, 16, 12), m);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.rotation.x = tilt;
    group.add(mesh);
  }
  for (const s of [-1, 1]) {
    const x = s * 0.093;
    volume(boots, x, 0.028, 0.14 * s + 0.044, 0.077, 0.026, 0.153);
    volume(knit, x, 0.189, 0.14 * s, 0.078, 0.028, 0.081);
    volume(boots, x, 0.074, 0.14 * s + 0.047, 0.073, 0.067, 0.15);
    volume(boots, x, 0.162, 0.14 * s, 0.078, 0.115, 0.085);
    volume(
      jeans,
      x,
      0.346,
      0.111 * s + 0.02,
      0.076,
      0.24,
      0.085,
      -s * 0.17 + 0.1,
    );
    volume(
      jeans,
      x,
      0.678,
      0.043 * s + 0.023,
      0.098,
      0.269,
      0.108,
      -s * 0.19 - 0.12,
    );
    volume(coat, s * 0.232, 1.278, 0.012, 0.087, 0.208, 0.096, -0.18 * s);
    volume(coat, s * 0.242, 1.01, 0.058 * s + 0.04, 0.078, 0.175, 0.082, -0.34);
    volume(
      boots,
      s * 0.25,
      0.867,
      0.069 * s + 0.095,
      0.049,
      0.097,
      0.062,
      -0.35,
    );
  }
  // Stitched parka hem, tapered torso and a slung canvas bag.
  const outline = [
    [0.235, 0.72],
    [0.25, 0.744],
    [0.235, 0.86],
    [0.215, 1.08],
    [0.219, 1.23],
    [0.238, 1.34],
    [0.195, 1.418],
    [0.112, 1.456],
  ];
  const jacket = new T.Mesh(
    new T.LatheGeometry(
      outline.map(([x, y]) => new T.Vector2(x, y)),
      28,
    ),
    coat,
  );
  jacket.scale.z = 0.75;
  group.add(jacket);
  volume(scarf, -0.175, 1.012, -0.093, 0.116, 0.153, 0.127, -0.12);
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    volume(
      scarf,
      0.17 - 0.377 * t,
      1.402 - 0.415 * t,
      -0.109 - 0.06 * Math.sin(t * Math.PI),
      0.025,
      0.028,
      0.015,
    );
  }
  for (let i = 0; i < 6; i++)
    volume(
      coat,
      0,
      0.85 + i * 0.106,
      -0.01 + i * 0.009,
      0.229 - 0.03 * Math.sin(i * 0.68),
      0.118,
      0.166 - 0.013 * Math.sin(i * 0.8),
    );
  volume(scarf, 0, 1.448, 0.032, 0.192, 0.094, 0.164);
  volume(coat, 0, 1.407, -0.077, 0.193, 0.127, 0.127);
  volume(skin, 0, 1.568, 0.066, 0.094, 0.131, 0.105);
  volume(skin, 0, 1.563, 0.161, 0.023, 0.025, 0.035);
  volume(skin, -0.093, 1.57, 0.049, 0.021, 0.037, 0.021);
  volume(knit, 0, 1.65, 0.026, 0.117, 0.127, 0.13);
  volume(knit, 0, 1.606, 0.037, 0.122, 0.048, 0.132);
  volume(scarf, 0, 1.54, -0.055, 0.112, 0.14, 0.077);
  batch(group);
  group.rotation.y = -1.48;
  group.position.set(-2.39, 0, 2.13);
  return group;
}
