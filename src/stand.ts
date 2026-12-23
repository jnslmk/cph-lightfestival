import * as T from "three";

// The players' stand: one rounded pillar, cut in two by a slit for a flat hand.
// A chop runs down between the halves and breaks two level beams, one below the
// other. The time between them gives the speed of the hand. Metres.
export const stations = [-1, 1].map((side) => ({ side, x: side * 3, z: 5.3 }));
export const stand = {
  width: 0.37,
  depth: 0.21,
  height: 1.06,
  // A hand on edge is about 30 mm thick, or 45 mm in a winter glove.
  slit: 0.07,
  // The mouth of the slit flares open and guides the hand in.
  mouth: { wide: 0.036, deep: 0.1 },
  foot: 0.028,
  beams: [0.9, 0.82],
  // A light line in the face that holds the senders, shining across the slit.
  lamp: { low: 0.72, high: 0.95, width: 0.006 },
  // Where the player stands, behind the stand.
  back: 0.62,
};
export const palette = {
  shell: 0x101013,
  foot: 0x0c0c0e,
  left: 0xff10b8,
  right: 0x0aa4ff,
};

type Plan = [number, number][];
const arc = (
  x: number,
  z: number,
  r: number,
  from: number,
  to: number,
  n: number,
): Plan =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [x + r * Math.cos(a), z + r * Math.sin(a)];
  });
