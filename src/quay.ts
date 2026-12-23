import { halfLength, halfWidth, rowZ, wells, type Bed } from "./trampoline";
import { waterfront } from "./harbour";
import { paving } from "./bake";
import { street } from "./street";
import { pavement, siteVertex, water, type GroundUniforms } from "./surfaces";
import { benches, seatWidth } from "./seats";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function texture(
  w: number,
  h: number,
  paint: (g: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function batch(group: T.Group) {
  const buckets = new Map<T.Material, T.BufferGeometry[]>();
  group.updateMatrixWorld();
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material;
    if (!buckets.has(m)) buckets.set(m, []);
    buckets.get(m)!.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
  });
  group.clear();
  buckets.forEach((list, m) => group.add(new T.Mesh(mergeGeometries(list), m)));
}
export function quay(scene: T.Scene, shadows: T.Texture) {
  let seed = 142;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = texture(512, 512, (g) => {
    const d = g.createImageData(512, 512);
    for (let i = 0; i < d.data.length; i += 4)
      d.data.set([rand() * 255, rand() * 255, rand() * 255, 255], i);
    g.putImageData(d, 0, 0);
  });
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.colorSpace = T.NoColorSpace;
  // Bake soft contact around tyres, stabilizers and stair treads in site coordinates.
  // Keep the border white: the shader clamps to it beyond 16 by 8 m.
  const contact = texture(2048, 1024, (g) => {
    g.fillStyle = "white";
    g.fillRect(0, 0, 2048, 1024);
    function shadow(x: number, z: number, w: number, h: number) {
      g.save();
      g.translate(1024 + x * 64, 512 + z * 64);
      g.scale(w * 64, h * 64);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      r.addColorStop(0, "black");
      r.addColorStop(0.42, "#000000bb");
      r.addColorStop(1, "#00000000");
      g.fillStyle = r;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    for (const s of [-1, 1])
      for (const a of [-1, 1]) {
        shadow(s * 0.41, a, 0.56, 0.47);
        shadow(s * 4.52, a * 0.92, 0.66, 0.42);
      }

    shadow(0.82, -2.14, 1.42, 1.16);
    for (const [blur, strength] of [
      [44, 0.5],
      [13, 0.75],
    ]) {
      g.shadowBlur = blur;
      g.shadowColor = g.fillStyle = `rgba(0,0,0,${strength})`;
      for (const { x, z, length } of benches) {
        const w = (seatWidth - 0.06) * 64,
          h = (length - 0.08) * 64;
        g.fillRect(1024 + x * 64 - w / 2, 512 + z * 64 - h / 2, w, h);
      }
      // The covered crate.
      g.fillRect(1024 - 7.75 * 64, 512 - 1.42 * 64, 1.2 * 64, 0.88 * 64);
    }
  });
  const city = new T.Group();
  const uniforms: GroundUniforms = {
    ground: { value: null },
    shore: { value: waterfront(city, rand) },
    contacts: { value: contact },
    shadows: { value: shadows },
    noiseMap: { value: noise },
    mode: { value: 0 },
    clock: { value: 0 },
  };
  const vertexShader = siteVertex;
  const fabric = new T.PlaneGeometry(2 * halfWidth, 2 * halfLength, 40, 52);
  const flex = wells.map((x) => {
    const load = new T.Vector3();
    const bed = new T.Mesh(
      fabric,
      new T.ShaderMaterial({
        uniforms: {
          load: { value: load },
          ground: uniforms.ground,
          noiseMap: uniforms.noiseMap,
        },
        vertexShader: `
          uniform vec3 load;
          varying vec2 cell;
          varying vec3 p;
          void main(){
            cell = vec2(position.x, -position.y);
            // Scale each side of the bowl separately to keep the rim pinned
            // even when a foot lands away from the centre.
            vec2 delta = uv * vec2(2., -2.) + vec2(-1., 1.) - load.xy;
            vec2 radius = abs(delta) / max(vec2(.01), 1. - sign(delta) * load.xy);
            vec2 bow = cos(min(radius, 1.) * 1.570796);
            vec3 point = position;
            point.z += load.z * bow.x * bow.y;
            p = (modelMatrix * vec4(point, 1.)).xyz;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
          }`,
        fragmentShader: `
          uniform sampler2D noiseMap;
          uniform sampler2D ground;
          varying vec2 cell;
          varying vec3 p;
          void main(){
            vec3 normal = normalize(cross(dFdx(p), dFdy(p)));
            vec2 weave = cell * 23.;
            float aa = min(.2, length(fwidth(weave)) * .3);
            float holes = smoothstep(.20-aa, .22+aa, length(fract(weave)-.5));
            holes = mix(holes, .86, smoothstep(.5, 1.2, length(fwidth(weave))));
            float grain = texture2D(noiseMap, p.xz * .19).r;
            vec2 at = (p.xz - vec2(${paving.x.toFixed(1)}, ${paving.z.toFixed(1)}))
              / vec2(${paving.w.toFixed(1)}, ${paving.d.toFixed(1)});
            vec3 tint = texture2D(ground, at).rgb * 1.5 + vec3(.012, .013, .02);
            float spill = .23 + .66 * exp(-abs(cell.y+.28)*2.1);
            float diffuse = max(.08, dot(normal, normalize(vec3(-.4,.78,-.65))));
            vec2 border = vec2(${halfWidth}, ${halfLength}) - abs(cell);
            float seam = smoothstep(.012,.026,min(border.x,border.y));
            vec3 col = tint * spill * diffuse * (.65 + grain*.68)
              * (.17 + .83*holes) * (.44 + .56*seam) * exp((p.y+.115)*2.);
            gl_FragColor = vec4(col,1.);
            #include <colorspace_fragment>
          }`,
      }),
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(x, -0.115, rowZ);
    scene.add(bed);
    return load;
  });
  scene.add(pavement(uniforms), water(uniforms));
  street(scene);
  scene.add(
    new T.Mesh(
      new T.SphereGeometry(245, 40, 28),
      new T.ShaderMaterial({
        side: T.BackSide,
        vertexShader,
        uniforms,
        fragmentShader: `
 varying vec3 p;uniform sampler2D noiseMap;
 void main(){vec3 v=normalize(p-cameraPosition);
 float mist=texture2D(noiseMap,v.xy*.009).r;
 vec3 skyGlow=vec3(.019,.011,.003)*exp(-length(v.xz-vec2(-.99,-.17))*3.-abs(v.y)*5.);
 gl_FragColor=vec4(skyGlow+mix(vec3(.003,.002,.003),vec3(.022,.019,.019),exp(-max(0.,v.y)*9.)*(.65+.35*mist)),1.);
 #include <colorspace_fragment>
 }`,
      }),
    ),
  );

  const warm = new T.MeshBasicMaterial({ color: new T.Color(3, 1.6, 0.64) });
  // Navigation lights, warehouse stacks and the lit facades behind the ferry.
  const brick = new T.MeshBasicMaterial({ color: 0x231e21 });
  for (let i = 0; i < 80; i++) {
    const x = -94 - rand() * 12,
      z = -36 + rand() * 52;
    const h = rand() * 0.65 + 0.12;
    const pier = new T.Mesh(new T.BoxGeometry(0.4, h * 0.3, 0.32), warm);
    pier.position.set(x, h + 1, z);
    city.add(pier);
    if (i % 7) continue;
    const stack = new T.Mesh(new T.BoxGeometry(0.64, 12, 0.78), brick);
    stack.position.set(-142, 5 + rand() * 2, z);
    city.add(stack);
  }
  for (let i = 0; i < 230; i++) {
    const w = 0.04 + rand() * 0.19;
    const point = new T.Mesh(new T.BoxGeometry(w, w, w), warm);
    point.position.set(rand() * 180 - 90, rand() * 1.7, -88);
    city.add(point);
  }
  const steel = new T.MeshStandardMaterial({
    color: 0x373741,
    roughness: 0.36,
  });
  const amber = new T.MeshBasicMaterial({ color: 0xffe6af });
  for (let i = -6; i <= 6; i++) {
    const x = i * 9 + 2;
    for (const [w, h, y, z, m] of [
      [0.11, 4.6, 2.3, 17, steel],
      [0.46, 0.22, 4.6, 17, amber],
      [0.62, 0.08, 4.75, 17, steel],
      [0.27, 0.55, 0.275, -6.8, steel],
      [0.42, 0.09, 0.55, -6.8, steel],
    ] as const) {
      const o = new T.Mesh(new T.BoxGeometry(w, h, w), m);
      o.position.set(x, y, z);
      city.add(o);
    }
  }
  // Granite coping with visible joints, anchor plates and a rubbing strip.
  const stone = new T.MeshStandardMaterial({
    color: 0x887e6b,
    roughness: 0.83,
  });
  for (let i = -40; i <= 40; i++) {
    const block = new T.Mesh(new T.BoxGeometry(1.47, 0.24, 0.34), stone);
    block.position.set(i * 1.5, 0.026, -7);
    city.add(block);
    for (const s of [-1, 1]) {
      const anchor = new T.Mesh(new T.BoxGeometry(0.061, 0.07, 0.051), steel);
      anchor.position.set(i * 1.5 + s * 0.58, 0.114, -6.84);
      city.add(anchor);
    }
  }
  batch(city);
  scene.add(city);
  const curb = new T.Mesh(
    new T.BoxGeometry(330, 1.5, 0.28),
    new T.MeshStandardMaterial({ color: 0x55545a, roughness: 0.9 }),
  );
  curb.position.set(0, -0.64, -7);
  scene.add(curb);
  return {
    ...uniforms,
    updateBeds(beds: Bed[]) {
      beds.forEach((b, i) => flex[i].set(b.x, b.z, b.offset));
    },
  };
}
