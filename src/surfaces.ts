import * as T from "three";
import { lightUniforms, paving } from "./bake";
import { duoShift } from "./motion";
import { halfLength, halfWidth, rowZ, wells } from "./trampoline";

// Packed stones in a seamless tile: slope in RG, tone in B and height in A.
// Mipmaps average the slopes, so relief fades with distance instead of sparkling.
function grit() {
  const n = 1024;
  const height = new Float32Array(n * n),
    tone = new Float32Array(n * n).fill(0.35);
  let seed = 4711;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 17000; k++) {
    const r = 2.5 + 7.5 * rand() ** 2.2,
      x = rand() * n,
      y = rand() * n,
      lift = 0.35 + 0.65 * rand(),
      shade = 0.25 + 0.75 * rand(),
      stretch = 0.7 + 0.6 * rand();
    for (let j = Math.floor(y - r); j <= y + r; j++)
      for (let i = Math.floor(x - r); i <= x + r; i++) {
        const u = ((i - x) / r) * stretch,
          v = (j - y) / r / stretch,
          d = u * u + v * v;
        if (d >= 1) continue;
        const h = lift * Math.sqrt(1 - d) * Math.min(1, r / 6);
        const at = (((j % n) + n) % n) * n + (((i % n) + n) % n);
        if (h <= height[at]) continue;
        height[at] = h;
        tone[at] = shade;
      }
  }
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const at = y * n + x,
        h = height[at];
      const dx = height[y * n + ((x + 1) % n)] - h,
        dy = height[((y + 1) % n) * n + x] - h;
      const slope = (v: number) =>
        128 + 127 * Math.max(-1, Math.min(1, -v * 2.4));
      data.set([slope(dx), slope(dy), tone[at] * 255, h * 255], at * 4);
    }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}
