import * as T from "three";
import { texture } from "./quay";

// Project static geometry onto the paving from a grazing light direction.
// Store the visitor separately so its shadow disappears with the 2025 group.
export function pavingShadows(shell: T.Group, visitor: T.Group) {
  return texture(1536, 768, (g) => {
    g.fillStyle = "white";
    g.fillRect(0, 0, 1536, 768);
    function project(group: T.Group, dx: number, dz: number, color: string) {
      group.updateMatrixWorld(true);
      const point = new T.Vector3();
      g.fillStyle = color;
      group.traverse((mesh) => {
        if (!(mesh instanceof T.Mesh)) return;
        const geo = mesh.geometry,
          pos = geo.attributes.position;
        const ids = geo.index;
        const projected = [];
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
          projected.push([
            768 + (point.x + dx * point.y) * 96,
            384 + (point.z + dz * point.y) * 96,
            point.y,
          ]);
        }
        g.beginPath();
        for (let j = 0; j < (ids?.count ?? pos.count); j += 3) {
          const a = projected[ids ? ids.getX(j) : j],
            b = projected[ids ? ids.getX(j + 1) : j + 1],
            c = projected[ids ? ids.getX(j + 2) : j + 2];
          if (group === shell && Math.max(a[2], b[2], c[2]) > 0.79) continue;
          if ((b[0] - a[0]) * (c[1] - a[1]) <= (b[1] - a[1]) * (c[0] - a[0]))
            continue;
          g.moveTo(a[0], a[1]);
          g.lineTo(b[0], b[1]);
          g.lineTo(c[0], c[1]);
          g.closePath();
        }
        g.fill();
      });
    }
    project(shell, 0.89, 0.54, "#78ffff");
    project(visitor, -0.45, 0.82, "#ff80ff");
  });
}
