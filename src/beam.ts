import * as T from "three";
import { line } from "./game";
import { ground } from "./wash";

// Everything that changes with the game is drawn over the developed picture, so a
// rally costs a few quads per frame and the harbour behind it is not rendered
// again. These lines hide it behind whatever the scene holds in front.
export const occlusion = `
 uniform highp sampler2D depth;uniform vec2 clip,canvas,area;
 vec4 metres(vec4 d){return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));}
 // Share of the light at this distance that nothing stands in front of.
 float seen(float away){
 ivec2 size=ivec2(vec2(textureSize(depth,0))*area+.5);
 vec2 q=gl_FragCoord.xy/canvas*vec2(size)-.5,f=fract(q);ivec2 i=ivec2(floor(q)),e=size-1;
 vec4 d=vec4(texelFetch(depth,clamp(i,ivec2(0),e),0).r,texelFetch(depth,clamp(i+ivec2(1,0),ivec2(0),e),0).r,
 texelFetch(depth,clamp(i+ivec2(0,1),ivec2(0),e),0).r,texelFetch(depth,clamp(i+1,ivec2(0),e),0).r);
 vec4 near=step(away-.06,metres(d));
 return mix(mix(near.x,near.y,f.x),mix(near.z,near.w,f.x),f.y);}
 float seen(){return seen(metres(vec4(gl_FragCoord.z)).x);}`;
export type Occlusion = {
  depth: T.IUniform<T.Texture>;
  clip: T.IUniform<T.Vector2>;
  canvas: T.IUniform<T.Vector2>;
  area: T.IUniform<T.Vector2>;
};

// The game line on the wall.
export function beam(noise: T.Texture, shared: Occlusion, floor: T.Texture) {
  const data = new Uint8Array(line.pixels * 4);
  const frame = new T.DataTexture(data, line.pixels, 1);
  frame.minFilter = T.LinearMipmapLinearFilter;
  frame.magFilter = T.LinearFilter;
  frame.generateMipmaps = true;
  const uniforms = {
    frame: { value: frame },
    noise: { value: noise },
    span: { value: line.span },
    width: { value: line.width },
    mount: { value: line.height },
    floorLight: { value: floor },
    outlineEnabled: { value: 0 },
    ...shared,
  };
  const material = (fragmentShader: string, light = "") =>
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      vertexShader: `varying vec3 p,sum;uniform sampler2D frame;uniform float span,mount;
 void main(){p=(modelMatrix*vec4(position,1.)).xyz;sum=vec3(0.);${light}
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:
        `varying vec3 p,sum;uniform sampler2D frame,noise,floorLight;uniform float span,width,mount,outlineEnabled;
${occlusion}
 vec3 lit(float x,float lod){float u=x/span+.5;
 vec3 c=pow(textureLod(frame,vec2(u,.5),lod).rgb,vec3(.65));
 return c*smoothstep(0.,.02+.03*lod,u+.012*lod)*smoothstep(0.,.02+.03*lod,1.-u+.012*lod);}` +
        fragmentShader,
    });
  // Diffused groups of LEDs, their halo in the lens and the wash on the paint.
  const strip = new T.Mesh(
    new T.PlaneGeometry(line.span + 1.4, 1.5),
    material(`void main(){
 float d=abs(p.y-mount),aa=fwidth(p.y);
 float u=(p.x/span+.5)*70.;
 float cell=floor(u),f=u-cell;
 vec3 dot0=pow(texelFetch(frame,ivec2(clamp(int(cell),0,69),0),0).rgb,vec3(.65));
 float inside=step(0.,u)*step(u,70.);
 float gap=smoothstep(0.,.14,f)*smoothstep(0.,.14,1.-f);
 // Keep a subpixel strip visible when the entire wall fits on a phone.
 float radius=max(width*.5,aa*.9);
 float core=1.-smoothstep(radius-aa*.5,radius+aa*.75,d);
 vec3 c=dot0*inside*core*(.8+.2*gap)*1.15;
 c+=lit(p.x,1.)*exp(-d*70.)*.6+lit(p.x,2.)*exp(-d*17.)*.3+lit(p.x,3.2)*exp(-d*5.5)*.17;
 float edge=smoothstep(0.,.3,.75-d)*smoothstep(0.,.3,.5*span+.7-abs(p.x));
 gl_FragColor=vec4(c*edge*seen(),1.);}`),
  );
  strip.position.set(0, line.height, 1.28);
  // Light thrown forward on the paving, from ten segments of the line. It
  // varies over metres, so the corners of a coarse grid carry it. The outline
  // adds its own from a small map.
  const spill = new T.Mesh(
    new T.PlaneGeometry(ground.w, ground.d, 60, 30),
    material(
      `void main(){
 float grit=texture2D(noise,p.xz*.33).g*.6+texture2D(noise,p.xz*.068).r*.5;
 float soft=max(.008,fwidth(p.z)*.7);
 float path=1.+.8*smoothstep(-soft,soft,.41-abs(p.z-3.77));
 float edge=smoothstep(0.,2.,${(ground.w / 2).toFixed(1)}-abs(p.x))*smoothstep(0.,2.5,${(ground.z + ground.d).toFixed(2)}-p.z);
 vec2 at=vec2(p.x/${ground.w.toFixed(1)}+.5,(p.z-${ground.z.toFixed(2)})/${ground.d.toFixed(1)});
 vec3 light=texture2D(floorLight,at).rgb;light*=light*${ground.scale.toFixed(2)};
 gl_FragColor=vec4((sum*.62+light*outlineEnabled)*grit*path*edge*seen(),1.);}`,
      `
 for(int i=0;i<10;i++){
 float x=(float(i)+.5)/10.*span-.5*span;
 vec3 l=vec3(x,mount,1.28)-p;float r=dot(l,l);
 sum+=pow(textureLod(frame,vec2((float(i)+.5)/10.,.5),2.8).rgb,vec3(.65))*mount*max(0.,-l.z)/(r*r);
 }`,
    ),
  );
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.012, ground.z + ground.d / 2);
  return {
    strip,
    spill,
    outlineEnabled: uniforms.outlineEnabled,
    // Returns whether anything changed since the previous frame.
    load(pixels: Uint8Array) {
      let changed = false;
      for (let i = 0; i < line.pixels; i++)
        for (let k = 0; k < 3; k++) {
          const v = pixels[i * 3 + k];
          if (data[i * 4 + k] === v) continue;
          data[i * 4 + k] = v;
          changed = true;
        }
      if (changed) frame.needsUpdate = true;
      return changed;
    },
  };
}