// Outline of the right half seen from above: round outside, straight along the
// slit. The first two points are the ends of the slit face.
function plan(inner: number, inset: number, round: number): Plan {
  const w = stand.width / 2 - inset,
    d = stand.depth / 2 - inset,
    r = Math.min(round, stand.depth / 2) - inset,
    ease = 0.006,
    q = Math.PI / 2;
  return [
    ...arc(inner + ease, -d + ease, ease, 2 * q, 3 * q, 4),
    ...arc(w - r, -d + r, r, -q, 0, 18),
    ...arc(w - r, d - r, r, 0, q, 18),
    ...arc(inner + ease, d - ease, ease, q, 2 * q, 4),
  ];
}
function surface(rings: T.Vector3[][], closed: boolean) {
  const n = rings[0].length,
    index: number[] = [];
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < (closed ? n : n - 1); k++) {
      const a = i * n + k,
        b = i * n + ((k + 1) % n);
      index.push(a, a + n, b, b, a + n, b + n);
    }
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      rings.flat().flatMap((p) => p.toArray()),
      3,
    ),
  );
  g.setAttribute(
    "uv",
    new T.Float32BufferAttribute(new Float32Array(rings.length * n * 2), 2),
  );
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
// One half: the shell, and apart from it the painted face of the slit.
export function half(round = stand.depth / 2) {
  const { height: h, foot, slit, mouth } = stand,
    top = 0.012;
  const levels = [foot, h - mouth.deep];
  for (let i = 1; i <= 20; i++)
    levels.push(h - mouth.deep * (1 - Math.sin((i / 20) * (Math.PI / 2))));
  for (let i = 0; i < 8; i++)
    levels.push(h - top * (1 - Math.sin((i / 8) * (Math.PI / 2))));
  levels.sort((a, b) => a - b);
  const rings = levels.map((y) => {
    const t = Math.max(0, (y - h + mouth.deep) / mouth.deep),
      s = Math.max(0, (y - h + top) / top);
    const open = mouth.wide * (1 - Math.sqrt(Math.max(0, 1 - t * t))),
      inset = top * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
    return plan(slit / 2 + open, inset, round).map(
      ([x, z]) => new T.Vector3(x, y, z),
    );
  });
  const last = rings[rings.length - 1];
  const center = new T.Vector3();
  last.forEach((p) => center.addScaledVector(p, 1 / last.length));
  const shell = surface(
    rings.map((r) => [...r]),
    false,
  );
  const lid = surface([last, last.map(() => center.clone())], true);
  const face = surface(
    rings.map((r) => [r[r.length - 1], r[0]]),
    false,
  );
  return { shell, lid, face };
}
// The painted black inside of the slit. One face carries the lamp and the other
// takes its light, worked out from eight points along the lamp.
function lining(color: number, sender: boolean) {
  const { low, high, width } = stand.lamp;
  const f = (v: number) => v.toFixed(4);
  return new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color) } },
    vertexShader: `varying vec3 p;void main(){p=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 p;uniform vec3 tint;
 void main(){
 float w=p.x+${f(stand.slit / 2)},e=0.,far=0.;
 for(int i=0;i<8;i++){
 float s=p.y-mix(${f(low)},${f(high)},(float(i)+.5)/8.),r=w*w+p.z*p.z+s*s;
 e+=w*w/(r*r);far+=1./(r+.02);}
 e*=.08*w*${f((high - low) / 8)}/${f(stand.slit)};
 far*=.0022;
 vec3 c=tint*(${sender ? "far*.8" : "e*.55+far*.7"});
 ${
   sender
     ? `float aa=fwidth(p.z),d=abs(p.z);
 float on=(1.-smoothstep(${f(width / 2)}-aa*.5,${f(width / 2)}+aa,d))*smoothstep(${f(low)},${f(low + 0.004)},p.y)*(1.-smoothstep(${f(high - 0.004)},${f(high)},p.y));
 c+=tint*.5*exp(-d*140.)*smoothstep(${f(low - 0.03)},${f(low + 0.02)},p.y)*(1.-smoothstep(${f(high - 0.02)},${f(high + 0.03)},p.y));
 c=mix(c,tint*2.6+.5,on);`
     : ""
 }
 gl_FragColor=vec4(c+vec3(.004),1.);}`,
  });
}
export function stands(round?: number) {
  const group = new T.Group();
  const shell = new T.MeshStandardMaterial({
    color: palette.shell,
    roughness: 0.34,
    metalness: 0.1,
  });
  const dark = new T.MeshStandardMaterial({
    color: palette.foot,
    roughness: 0.5,
    metalness: 0.3,
  });
  const glass = new T.MeshStandardMaterial({ color: 0x050506, roughness: 0.1 });
  const { shell: body, lid, face } = half(round);
  const outline = (w: number, d: number, r: number) => {
    const s = new T.Shape();
    s.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.absarc(-w / 2 + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
    return new T.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: false,
      curveSegments: 32,
    }).rotateX(-Math.PI / 2);
  };
  // A recessed foot leaves a thin shadow, on a steel plate that holds it down.
  const foot = outline(stand.width - 0.05, stand.foot, stand.depth / 2 - 0.025);
  const plate = outline(0.6, 0.008, 0.19);
  for (const { side, x, z } of stations) {
    const one = new T.Group();
    one.position.set(x, 0, z);
    one.add(new T.Mesh(plate, dark), new T.Mesh(foot, dark));
    const color = side < 0 ? palette.left : palette.right;
    for (const turn of [0, Math.PI]) {
      const piece = new T.Group();
      piece.rotation.y = turn;
      piece.add(
        new T.Mesh(body, shell),
        new T.Mesh(lid, shell),
        new T.Mesh(
          face,
          // The senders sit in the outer half of each stand.
          lining(color, (turn === 0 ? 1 : -1) === side),
        ),
      );
      for (const y of stand.beams) {
        const eye = new T.Mesh(
          new T.CylinderGeometry(0.0055, 0.0055, 0.003, 24),
          glass,
        );
        eye.rotation.z = Math.PI / 2;
        eye.position.set(stand.slit / 2, y, 0);
        piece.add(eye);
      }
      one.add(piece);
    }
    // A fine line on the paving marks the place, open towards the stand.
    const gap = 0.5;
    const ring = new T.Mesh(
      new T.RingGeometry(
        0.443,
        0.455,
        96,
        1,
        Math.PI / 2 + gap,
        2 * Math.PI - 2 * gap,
      ),
      new T.MeshBasicMaterial({ color: 0x6b655c }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.013, stand.back);
    one.add(ring);
    group.add(one);
  }
  return group;
}
