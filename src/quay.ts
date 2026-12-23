import { halfLength, halfWidth, rowZ, wells, type Bed } from "./trampoline";
import { waterfront } from "./harbour";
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
export function quay(scene: T.Scene, palette: T.Texture, shadows: T.Texture) {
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
  const contact = texture(1024, 512, (g) => {
    g.fillStyle = "white";
    g.fillRect(0, 0, 1024, 512);
    function shadow(x: number, z: number, w: number, h: number) {
      g.save();
      g.translate(512 + x * 64, 256 + z * 64);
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

    shadow(-7.2, 4.5, 2, 2.8);
    shadow(0.82, -2.14, 1.42, 1.16);
  });
  const city = new T.Group();
  const uniforms = {
    shore: { value: waterfront(city, rand) },
    contacts: { value: contact },
    shadows: { value: shadows },
    noiseMap: { value: noise },
    palette: { value: palette },
    mode: { value: 0 },
    clock: { value: 0 },

    span: { value: 5 },
    spill: { value: 1.0 },
    roughness: { value: 0.44 },
  };
  const vertexShader = `varying vec3 p;
 void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
  // ShapeGeometry lies in XY, rotated below so its local Y points toward -Z.
  const paving = new T.Shape();
  paving
    .moveTo(-165, -165)
    .lineTo(-165, 165)
    .lineTo(165, 165)
    .lineTo(165, -165)
    .closePath();
  const fabric = new T.PlaneGeometry(2 * halfWidth, 2 * halfLength, 40, 52);
  const flex = wells.map((x) => {
    const opening = new T.Path();
    opening
      .moveTo(x - halfWidth, -rowZ - halfLength)
      .lineTo(x + halfWidth, -rowZ - halfLength)
      .lineTo(x + halfWidth, -rowZ + halfLength)
      .lineTo(x - halfWidth, -rowZ + halfLength)
      .closePath();
    paving.holes.push(opening);
    const load = new T.Vector3();
    const bed = new T.Mesh(
      fabric,
      new T.ShaderMaterial({
        uniforms: {
          load: { value: load },
          mode: uniforms.mode,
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
          uniform float mode;
          varying vec2 cell;
          varying vec3 p;
          void main(){
            vec3 normal = normalize(cross(dFdx(p), dFdy(p)));
            vec2 weave = cell * 23.;
            float aa = min(.2, length(fwidth(weave)) * .3);
            float holes = smoothstep(.20-aa, .22+aa, length(fract(weave)-.5));
            holes = mix(holes, .86, smoothstep(.5, 1.2, length(fwidth(weave))));
            float grain = texture2D(noiseMap, p.xz * .19).r;
            vec3 tint = mode < .5
              ? mix(vec3(1.,.112,.052), vec3(.46,.018,.34), smoothstep(1.,8.,p.x))
              : mix(vec3(.27,.025,.22),vec3(.02,.23,.36),smoothstep(-2.,3.,p.x));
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
  const ground = new T.Mesh(
    new T.ShapeGeometry(paving),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: `
 varying vec3 p;uniform sampler2D shore,contacts,shadows,noiseMap,palette;uniform float clock,mode,span,spill,roughness;
 void main(){
 vec2 q=p.xz;vec3 eye=normalize(cameraPosition-p);
 float d=length(cameraPosition-p);
 vec3 grain=texture2D(noiseMap,q*.33).rgb;
 float aggregate=textureLod(noiseMap,q*.095,0.).x;
 float fleck=smoothstep(.72,.93,aggregate);
 float grit=texture2D(noiseMap,q*.068).r;
 float cloud=texture2D(noiseMap,q*.012).g;
 vec2 edge=abs(q)-vec2(5.,1.22);
 float dist=length(max(edge,0.));
 vec2 mirror=q-eye.xz*1.65/max(.01,eye.y);
 float blur=roughness*(grain.r+grit+cloud-1.5);
 float refl=exp(-abs(abs(mirror.y)+blur*4.-1.25)*.37);
 float x=mix(q.x,mirror.x,.45)+blur*.65;
 vec3 tint=texture2D(palette,vec2(clamp(.5+x*.097,0.,1.),q.y>0.?.75:.25)).rgb;
 float visibility=smoothstep(-.8,.15,max(edge.x,edge.y));
 vec3 light=tint*(.52+refl*.58)*exp(-dist*.29);
 if(mode>.5){
 vec2 a=vec2(q.x,q.y-1.4);
 light=vec3(.07,.34,.6)*exp(-dist*.6)+vec3(1.,.01,.92)*exp(-length(a+vec2(.5*span,0.)))+vec3(.01,.77,1.)*exp(-length(a-vec2(.5*span,0.)));
 }
 vec2 seams=abs(fract((q+vec2(.0,.4))/vec2(2.6,1.65))-.5);
 float joint=smoothstep(.0008,.002+d*.00027,min(seams.x,seams.y));
 float channel=abs(q.y-1.49);
 float curbGap=smoothstep(.012,.026,channel);
 float course=smoothstep(.011,.026,abs(q.y-7.68));
 float flake=textureLod(noiseMap,q*.194,0.).y;
 // Light aggregate and dark asphalt meet at the edge of the inset play area.
 float track=smoothstep(.0,.018,abs(q.y-3.77)-.41);
 vec3 base=vec3(.012,.013,.024)+vec3(.23,.068,.011)*exp(-length((q-vec2(-5.,5.))*vec2(.18,.38)));
 vec3 col=(base+light*spill)*(.025+.975*visibility)*(.44+.56*joint)*(1.63-.93*track)*(.08+.94*grain.g+.43*grit+.18*cloud);
 col*=.05+.95*texture2D(contacts,vec2(.5)+vec2(q.x,-q.y)/vec2(16.,8.)).r;
 if(mode<.5 && q.x>4.5){
 float blue=smoothstep(4.5,6.6,q.x)*exp(-abs(q.y)*.46);
 col+=vec3(.0,.25,.78)*blue*(.69+.38*cloud+.23*grit);
 }
 if(q.y>1.45){
 float road=smoothstep(1.46,1.51,q.y);
 col*=mix(vec3(1.),vec3(1.,.51,.64),road);
 col*=.32+.41*texture2D(noiseMap,q*.147).b+.45*aggregate+.39*fleck+.57*flake;
 float wear=textureLod(noiseMap,q*vec2(.018,.11),.5).b;
 col*=.79+.15*wear+.22*grit;
 col*=(.15+.85*curbGap)*(.28+.72*course);
 col+=vec3(.032,.025,.042)*(1.-track);
 if(q.y>7.7)col*=1.05;
 if(mode<.5){
 col+=vec3(.61,.002,.006)*exp(-length((q-vec2(-1.,3.))*vec2(.45,.84)))*(.4+grain.x);
 col+=vec3(.69,.17,.011)*exp(-length((q-vec2(-6.,3.5))*vec2(.32,.68)))*(.3+aggregate);
 }
 }
 if(mode<.5){
 float under=1.-smoothstep(-.28,.25,max(edge.x,edge.y));
 col*=1.-under*.91;
 col*=1.-.43*exp(-abs(q.y-1.6)*2.)*exp(-abs(q.x-1.)*.39);
 col+=vec3(.18,.002,.063)*exp(-length((q-vec2(4.4,3.8))*vec2(.6,.81)))*(.3+grain.r);
 float shade=smoothstep(.04,.16,abs(q.x-4.45+.56*(q.y-1.)))+.7*smoothstep(1.,1.95,q.y);
 if(q.y>0.)col*=.24+.76*min(shade,1.);
 col*=1.-.7*exp(-abs(q.y-1.23)*6.)*(1.-smoothstep(4.7,5.,abs(q.x)));
 col*=1.-.77*exp(-length((q-vec2(-2.37,2.36))*vec2(4.,1.4)));
 }
 // The RGB channels hold the trailer, historical visitor and pair respectively.
 vec2 uvShadow=vec2(.5)+vec2(q.x,-q.y)/vec2(16.,8.);
 vec3 occlusion=textureLod(shadows,uvShadow,1.7).rgb;
 col*=.36+.64*occlusion.b;
 col*=mix(vec3(1.),vec3(.62,.67,.78),1.-occlusion.r);
 if(mode<.5)col*=.44+.56*occlusion.g;
 if(q.y< -7.){
 vec2 ripple=texture2D(noiseMap,q*vec2(.006,.078)+clock*.005).rg;
 ripple+=.55*texture2D(noiseMap,q*vec2(.018,.28)-clock*.004).rg;
 // Intersect the reflected view with the opposite bank, around z = -88 m.
 float travel=max(0.,q.y+88.)/max(.01,eye.z);
 vec2 hit=vec2(q.x-eye.x*travel,eye.y*travel);
 vec2 coord=vec2(.5+hit.x/352.,hit.y/11.);
 vec2 r=(ripple-.76)*vec2(.018,.58);
 vec3 mirrorLight=textureLod(shore,coord+r,3.).rgb;
 mirrorLight+=textureLod(shore,coord+r*.54,3.5).rgb;
 mirrorLight+=textureLod(shore,coord+r*.28,4.).rgb;
 // Integrate across window heights to stretch highlights down the water.
 vec3 streak=vec3(0.);
 for(int row=0;row<4;row++){
 streak+=textureLod(shore,vec2(coord.x+r.x*.62,.18+.225*float(row)),3.45).rgb;
 }
 col=vec3(.004,.008,.019)*(.25+.68*ripple.y)+(mirrorLight*.22+streak*.32)*(.25+.8*ripple.y)+light*.35;
 float spark=pow(max(0.,cos((hit.x+r.x*95.)*1.164)),9.);
 col+=vec3(.27,.16,.069)*spark*smoothstep(.35,1.1,ripple.x)*smoothstep(7.,32.,-q.y);
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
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

  for (let k = 0; k < 4; k++) {
    const map = texture(768, 512, (g) => {
      g.fillStyle = ["#282737", "#302733", "#242835", "#352d30"][k];
      g.fillRect(0, 0, 768, 512);
      for (let y = 0; y < 5; y++) {
        g.fillStyle = "#48404a";
        g.fillRect(0, y * 102 + 5, 768, 3);
        for (let i = 0; i < 10; i++) {
          const a = i * 77 + 16,
            b = y * 102 + 24;
          g.fillStyle = "#161622";
          g.fillRect(a - 4, b - 4, 47, 70);
          g.fillStyle =
            rand() < 0.29
              ? ["#ffcc89", "#e99859", "#fff3bd", "#b99b87"][k]
              : "#34323c";
          g.fillRect(a, b, 39, 62);
          g.fillStyle = "#101526aa";
          g.fillRect(a, b, 39, rand() * 35);
          if (rand() < 0.4) g.fillRect(a + rand() * 18, b, 17, 62);
          if (rand() < 0.5) {
            g.fillStyle = "#0a1121b0";
            g.fillRect(a - 11, b + 49, 61, 20);
            g.fillStyle = "#68523c";
            g.fillRect(a - 12, b + 48, 63, 2);
          }
          g.fillStyle = "#211f27";
          g.fillRect(a + 18, b, 3, 62);
          g.fillRect(a, b + 22, 39, 3);
          g.fillStyle = "#56515b";
          g.fillRect(a - 5, b + 62, 50, 4);
        }
      }
    });
    const mat = new T.MeshBasicMaterial({ map });
    const roof = new T.MeshBasicMaterial({ color: 0x151623 });
    for (let i = -6 + k; i <= 6; i += 4)
      for (const side of [-1, 1]) {
        const h = 9 + rand() * 4,
          z = side === 1 ? 38 : -136 - rand() * 14;
        for (const [w, y, depth, m] of [
          [25, h, 16, mat],
          [25.4, 1.9, 16.3, roof],
          [22, 2.4, 12, roof],
        ] as const) {
          const o = new T.Mesh(new T.BoxGeometry(w, y, depth), m);
          if (y === h && side === 1) {
            for (let a = -4; a <= 4; a += 2) {
              const balcony = new T.Mesh(
                new T.BoxGeometry(3, 0.19, 1.35),
                roof,
              );
              balcony.position.set(
                i * 25 + a * 2.52,
                2.5 + ((a + 4) % 3) * 2.4,
                z + 8.45,
              );
              city.add(balcony);
              const pillar = new T.Mesh(new T.BoxGeometry(0.16, h, 0.14), roof);
              pillar.position.set(i * 25 + a * 2.52 - 1.42, h * 0.5, z + 8.16);
              city.add(pillar);
            }
            const flue = new T.Mesh(new T.BoxGeometry(0.75, 2, 0.81), roof);
            flue.position.set(i * 25 - 7, h + 4.1, z);
            city.add(flue);
          }
          const level = y === h ? h / 2 : h + (y === 1.9 ? 0.95 : 2.9);
          if (y !== h) {
            const pos = o.geometry.attributes.position;
            for (let j = 0; j < pos.count; j++) {
              if (pos.getY(j) > 0) {
                pos.setZ(j, pos.getZ(j) * (k === 2 ? 0.18 : 0.52));
                pos.setX(j, pos.getX(j) * (k === 1 ? 0.79 : 0.98));
              }
            }
          }
          o.position.set(i * 25, level, z);
          if (side === 1) city.add(o);
          if (side === -1) {
            for (const sign of [-1, 1]) {
              const flank = o.clone();
              flank.rotation.y = Math.PI / 2;
              flank.position.set(
                sign * (145 + 5 * Math.sin(i)),
                level - 0.8 + 0.8 * Math.cos(i * 3),
                i * 25,
              );
              city.add(flank);
            }
          }
        }
      }
  }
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
    new T.BoxGeometry(160, 0.22, 0.28),
    new T.MeshStandardMaterial({ color: 0x686875 }),
  );
  curb.position.set(0, 0, -7);
  scene.add(curb);
  return {
    ...uniforms,
    updateBeds(beds: Bed[]) {
      beds.forEach((b, i) => flex[i].set(b.x, b.z, b.offset));
    },
  };
}
