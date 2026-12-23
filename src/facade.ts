import * as T from "three";
import { baker, receive } from "./bake";
import {
  columns,
  faces,
  gradient,
  pitch,
  place,
  standoff,
  tubeLength,
  tubes,
  type Face,
  type Light,
} from "./fixtures";
import { batch, texture } from "./quay";

const bottom = 0.6,
  height = 2.7;

// Printed panels: neutral paint, joints and weathering. All
// colour on the wall comes from the baked light.
function paint(face: Face, index: number) {
  const long = index < 2;
  const map = texture(long ? 2560 : 640, 690, (g) => {
    const { width: w, height: h } = g.canvas;
    const m = w / face.width;
    let seed = 311 + index;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = "#8d8f94";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < w / 5; i++) {
      const x = rand() * w;
      g.fillStyle = i % 2 ? "#ffffff05" : "#00000006";
      g.fillRect(x, 0, 2 + rand() * 26, h);
    }
    for (let i = 0; i < w / 9; i++) {
      const x = rand() * w,
        run = 30 + rand() * 260;
      const g2 = g.createLinearGradient(0, h - run, 0, h);
      g2.addColorStop(0, "#1c181400");
      g2.addColorStop(1, "#1c18140d");
      g.fillStyle = g2;
      g.fillRect(x, h - run, 1 + rand() * 7, run);
    }
    for (let s = 1.25; s < face.width; s += 1.25) {
      g.fillStyle = "#1b1c22a0";
      g.fillRect(s * m - 1.5, 0, 3, h);
      g.fillStyle = "#ffffff30";
      g.fillRect(s * m + 1.5, 0, 1.5, h);
      g.fillStyle = "#23242a90";
      for (let y = 24; y < h; y += 74) {
        for (const d of [-14, 14]) {
          g.beginPath();
          g.arc(s * m + d, y, 2.1, 0, 7);
          g.fill();
        }
      }
    }
  });
  map.anisotropy = 8;
  return map;
}

// The original trailer graphics belong to the 2025 reconstruction. Keep them
// separate so the playable proposals and their reflected light use bare paint.
function lettering(face: Face, index: number) {
  const long = index < 2;
  return texture(long ? 1280 : 320, 345, (g) => {
    const { width: w, height: h } = g.canvas;
    const m = w / face.width;
    g.fillStyle = "#e3e2df";
    if (index !== 3) {
      const cx = long ? 2.2 * m : w / 2;
      g.save();
      g.translate(cx, h * 0.72);
      g.font = "bold " + 0.63 * m + "px Arial";
      g.textAlign = "center";
      g.fillText("GNIST", 0, 0);
      for (const [x, y, turn] of [
        [-0.83, -0.86, 0.12],
        [-0.33, -1.24, 0.92],
        [0.4, -1.2, -1.02],
        [0.84, -0.86, -0.12],
      ]) {
        g.save();
        g.translate(x * m, y * m);
        g.rotate(turn);
        g.fillRect(-0.29 * m, -0.06 * m, 0.58 * m, 0.12 * m);
        g.restore();
      }
      g.restore();
    }
    if (long) {
      g.save();
      g.translate(8.05 * m, h * 0.5);
      g.font = 0.23 * m + "px Arial";
      g.textAlign = "center";
      [..."TIETGENFONDEN"].forEach((c, i) => {
        g.save();
        g.rotate((i - 3) * 0.44 - 0.3);
        g.translate(0, -0.6 * m);
        g.fillText(c, 0, 0);
        g.restore();
      });
      g.restore();
    }
  });
}

