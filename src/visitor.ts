import * as T from "three";
import { batch } from "./quay";

// Anonymous adult scale figure in winter clothes, facing along the promenade.
export function visitor() {
  const group = new T.Group();
  const fabric = (color: number) =>
    new T.MeshStandardMaterial({ color, roughness: 0.89 });
  const coat = fabric(0x814742),
    jeans = fabric(0x362d46),
    boots = fabric(0x341e25);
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
    const x = s * 0.104;
    volume(boots, x, 0.074, 0.14 * s + 0.047, 0.083, 0.073, 0.15);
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
  for (let i = 0; i < 6; i++)
    volume(
      coat,
      0,
      0.85 + i * 0.106,
      -0.01 + i * 0.009,
      0.244 - 0.03 * Math.sin(i * 0.68),
      0.139,
      0.166 - 0.013 * Math.sin(i * 0.8),
    );
  volume(scarf, 0, 1.448, 0.032, 0.192, 0.094, 0.164);
  volume(coat, 0, 1.407, -0.077, 0.193, 0.127, 0.127);
  volume(skin, 0, 1.568, 0.066, 0.094, 0.131, 0.105);
  volume(knit, 0, 1.65, 0.026, 0.117, 0.127, 0.13);
  volume(knit, 0, 1.606, 0.037, 0.122, 0.048, 0.132);
  volume(scarf, 0, 1.54, -0.055, 0.112, 0.14, 0.077);
  batch(group);
  group.rotation.y = -1.24;
  group.position.set(-2.39, 0, 2.13);
  return group;
}
