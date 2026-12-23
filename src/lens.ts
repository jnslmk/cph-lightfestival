import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Linear scene colour, then scattering built from a short chain of small
// buffers. The chain has a fixed height, so glare keeps its angular size and its
// cost at any resolution and does not swim while the camera moves.
const rows = [360, 180, 90, 45, 23, 12];
const weights = [0.3, 0.42, 0.55, 0.7, 0.8, 1];

export function lens(renderer: T.WebGLRenderer) {
  const float = renderer.extensions.has("EXT_color_buffer_float");
  // Eleven bits per channel carry the highlights at half the memory traffic of
  // half floats, which is what limits integrated graphics. Grain hides the steps.
  const format: T.RenderTargetOptions = float
    ? {
        type: T.UnsignedInt101111Type,
        format: T.RGBFormat,
      }
    : { type: T.UnsignedByteType };
  const target = new T.WebGLRenderTarget(1, 1, {
    ...format,
    depthTexture: new T.DepthTexture(1, 1),
    resolveDepthBuffer: false,
  });
  const chain = rows.map(
    () => new T.WebGLRenderTarget(1, 1, { ...format, depthBuffer: false }),
  );
  const vertexShader = `varying vec2 coord;
 void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  const pass = (
    uniforms: Record<string, T.IUniform>,
    fragmentShader: string,
    extra = {},
  ) =>
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      ...extra,
    });
  const source = { value: null as T.Texture | null };
  const texel = { value: new T.Vector2() };
  const weight = { value: 1 };
  // The scene fills only this share of its buffer. Stepping the resolution then
  // moves an edge, where a new multisampled buffer would stall for a few frames.
  const area = { value: new T.Vector2(1, 1) };
  const rim = { value: new T.Vector2(1, 1) };
  const whole = new T.Vector2(1, 1);
  const part = { value: whole };
  const limit = { value: whole };
  const down = pass(
    { source, texel, part, limit },
    `varying vec2 coord;uniform sampler2D source;uniform vec2 texel,part,limit;
 vec3 read(vec2 at){return texture2D(source,min(at,limit)).rgb;}
 void main(){vec2 o=texel*.5,at=coord*part;
 vec3 c=read(at)*4.;
 c+=read(at+o)+read(at-o);
 c+=read(at+vec2(o.x,-o.y))+read(at+vec2(-o.x,o.y));
 gl_FragColor=vec4(min(c*.125,vec3(24.)),1.);}`,
  );
  const up = pass(
    { source, texel, weight },
    `varying vec2 coord;uniform sampler2D source;uniform vec2 texel;uniform float weight;
 void main(){vec2 o=texel;
 vec3 c=texture2D(source,coord+vec2(o.x,0.)).rgb+texture2D(source,coord-vec2(o.x,0.)).rgb;
 c+=texture2D(source,coord+vec2(0.,o.y)).rgb+texture2D(source,coord-vec2(0.,o.y)).rgb;
 o*=.5;
 c+=2.*(texture2D(source,coord+o).rgb+texture2D(source,coord-o).rgb);
 c+=2.*(texture2D(source,coord+vec2(o.x,-o.y)).rgb+texture2D(source,coord+vec2(-o.x,o.y)).rgb);
 gl_FragColor=vec4(c/12.*weight,1.);}`,
    {
      transparent: true,
      blending: T.CustomBlending,
      blendEquation: T.AddEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
    },
  );
  const finish = pass(
    {
      source: { value: target.texture },
      glare: { value: chain[0].texture },
      exposure: { value: 1.12 },
      area,
      rim,
    },
    `varying vec2 coord;uniform sampler2D source,glare;uniform float exposure;
 uniform vec2 area,rim;
 void main(){
 vec3 light=texture2D(source,min(coord*area,rim)).rgb*.95+texture2D(glare,coord).rgb*.105;
 vec2 p=coord-.5;
 light*=exposure*(1.-dot(p,p)*.55);
 // Bright tints roll off towards white, like an exposed sensor.
 float peak=max(light.r,max(light.g,light.b));
 light+=max(0.,peak-1.1)*.09;
 light=light*(1.+light*.02)/(1.+.31*light);
 light=mix(vec3(dot(light,vec3(.21,.72,.07))),light,1.08);
 gl_FragColor=vec4(max(light,vec3(.0012)),1.);
 gl_FragColor=sRGBTransferOETF(gl_FragColor);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 gl_FragColor.rgb+=grain*.008;
 }`,
  );
  // The developed picture of a view at rest, in display colours.
  const print = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const copy = pass(
    { source: { value: print.texture } },
    `uniform sampler2D source;
 void main(){gl_FragColor=vec4(texelFetch(source,ivec2(gl_FragCoord.xy),0).rgb,1.);}`,
  );
  // The same picture with the slower light of the outline added.
  const stage = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  let printed = false;
  const quad = new FullScreenQuad(finish);
  function step(
    material: T.ShaderMaterial,
    from: T.WebGLRenderTarget,
    to: T.WebGLRenderTarget | null,
  ) {
    source.value = from.texture;
    texel.value.set(1 / from.width, 1 / from.height);
    part.value = from === target ? area.value : whole;
    limit.value = from === target ? rim.value : whole;
    quad.material = material;
    renderer.setRenderTarget(to);
    quad.render(renderer);
  }
  renderer.autoClear = false;
  return {
    depth: target.depthTexture!,
    area,
    // Only a new size or sample count allocates. The scale is free to change.
    resize(width: number, height: number, samples: number, scale = 1) {
      if (target.samples !== samples) target.dispose();
      target.samples = samples;
      target.setSize(width, height);
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      target.viewport.set(0, 0, w, h);
      area.value.set(w / width, h / height);
      rim.value.set((w - 0.5) / width, (h - 0.5) / height);
      const aspect = width / height;
      // The coarse picture of a software renderer is smaller than the chain.
      const fit = Math.min(1, height / rows[0]) ** 2;
      chain.forEach((t, i) => {
        const h = Math.max(2, Math.round(rows[i] * fit));
        t.setSize(Math.max(2, Math.round(h * aspect)), h);
      });
    },
    // Programs differ between the linear buffer and the canvas. Compile for the
    // buffer, which is where the scene is drawn.
    async warm(scene: T.Scene, camera: T.Camera) {
      renderer.setRenderTarget(target);
      const ready = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await ready;
    },
    // Draw the scene and its glare into the retained buffers.
    // The depth is only kept for the live line, which people and props can hide.
    capture(scene: T.Scene, camera: T.Camera, depth: boolean) {
      printed = false;
      target.resolveDepthBuffer = depth;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      chain.forEach((t, i) => step(down, i ? chain[i - 1] : target, t));
      for (let i = chain.length - 1; i > 0; i--) {
        weight.value = weights[i];
        step(up, chain[i], chain[i - 1]);
      }
      renderer.setRenderTarget(null);
    },
    // Develop the retained buffers to the canvas. Costs two reads per pixel.
    present() {
      quad.material = finish;
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
    // Put the same picture back for the live line to be drawn over. It is
    // developed once and copied from then on. A layer is kept along with it until
    // it is passed as fresh, which spares a software renderer most of a frame.
    reprint(layer?: () => void, fresh = true) {
      const { width, height } = renderer.domElement;
      if (!printed || print.width !== width || print.height !== height) {
        print.setSize(width, height);
        quad.material = finish;
        renderer.setRenderTarget(print);
        quad.render(renderer);
        printed = true;
        fresh = true;
      }
      quad.material = copy;
      copy.uniforms.source.value = print.texture;
      if (layer) {
        if (fresh) {
          stage.setSize(width, height);
          renderer.setRenderTarget(stage);
          quad.render(renderer);
          layer();
        }
        copy.uniforms.source.value = stage.texture;
      }
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
  };
}
