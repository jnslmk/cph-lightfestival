import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { pitch, type Face, type Light } from "./fixtures";

// Lighting is static in each study, so it is integrated once at load: a map for
// the paving, one for each wall and a coarse volume for everything else. No
// fixture costs anything per frame afterwards.
export const paving = { x: -20, z: -7, w: 40, d: 24 };
export const volume = {
  low: new T.Vector3(-16, -0.2, -9),
  size: new T.Vector3(32, 4.6, 24),
};
export type Lighting = {
  ground: T.Texture;
  volume: T.Texture;
  heading: T.Texture;
};
const common = `
 uniform sampler2D emitters;uniform int count;
 bool blocked(vec3 p,vec3 e){
 vec3 lo=vec3(-4.98,.62,-1.2),hi=vec3(4.98,3.28,1.2);
 if(all(greaterThan(p,lo-.02))&&all(lessThan(p,hi+.02)))return false;
 vec3 inv=1./(e-p+vec3(1e-5));vec3 a=(lo-p)*inv,b=(hi-p)*inv;
 vec3 near=min(a,b),far=max(a,b);
 float t0=max(max(near.x,near.y),near.z),t1=min(min(far.x,far.y),far.z);
 return t1>max(t0,0.)&&t0<1.;
 }`;
export function baker(renderer: T.WebGLRenderer) {
  const type = renderer.extensions.has("EXT_color_buffer_float")
    ? T.HalfFloatType
    : T.UnsignedByteType;
  const uniforms = {
    emitters: { value: null as T.Texture | null },
    count: { value: 0 },
    origin: { value: new T.Vector3() },
    across: { value: new T.Vector3() },
    up: { value: new T.Vector3() },
    normal: { value: new T.Vector3() },
    layer: { value: 0 },
    heading: { value: 0 },
    pitch: { value: 1 },
    phase: { value: 0 },
    hangers: { value: 1 },
    face: { value: new T.Vector2() },
  };
  const make = (body: string) =>
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        "varying vec2 c;void main(){c=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader:
        "varying vec2 c;uniform vec3 origin,across,up,normal;" + common + body,
    });
  const flat = make(`void main(){
 vec3 p=origin+c.x*across+c.y*up,sum=vec3(0.);
 for(int i=0;i<count;i++){
 vec3 e=texelFetch(emitters,ivec2(i,0),0).xyz,l=e-p;
 float r=dot(l,l),n=dot(l,normal);
 if(n>0.&&!blocked(p,e))sum+=texelFetch(emitters,ivec2(i,1),0).rgb*n/(r*sqrt(r)+.004);
 }
 gl_FragColor=vec4(sum,1.);}`);
  // Behind the tubes each hanger throws a soft vertical shadow on the paint.
  const wall =
    make(`uniform float pitch,phase,hangers;uniform vec2 face;void main(){
 vec3 p=origin+c.x*across+c.y*up,sum=vec3(0.);
 float s=(c.x-.5)*face.x;
 for(int i=0;i<count;i++){
 vec3 e=texelFetch(emitters,ivec2(i,0),0).xyz,l=e-p;
 float n=dot(l,normal);
 if(n<.05||n>.4)continue;
 float r=dot(l,l),side=length((l-n*normal)*vec3(1.,0.,1.));
 float post=mix(1.,smoothstep(.035,.17,side),hangers);
 sum+=texelFetch(emitters,ivec2(i,1),0).rgb*n*(.06+.94*post)/(r*sqrt(r)+.004);
 }
 // The bay between two frames is shut off by their side plates.
 float u=s/pitch+.5*face.y,k=floor(u),f=u-k;
 float dark=mod(k+phase,3.)==1.?smoothstep(.02,.2,f)*smoothstep(.02,.2,1.-f):0.;
 gl_FragColor=vec4(sum*(1.-.72*dark*hangers),1.);}`);
  const probe = make(`uniform int heading;void main(){
 vec3 p=origin+c.x*across+c.y*up,sum=vec3(0.),dir=vec3(0.);float total=0.;
 for(int i=0;i<count;i++){
 vec3 e=texelFetch(emitters,ivec2(i,0),0).xyz,l=e-p;
 if(blocked(p,e))continue;
 vec3 light=texelFetch(emitters,ivec2(i,1),0).rgb/(dot(l,l)+.12);
 float w=light.r+light.g+light.b;
 sum+=light;dir+=normalize(l)*w;total+=w;
 }
 gl_FragColor=heading==1?vec4(dir/max(total,1e-5),1.):vec4(sum,1.);}`);
  const quad = new FullScreenQuad(flat);
  function load(lights: Light[]) {
    const n = lights.length;
    const data = new Float32Array(n * 8);
    lights.forEach(({ at, color }, i) => {
      data.set(at, i * 4);
      data.set(color.toArray(), (n + i) * 4);
    });
    uniforms.emitters.value?.dispose();
    const t = new T.DataTexture(data, n, 2, T.RGBAFormat, T.FloatType);
    t.needsUpdate = true;
    uniforms.emitters.value = t;
    uniforms.count.value = n;
  }
  function draw(m: T.ShaderMaterial, target: T.WebGLRenderTarget, layer = 0) {
    quad.material = m;
    renderer.setRenderTarget(target, layer);
    quad.render(renderer);
    renderer.setRenderTarget(null);
  }
  const options = { type, depthBuffer: false, generateMipmaps: false };
  return {
    lighting(lights: Light[]): Lighting {
      load(lights);
      const ground = new T.WebGLRenderTarget(640, 384, options);
      uniforms.origin.value.set(paving.x, 0.01, paving.z);
      uniforms.across.value.set(paving.w, 0, 0);
      uniforms.up.value.set(0, 0, paving.d);
      uniforms.normal.value.set(0, 1, 0);
      draw(flat, ground);
      const [w, h, d] = [80, 14, 60];
      const [light, heading] = [0, 1].map((k) => {
        const target = new T.WebGL3DRenderTarget(w, h, d, options);
        target.texture.minFilter = target.texture.magFilter = T.LinearFilter;
        uniforms.heading.value = k;
        uniforms.across.value.set(volume.size.x, 0, 0);
        uniforms.up.value.set(0, volume.size.y, 0);
        for (let z = 0; z < d; z++) {
          uniforms.origin.value
            .copy(volume.low)
            .setZ(volume.low.z + ((z + 0.5) / d) * volume.size.z);
          draw(probe, target, z);
        }
        return target.texture;
      });
      return { ground: ground.texture, volume: light, heading };
    },
    wall(
      face: Face,
      bottom: number,
      height: number,
      lights: Light[],
      hangers: boolean,
    ) {
      load(lights);
      const target = new T.WebGLRenderTarget(
        Math.round(face.width * 96),
        256,
        options,
      );
      const [cos, sin] = [Math.cos(face.yaw), Math.sin(face.yaw)];
      uniforms.across.value.set(face.width * cos, 0, -face.width * sin);
      uniforms.up.value.set(0, height, 0);
      uniforms.normal.value.set(sin, 0, cos);
      uniforms.origin.value
        .set(face.origin[0], bottom, face.origin[1])
        .addScaledVector(uniforms.across.value, -0.5);
      uniforms.pitch.value = pitch(face);
      uniforms.phase.value = face.phase;
      uniforms.hangers.value = Number(hangers);
      uniforms.face.value.set(face.width, face.columns - 1);
      draw(wall, target);
      return target.texture;
    },
    dispose() {
      uniforms.emitters.value?.dispose();
      for (const m of [flat, wall, probe]) m.dispose();
      quad.dispose();
    },
  };
}