// Pieces of the hanging frames take their light per vertex. They sit between
// the tubes and the wall, far too close for the light volume to resolve.
function hardware(parent: T.Group) {
  const pieces: T.BufferGeometry[] = [];
  const glass: T.BufferGeometry[] = [];
  const point = new T.Vector3(),
    normal = new T.Vector3();
  for (const face of faces) {
    const lamps = tubes(face);
    const turn = new T.Matrix4().makeRotationY(face.yaw);
    turn.setPosition(face.origin[0], 0, face.origin[1]);
    function add(
      geo: T.BufferGeometry,
      s: number,
      y: number,
      d: number,
      albedo: number,
    ) {
      geo.translate(s, y, d);
      const { position, normal: n } = geo.attributes;
      const colors = new Float32Array(position.count * 3);
      const near = lamps.filter((l) => Math.abs(l.s - s) < 1.6);
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i);
        normal.fromBufferAttribute(n, i);
        const sum = [0.006, 0.0065, 0.009];
        for (const lamp of near)
          for (const k of [-0.36, 0, 0.36]) {
            const x = lamp.s - point.x,
              v = lamp.y + k * tubeLength - point.y,
              z = standoff - point.z;
            const r = x * x + v * v + z * z;
            const facing =
              (x * normal.x + v * normal.y + z * normal.z) /
              Math.sqrt(r + 1e-6);
            const e = (Math.max(0, facing) + 0.06) * (0.026 / (r + 0.012));
            sum[0] += lamp.color.r * e;
            sum[1] += lamp.color.g * e;
            sum[2] += lamp.color.b * e;
          }
        colors.set(
          sum.map((v) => (albedo * v) / (1 + 0.35 * v)),
          i * 3,
        );
      }
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      pieces.push(geo.applyMatrix4(turn));
    }
    const box = (w: number, h: number, d: number) =>
      new T.BoxGeometry(
        w,
        h,
        d,
        // Enough corners for the baked light to follow the tubes.
        Math.max(1, Math.round(w / 0.24)),
        Math.max(1, Math.round(h / 0.2)),
        1,
      );
    const list = columns(face);
    const gap = pitch(face);
    for (const { s, kind, color } of list) {
      // Twin square tubes with the cable run between them, hooked over the roof.
      for (const side of [-1, 1])
        add(box(0.02, 2.86, 0.028), s + side * 0.019, 1.99, 0.118, 0.42);
      add(new T.PlaneGeometry(0.018, 2.86, 1, 8), s, 1.99, 0.112, 0.1);
      add(box(0.058, 0.026, 0.42), s, 3.42, -0.08, 0.42);
      add(box(0.058, 0.05, 0.06), s, 0.585, 0.1, 0.42);
      // Frames run from each single column across to the third one along.
      const last = s + 2 * gap;
      if (kind === 2 && list.some((c) => Math.abs(c.s - last) < 0.01)) {
        add(box(2 * gap, 0.03, 0.028), s + gap, 0.62, 0.118, 0.42);
        add(box(2 * gap, 0.026, 0.026), s + gap, 3.42, 0.118, 0.42);
      }
      const here = lamps.filter((l) => Math.abs(l.s - s) < 0.01);
      for (const { y } of here) {
        for (const k of [-1, 1]) {
          add(
            new T.CylinderGeometry(0.023, 0.023, 0.055, 8),
            s,
            y + k * 0.342,
            standoff,
            0.09,
          );
          add(
            new T.CylinderGeometry(0.009, 0.013, 0.05, 6, 1, true),
            s,
            y + k * 0.425,
            standoff,
            0.35,
          );
          add(box(0.082, 0.02, 0.05), s, y + k * 0.3, 0.158, 0.16);
          add(box(0.014, 0.03, 0.03), s + 0.043, y + k * 0.3, standoff, 0.3);
        }
        // Cable up to the next fitting or into the frame.
        const drop = Math.min(0.46, 3.4 - y - 0.44);
        add(
          new T.CylinderGeometry(0.0055, 0.0055, drop, 4, 3, true),
          s + 0.004,
          y + 0.44 + drop / 2,
          standoff - 0.02,
          0.12,
        );
        for (const [radius, length, shell] of [
          [0.019, tubeLength, 0],
          [0.034, 0.75, 1],
        ]) {
          const tube = shell
            ? new T.CapsuleGeometry(radius, length, 3, 12)
            : new T.CylinderGeometry(radius, radius, length, 9, 1, true);
          const n = tube.attributes.position.count;
          const tint = new Float32Array(n * 4);
          for (let i = 0; i < n; i++)
            tint.set([color.r, color.g, color.b, shell], i * 4);
          tube.setAttribute("tint", new T.BufferAttribute(tint, 4));
          glass.push(tube.translate(s, y, standoff).applyMatrix4(turn));
        }
      }
    }
  }
  const metal = new T.MeshBasicMaterial({ vertexColors: true });
  for (const geo of pieces) parent.add(new T.Mesh(geo, metal));
  // Core and clear capsule in one additive draw. The limb of the glass picks up
  // more of the tint, as it does in the close photographs.
  const glow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute vec4 tint;varying vec4 t;varying vec3 n,v;
 void main(){t=tint;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec4 t;varying vec3 n,v;
 void main(){float f=1.-abs(dot(normalize(n),normalize(v)));
 vec3 core=mix(t.rgb*3.6+vec3(1.15),t.rgb*4.,f*f);
 vec3 shell=t.rgb*(.13+1.5*f*f*f);
 gl_FragColor=vec4(t.a<.5?core:shell,1.);}`,
  });
  batch(parent);
  const light = new T.Group();
  for (const geo of glass) light.add(new T.Mesh(geo, glow));
  batch(light);
  parent.add(light);
}

// Keyhole slots in the galvanized rail let through the glow of the far side.
function slots(parent: T.Group) {
  const material = new T.MeshBasicMaterial({ vertexColors: true });
  const oval = new T.CapsuleGeometry(0.017, 0.1, 2, 8).rotateZ(Math.PI / 2);
  const key = new T.CapsuleGeometry(0.01, 0.028, 2, 6);
  for (const side of [-1, 1])
    for (let i = 0; i < 40; i++) {
      const x = (i - 19.5) * 0.247;
      if (Math.abs(x) < 0.95 && i % 2) continue;
      const geo = (i % 4 === 1 ? oval : key).clone().scale(1, 1, 0.12);
      const c = gradient((x + 5) / 10, side > 0);
      const strength = i % 4 === 1 ? 0.55 : 0.32;
      const colors = new Float32Array(geo.attributes.position.count * 3);
      for (let k = 0; k < colors.length; k += 3)
        colors.set([c.r * strength, c.g * strength, c.b * strength], k);
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      const mesh = new T.Mesh(geo, material);
      mesh.position.set(x, 0.525, side * 0.982);
      parent.add(mesh);
    }
  batch(parent);
}

export function facade(
  bake: ReturnType<typeof baker>,
  lamps: Light[],
  beams: Light[],
) {
  const walls = new T.Group();
  const mode = { value: 0 };
  const prints = faces.map(paint);
  faces.forEach((face, index) => {
    const material = new T.ShaderMaterial({
      uniforms: {
        paint: { value: prints[index] },
        marks: { value: lettering(face, index) },
        lampLight: { value: bake.wall(face, bottom, height, lamps, true) },
        beamLight: { value: bake.wall(face, bottom, height, beams, false) },
        mode,
      },
      vertexShader: `varying vec2 c;varying vec3 p,n;
 void main(){c=uv;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec2 c;varying vec3 p,n;uniform sampler2D paint,marks,lampLight,beamLight;uniform float mode;
 void main(){
 vec3 albedo=texture2D(paint,c).rgb;
 if(mode<.5){vec4 ink=texture2D(marks,c);albedo=mix(albedo,ink.rgb,ink.a);}
 vec3 toEye=normalize(cameraPosition-p);
 float graze=pow(1.-max(0.,dot(toEye,normalize(n))),4.);
 vec3 light=mode<.5?texture2D(lampLight,c).rgb*.15:texture2D(beamLight,c).rgb*.2;
 light=light/(1.+.22*light);
 // Night sky from above, a little warmth from the street lamps below.
 vec3 ambient=mix(vec3(.052,.045,.043),vec3(.045,.052,.075),c.y)*(mode<.5?.3:1.);
 gl_FragColor=vec4(albedo*(light+ambient)*1.5+light*(.03+.3*graze),1.);
 }`,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(face.width, height), material);
    mesh.position.set(...place(face, 0, bottom + height / 2, 0.004));
    mesh.rotation.y = face.yaw;
    walls.add(mesh);
  });
  const lampsGroup = new T.Group();
  hardware(lampsGroup);
  const leaks = new T.Group();
  slots(leaks);
  lampsGroup.add(leaks);
  return { walls, lamps: lampsGroup, mode, front: prints[0] };
}
export { receive };
