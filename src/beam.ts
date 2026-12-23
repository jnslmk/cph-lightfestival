import * as T from "three";
import { line } from "./game";

// The live line. It is drawn over the developed picture, so a rally only costs
// two quads per frame and the harbour behind it need not be rendered again.
export function beam(
  noise: T.Texture,
  depth: T.Texture,
  area: T.IUniform<T.Vector2>,
  camera: T.PerspectiveCamera,
) {
  const data = new Uint8Array(line.pixels * 4);
  const frame = new T.DataTexture(data, line.pixels, 1);
  frame.minFilter = T.LinearMipmapLinearFilter;
  frame.magFilter = T.LinearFilter;
  frame.generateMipmaps = true;
  const scene = new T.Scene();
  const uniforms = {
    frame: { value: frame },
    noise: { value: noise },
    span: { value: line.span },
    width: { value: line.width },
    mount: { value: line.height },
    depth: { value: depth },
    clip: { value: new T.Vector2(camera.near, camera.far) },
    canvas: { value: new T.Vector2() },
    area,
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
        `varying vec3 p,sum;uniform sampler2D frame,noise;uniform float span,width,mount;
 uniform highp sampler2D depth;uniform vec2 clip,canvas,area;
 vec4 metres(vec4 d){return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));}
 // Share of the line that nothing in the scene stands in front of.
 float seen(){
 ivec2 size=ivec2(vec2(textureSize(depth,0))*area+.5);
 vec2 q=gl_FragCoord.xy/canvas*vec2(size)-.5,f=fract(q);ivec2 i=ivec2(floor(q)),e=size-1;
 vec4 d=vec4(texelFetch(depth,clamp(i,ivec2(0),e),0).r,texelFetch(depth,clamp(i+ivec2(1,0),ivec2(0),e),0).r,
 texelFetch(depth,clamp(i+ivec2(0,1),ivec2(0),e),0).r,texelFetch(depth,clamp(i+1,ivec2(0),e),0).r);
 vec4 near=step(metres(vec4(gl_FragCoord.z))-.06,metres(d));
 return mix(mix(near.x,near.y,f.x),mix(near.z,near.w,f.x),f.y);}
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
 float core=1.-smoothstep(width*.5-aa*.5,width*.5+aa*.75,d);
 vec3 c=dot0*inside*core*(.8+.2*gap)*1.15;
 c+=lit(p.x,1.)*exp(-d*70.)*.6+lit(p.x,2.)*exp(-d*17.)*.3+lit(p.x,3.2)*exp(-d*5.5)*.17;
 float edge=smoothstep(0.,.3,.75-d)*smoothstep(0.,.3,.5*span+.7-abs(p.x));
 gl_FragColor=vec4(c*edge*seen(),1.);}`),
  );
  strip.position.set(0, line.height, 1.28);
  // Light thrown forward on the paving, from ten segments of the line. It
  // varies over metres, so the corners of a quarter-metre grid carry it.
  const spill = new T.Mesh(
    new T.PlaneGeometry(12, 6, 48, 24),
    material(
      `void main(){
 float grit=texture2D(noise,p.xz*.33).g*.6+texture2D(noise,p.xz*.068).r*.5;
 float soft=max(.008,fwidth(p.z)*.7);
 float path=1.+.8*smoothstep(-soft,soft,.41-abs(p.z-3.77));
 float edge=smoothstep(0.,1.5,6.-abs(p.x))*smoothstep(0.,1.5,7.3-p.z);
 gl_FragColor=vec4(sum*grit*path*edge*seen()*.62,1.);}`,
      `
 for(int i=0;i<10;i++){
 float x=(float(i)+.5)/10.*span-.5*span;
 vec3 l=vec3(x,mount,1.28)-p;float r=dot(l,l);
 sum+=pow(textureLod(frame,vec2((float(i)+.5)/10.,.5),2.8).rgb,vec3(.65))*mount*max(0.,-l.z)/(r*r);
 }`,
    ),
  );
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.012, 4.3);
  scene.add(spill, strip);
  strip.onBeforeRender = spill.onBeforeRender = (renderer) =>
    void renderer.getDrawingBufferSize(uniforms.canvas.value);
  return {
    scene,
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
