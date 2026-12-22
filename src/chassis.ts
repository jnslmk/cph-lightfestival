import * as T from "three";
import { batch, texture } from "./quay";

// Shared by both studies. Rim lips, hub recesses, suspension, tread and the
// galvanized lower rail remain visible with the historical lamps removed.
export function chassis(shell: T.Group) {
  const hardware = new T.Group();
  const metal = new T.MeshStandardMaterial({
    color: 0x9a9590,
    roughness: 0.36,
    metalness: 0.48,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0x15131a,
    roughness: 0.89,
  });
  const cast = new T.MeshStandardMaterial({
    color: 0x474454,
    roughness: 0.62,
    metalness: 0.34,
  });
  function add(
    shape: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    mat: T.Material,
  ) {
    const part = new T.Mesh(shape, mat);
    part.position.set(x, y, z);
    hardware.add(part);
    return part;
  }
  for (const s of [-1, 1]) {
    for (const x of [-0.41, 0.41]) {
      for (const [r, t, z, m] of [
        [0.214, 0.013, 1.121, metal],
        [0.173, 0.019, 1.13, cast],
        [0.115, 0.012, 1.135, metal],
        [0.306, 0.056, 1.065, rubber],
        [0.329, 0.004, 1.122, cast],
      ] as const)
        add(new T.TorusGeometry(r, t, 8, 48), x, 0.375, z * s, m);
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        add(
          new T.CylinderGeometry(0.022, 0.022, 0.01, 12),
          x + 0.158 * Math.cos(a),
          0.375 + 0.158 * Math.sin(a),
          s * 1.152,
          rubber,
        ).rotation.x = Math.PI / 2;
        if (j % 2 === 0)
          add(
            new T.CylinderGeometry(0.014, 0.014, 0.026, 6),
            x + 0.081 * Math.cos(a),
            0.375 + 0.081 * Math.sin(a),
            s * 1.153,
            metal,
          ).rotation.x = Math.PI / 2;
      }
    }
    for (const y of [0.425, 0.585])
      add(new T.BoxGeometry(9.92, 0.018, 0.048), 0, y, s * 1.004, metal);
    for (const x of [-4.52, 4.52]) {
      add(new T.BoxGeometry(0.115, 0.36, 0.065), x, 0.24, s * 0.974, cast);
      for (const y of [0.08, 0.32, 0.43]) {
        add(new T.BoxGeometry(0.148, 0.036, 0.13), x, y, s * 0.96, metal);
        add(
          new T.CylinderGeometry(0.022, 0.022, 0.032, 8),
          x,
          y,
          s * 1.04,
          rubber,
        ).rotation.x = Math.PI / 2;
      }
    }
  }
  const finish = texture(512, 256, (g) => {
    const d = g.createImageData(512, 256);
    let seed = 71;
    for (let i = 0; i < d.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = 135 + (seed % 120);
      d.data.set([v, v, v, 255], i);
    }
    g.putImageData(d, 0, 0);
  });
  finish.colorSpace = T.NoColorSpace;
  finish.wrapS = finish.wrapT = T.RepeatWrapping;
  finish.repeat.set(5, 2);
  shell.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) {
      o.material.roughnessMap = finish;
      if (o.material.name === "paint") {
        o.material.bumpMap = finish;
        o.material.bumpScale = 0.0006;
      }
    }
  });
  batch(hardware);
  shell.add(hardware);
}