// Shared by the paving shader and every standard material in the scene.
export const lightUniforms = {
  bakedLight: { value: null as T.Texture | null },
  bakedHeading: { value: null as T.Texture | null },
  bakedLow: { value: volume.low },
  bakedSize: { value: volume.size },
};
export function receive(material: T.MeshStandardMaterial) {
  if (material.userData.baked) return;
  material.userData.baked = true;
  // Keep any patch the material already carries, and tell such programs apart.
  const patch = material.onBeforeCompile;
  const key = "baked " + material.customProgramCacheKey();
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader, renderer) => {
    patch.call(material, shader, renderer);
    Object.assign(shader.uniforms, lightUniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 site;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nsite=(modelMatrix*vec4(transformed,1.)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
 varying vec3 site;uniform highp sampler3D bakedLight,bakedHeading;
 uniform vec3 bakedLow,bakedSize;`,
      )
      .replace(
        "#include <opaque_fragment>",
        `{
 vec3 at=(site-bakedLow)/bakedSize;
 vec3 baked=texture(bakedLight,at).rgb,heading=texture(bakedHeading,at).xyz;
 float focus=length(heading);
 vec3 toLight=heading/max(focus,1e-3);
 vec3 facing=inverseTransformDirection(normal,viewMatrix);
 vec3 toEye=normalize(cameraPosition-site);
 float wrap=mix(.32,max(0.,dot(facing,toLight)),focus);
 float gloss=1.-roughnessFactor;
 float shine=pow(max(0.,dot(facing,normalize(toLight+toEye))),6.+90.*gloss*gloss);
 // Close to the tubes the coarse volume overshoots. Compress it.
 baked*=.62/(1.+.34*max(baked.r,max(baked.g,baked.b)));
 outgoingLight+=baked*(diffuseColor.rgb*wrap+shine*focus*gloss*mix(vec3(.12),diffuseColor.rgb,metalnessFactor)*1.6);
 }
 #include <opaque_fragment>`,
      );
  };
}