export const siteVertex = `varying vec3 p;
 void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;

export type GroundUniforms = {
  ground: T.IUniform<T.Texture | null>;
  contacts: T.IUniform<T.Texture>;
  shadows: T.IUniform<T.Texture>;
  noiseMap: T.IUniform<T.Texture>;
  shore: T.IUniform<T.Texture>;
  mode: T.IUniform<number>;
  clock: T.IUniform<number>;
};
const mapAt = `(q-vec2(${paving.x.toFixed(1)},${paving.z.toFixed(1)}))/vec2(${paving.w.toFixed(1)},${paving.d.toFixed(1)})`;

export function pavement(uniforms: GroundUniforms) {
  // ShapeGeometry lies in XY and is rotated, so its local Y points toward -Z.
  const shape = new T.Shape()
    .moveTo(-165, 7)
    .lineTo(165, 7)
    .lineTo(165, -165)
    .lineTo(-165, -165)
    .closePath() as T.Shape;
  for (const x of wells)
    shape.holes.push(
      new T.Path()
        .moveTo(x - halfWidth, -rowZ - halfLength)
        .lineTo(x + halfWidth, -rowZ - halfLength)
        .lineTo(x + halfWidth, -rowZ + halfLength)
        .lineTo(x - halfWidth, -rowZ + halfLength)
        .closePath() as T.Path,
    );
  const mesh = new T.Mesh(
    new T.ShapeGeometry(shape),
    new T.ShaderMaterial({
      uniforms: { ...uniforms, ...lightUniforms, grit: { value: grit() } },
      vertexShader: siteVertex,
      fragmentShader: `
 varying vec3 p;uniform sampler2D ground,contacts,shadows,noiseMap,grit;uniform float mode;
 uniform highp sampler3D bakedLight,bakedHeading;uniform vec3 bakedLow,bakedSize;
 // Coverage of a line of half width w. The pixel footprint comes from the smooth
 // site position, since folded coordinates have broken derivatives at each fold.
 float line(float x,float w,float px){return (1.-smoothstep(w-px*.5,w+px*.5+.001,abs(x)))*min(1.,2.*w/px+.12);}
 void main(){
 vec2 q=p.xz;vec3 toEye=normalize(cameraPosition-p);
 vec2 px=fwidth(q)+1e-4;
 vec4 wide=texture2D(noiseMap,q*.0061),fine=texture2D(noiseMap,q*.041);
 float cloud=.5+(wide.r+wide.g-1.)*.9+(fine.r-.5)*.35;
 // Concrete apron, gravel, the pale path, dark asphalt and the far pavement.
 float wobble=(fine.g-.5)*.06;
 // Edges as wide as a pixel stay clean where multisampling cannot help.
 float soft=max(.008,px.y*.7);
 float apron=1.-smoothstep(-soft,soft,q.y-1.49);
 float path=smoothstep(-soft,soft,.41-abs(q.y-3.77));
 float gravel=(1.-apron)*(1.-smoothstep(-.03,.03,q.y-3.36+wobble));
 float street=smoothstep(-soft,soft,q.y-7.68);
 float tar=(1.-apron)*(1.-gravel)*(1.-path)*(1.-street);
 vec4 a=texture2D(grit,q*mix(1.35,.95,gravel)),b=texture2D(grit,q.yx*.31+.37);
 vec2 slope=(a.rg*2.-1.)+(b.rg*2.-1.)*.45;
 float tone=a.b*.7+b.b*.3,deep=a.a*.65+b.a*.35;
 vec3 albedo=apron*vec3(.300,.300,.305)*(.86+.28*tone)
 +gravel*vec3(.330,.270,.225)*(.38+1.15*tone)
 +path*vec3(.500,.475,.455)*(.78+.4*tone)
 +tar*vec3(.190,.178,.190)*(.3+1.35*tone)
 +street*vec3(.215,.200,.200)*(.6+.75*tone);
 float relief=apron*.2+gravel*.95+path*.28+tar*.85+street*.5;
 albedo*=(.72+.56*cloud)*mix(1.,.45+.75*smoothstep(.05,.5,deep),relief);
 // Slab joints, the drain along the apron and the edging between surfaces.
 vec2 slab=(fract((q+vec2(1.1,.35))/vec2(3.4,2.72))-.5)*vec2(3.4,2.72);
 vec2 cell=.5*vec2(3.4,2.72)-abs(slab);
 float joints=max(line(cell.x,.005,px.x),line(cell.y,.005,px.y))*apron;
 vec2 id=floor((q+vec2(1.1,.35))/vec2(3.4,2.72));
 albedo*=mix(1.,.86+.28*fract(sin(dot(id,vec2(12.99,78.2)))*437.5),apron);
 float drain=line(q.y+1.98,.085,px.y);
 float bars=smoothstep(.2,.35,abs(fract(q.x*28.)-.5));
 bars=mix(bars,.6,smoothstep(.2,.7,px.x*28.));
 albedo=mix(albedo,vec3(.13)*(.15+.85*bars),drain);
 joints=max(joints,line(abs(q.y+1.98)-.1,.006,px.y)*.8);
 joints=max(joints,max(line(q.y-1.49,.011,px.y),line(q.y-7.68,.012,px.y)));
 joints=max(joints,line(fract((q.y-7.68)/1.1+.5)-.5,.006,px.y)*street*.6);
 albedo*=1.-.82*joints;

 vec2 at=${mapAt};
 vec2 inside=smoothstep(vec2(0.),vec2(.04),at)*smoothstep(vec2(0.),vec2(.04),1.-at);
 vec3 light=texture2D(ground,at).rgb*inside.x*inside.y;
 vec3 probe=(vec3(q.x,.12,q.y)-bakedLow)/bakedSize;
 vec3 heading=texture(bakedHeading,probe).xyz;
 vec3 toLight=normalize(heading+vec3(0.,.02,0.));
 // Low light from the tubes rakes the stones and leaves their far side dark.
 vec3 n=normalize(vec3(slope.x*relief,1.,slope.y*relief));
 float rake=clamp(dot(n,toLight)/max(.16,toLight.y),0.,2.6);
 light*=mix(1.,rake,length(heading)*.8);
 float dark=.05+.95*texture2D(contacts,vec2(.5)+vec2(q.x,-q.y)/vec2(32.,16.)).r;
 vec3 thrown=textureLod(shadows,vec2(.5)+vec2(q.x,-q.y)/vec2(16.,8.),1.7).rgb;
 if(mode>.5)thrown.b=textureLod(shadows,vec2(.5)+vec2(q.x-${duoShift.toFixed(2)},-q.y)/vec2(16.,8.),1.7).b;
 // Red holds the trailer, green the 2025 visitor and blue the festival pair,
 // which stands further east in the proposal.
 if(mode<.5)light*=.44+.56*thrown.g;
 dark*=.36+.64*thrown.b;
 vec3 ambient=vec3(.026,.030,.046)+vec3(.030,.018,.009)*smoothstep(6.,16.,q.y);
 if(mode>.5)ambient*=1.7;
 vec3 col=albedo*(light*1.12+ambient)*dark;
 // Soft reflection of whatever is lit in the mirrored direction.
 vec3 r=reflect(-toEye,normalize(vec3(slope.x*.12,1.,slope.y*.12)));
 float fresnel=pow(1.-max(0.,toEye.y),5.);
 vec3 mirrored=texture(bakedLight,(p+r*1.7-bakedLow)/bakedSize).rgb;
 col+=mirrored*(.006+.075*fresnel)*(apron*1.25+path+.55*(gravel+tar))*(1.-joints)*dark;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function water(uniforms: GroundUniforms) {
  const level = -1.15;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(330, 158),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: siteVertex,
      fragmentShader: `
 varying vec3 p;uniform sampler2D shore,noiseMap,ground;uniform float clock;
 void main(){
 vec2 q=p.xz;vec3 eye=normalize(cameraPosition-p);
 vec2 ripple=texture2D(noiseMap,q*vec2(.006,.078)+clock*.005).rg;
 ripple+=.55*texture2D(noiseMap,q*vec2(.018,.28)-clock*.004).rg;
 // Intersect the reflected view with the opposite bank, around z = -88 m.
 float travel=max(0.,q.y+88.)/max(.01,eye.z);
 vec2 hit=vec2(q.x-eye.x*travel,p.y+eye.y*travel);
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
 float sky=smoothstep(.9,2.2,coord.y);
 vec3 col=vec3(.004,.008,.019)*(.25+.68*ripple.y)
 +(mirrorLight*.22*(1.-sky)+streak*.32*(1.-.6*sky))*(.25+.8*ripple.y);
 float spark=pow(max(0.,cos((hit.x+r.x*95.)*1.164)),9.);
 col+=vec3(.27,.16,.069)*spark*smoothstep(.35,1.1,ripple.x)*smoothstep(7.,32.,-q.y);
 // The installation spills over the edge and breaks up on the ripples.
 vec2 at=(vec2(q.x-eye.x*2.,-6.4)-vec2(${paving.x.toFixed(1)},${paving.z.toFixed(1)}))/vec2(${paving.w.toFixed(1)},${paving.d.toFixed(1)});
 float near=step(0.,at.x)*step(at.x,1.);
 col+=texture2D(ground,at).rgb*near*exp((q.y+7.)*.16)*(.04+.5*ripple.x*ripple.y);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, level, -86);
  return mesh;
}
