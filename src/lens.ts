import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Linear scene colour, with progressively wider scattering at each mip level.
export function lens(renderer: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    samples: 2,
  });
  const size = new T.Vector2();
  const pass = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: {
        source: { value: target.texture },
        size: { value: size },
        exposure: { value: 1.04 },
      },
      vertexShader: `varying vec2 coord;
 void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 coord;
 uniform sampler2D source;
 uniform vec2 size;
 uniform float exposure;
 vec3 gather(float level){
 vec2 offset=vec2(.46,-.46)*exp2(level)/size;
 return .25*(textureLod(source,coord+offset.xx,level).rgb+
 textureLod(source,coord+offset.xy,level).rgb+
 textureLod(source,coord+offset.yx,level).rgb+
 textureLod(source,coord+offset.yy,level).rgb);
 }
 void main(){
 float bias=log2(size.y/720.);
 vec3 c=textureLod(source,coord,0.).rgb;
 vec3 nearField=gather(1.35+bias);
 vec3 halo=gather(3.1+bias);
 vec3 haze=gather(5.1+bias);
 vec3 light=mix(c,nearField,.055)+.09*nearField+.18*halo+.20*haze;
 vec2 p=coord-.5;
 light*=exposure*(1.-dot(p,p)*.60);
 light=light/(1.+.30*light);
 light=mix(vec3(dot(light,vec3(.21,.72,.07))),light,1.075);
 light=max(light,vec3(.0015));
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 gl_FragColor=vec4(light,1.);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=grain*.009;
 }`,
      depthTest: false,
      depthWrite: false,
    }),
  );
  return (scene: T.Scene, camera: T.Camera, fast = false) => {
    if (fast) {
      renderer.render(scene, camera);
      return;
    }
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    pass.render(renderer);
  };
}
