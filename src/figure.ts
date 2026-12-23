import * as T from "three";
export type Point = [number, number, number];
export function part(
  parent: T.Group,
  m: T.Material,
  geo: T.BufferGeometry,
  p: Point,
) {
  const mesh = new T.Mesh(geo, m);
  mesh.position.set(...p);
  parent.add(mesh);
  return mesh;
}
export function oval(
  parent: T.Group,
  m: T.Material,
  p: Point,
  x: number,
  y: number,
  z: number,
) {
  const mesh = part(parent, m, new T.SphereGeometry(1, 16, 12), p);
  mesh.scale.set(x, y, z);
  return mesh;
}
export function tube(
  parent: T.Group,
  m: T.Material,
  r: number,
  ...points: Point[]
) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  part(
    parent,
    m,
    new T.TubeGeometry(curve, points.length * 4, r, 8),
    [0, 0, 0],
  );
}

// A regular grid keeps clothing and portrait surfaces indexed for batching.
export function surface(
  columns: number,
  rows: number,
  point: (u: number, v: number) => [number, number, number, number, number],
) {
  const geo = new T.PlaneGeometry(1, 1, columns, rows);
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z, s, t] = point(uv.getX(i), uv.getY(i));
    position.setXYZ(i, x, y, z);
    uv.setXY(i, s, t);
  }
  geo.computeVertexNormals();
  return geo;
}
